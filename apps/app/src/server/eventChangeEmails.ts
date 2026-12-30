import "server-only";
import {
  EVENT_CHANGE_DELAY_MS,
  eventChange,
  eventChangeRefundUntil,
  type EventWhenWhere,
} from "@evoly/core";
import { formatLongDay, formatTime, toLocale } from "@evoly/i18n";
import { db } from "@/lib/db";
import { safeError } from "@/lib/redact";
import { audit } from "./audit";
import { changeFacts, MAIL_EVENT, mailEvent } from "./email/afterSaleMails";
import { emailBrandFor } from "./email/brand";
import { sendEmail } from "./email/send";
import { eventChangedEmail } from "./email/templates";
import {
  isOver,
  isPast,
  knownBy,
  OPEN_STATUSES,
  ordersToTell,
  reservedBefore,
  restored,
  shownStates,
  snapshot,
  WHEN_WHERE,
} from "./eventChanges";
import { ticketsUrl } from "./orders";

/** Un envoi interrompu par un redémarrage reprend au bout de ce temps, là où il s'était arrêté. */
const LEASE_MS = 5 * 60_000;
/** Un passage rend la main bien avant : la minute suivante continue. */
const RUN_MS = 2 * 60_000;
/** Une annonce qui ne peut pas partir (événement passé, organisation suspendue) ne sert plus après un mois. */
const KEEP_MS = 30 * 86_400_000;

/**
 * RG-EVT-05, tâche de chaque minute : les annonces dont la dernière modification a dix minutes. Un e-mail par commande, dans
 * la langue de l'acheteur, jamais deux fois ; au plus `limit` e-mails par passage. Rend le nombre d'e-mails partis.
 */
export async function sendEventChanges(
  now = new Date(),
  limit = 200,
): Promise<number> {
  // annulé, supprimé : ses acheteurs l'ont appris autrement
  await db.eventChangeNotice.deleteMany({
    where: {
      startedAt: null,
      OR: [
        { changedAt: { lt: new Date(now.getTime() - KEEP_MS) } },
        { event: { deletedAt: { not: null } } },
        { event: { status: { notIn: [...OPEN_STATUSES] } } },
      ],
    },
  });
  const due = await db.eventChangeNotice.findMany({
    where: {
      sentAt: null,
      changedAt: { lte: new Date(now.getTime() - EVENT_CHANGE_DELAY_MS) },
      OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }],
      event: { organization: { status: "ACTIVE" } },
    },
    orderBy: { createdAt: "asc" },
    select: { id: true, eventId: true },
  });
  const stop = Date.now() + RUN_MS;
  let sent = 0;
  for (const { id, eventId } of due) {
    if (sent >= limit || Date.now() > stop) break;
    try {
      const notice = await claim(id, eventId, now);
      if (notice) sent += await tell(notice, now, limit - sent, stop);
    } catch (err) {
      console.error("changement non annoncé", id, safeError(err));
    }
  }
  return sent;
}

/**
 * Prend une annonce pour soi : la première fois, ce qui est annoncé est figé, et une modification faite ensuite en fera une
 * autre. Rien si elle attend encore (une autre du même événement n'est pas finie, la date choisie est passée).
 */
async function claim(id: string, eventId: string, now: Date) {
  return db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${eventId} FOR NO KEY UPDATE`;
      const notice = await tx.eventChangeNotice.findFirst({
        where: {
          id,
          sentAt: null,
          changedAt: { lte: new Date(now.getTime() - EVENT_CHANGE_DELAY_MS) },
          OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }],
        },
        include: {
          event: {
            select: {
              ...MAIL_EVENT,
              ...WHEN_WHERE,
              organizationId: true,
              organization: {
                select: { name: true, slug: true, subdomain: true },
              },
            },
          },
        },
      });
      if (!notice) return null;
      const after = restored(notice.after ?? snapshot(notice.event));
      const states = shownStates(notice, after);
      if (!notice.startedAt) {
        const earlier = await tx.eventChangeNotice.count({
          where: { eventId, sentAt: null, startedAt: { not: null } },
        });
        if (earlier) return null;
        const past = isPast(states, now);
        // un détail corrigé, tout remis comme avant, ou terminé entre-temps : rien à annoncer
        if (
          !states.some((s) => eventChange(s, after)) ||
          (past && isOver(states[0]!, now))
        ) {
          await tx.eventChangeNotice.delete({ where: { id } });
          return null;
        }
        if (past) return null;
      }
      await tx.eventChangeNotice.update({
        where: { id },
        data: {
          lockedUntil: new Date(now.getTime() + LEASE_MS),
          ...(notice.startedAt
            ? {}
            : { startedAt: now, after: snapshot(after) }),
        },
      });
      return { ...notice, states, after };
    },
    { timeout: 15_000, maxWait: 10_000 },
  );
}

type Claimed = NonNullable<Awaited<ReturnType<typeof claim>>>;

/** Écrit aux acheteurs qui n'ont pas encore reçu cette annonce, puis la termine quand il n'en reste plus. */
async function tell(notice: Claimed, now: Date, limit: number, stop: number) {
  const { id, event, states, after } = notice;
  const brand = await emailBrandFor(event.organizationId, event.id);
  const open = { deletedAt: null, status: { in: [...OPEN_STATUSES] } };
  const toTell = {
    ...ordersToTell(event.id, states),
    event: open, // annulé pendant l'envoi : on s'arrête là
    // « en file » : le serveur s'est arrêté au milieu de cet e-mail-là, il repart
    emailMessages: {
      none: { eventChangeId: id, status: { not: "QUEUED" as const } },
    },
  };
  // repris trop tard, l'organisation suspendue entre-temps : l'événement est terminé, plus rien à leur dire
  const over = isOver(after, now);
  const orders = over
    ? []
    : await db.order.findMany({
        where: toTell,
        orderBy: { createdAt: "asc" },
        take: limit,
        select: {
          id: true,
          createdAt: true,
          paidAt: true,
          buyerEmail: true,
          buyerFirstName: true,
          buyerLocale: true,
          contactId: true,
          totalMinor: true,
          accessTokenVersion: true,
          tickets: {
            where: { status: { in: ["VALID", "CHECKED_IN"] } },
            select: { status: true },
          },
        },
      });
  const until = eventChangeRefundUntil(notice.changedAt);
  let sent = 0;
  for (const o of orders) {
    if (Date.now() > stop) break;
    try {
      const locale = toLocale(o.buyerLocale);
      const before = knownBy(o, states);
      const mail = eventChangedEmail({
        ...mailEvent({ ...event, ...asRow(after) }, locale),
        brand,
        locale,
        organizationName: event.organization.name,
        firstName: o.buyerFirstName,
        facts: changeFacts(before, after, eventChange(before, after)!, locale),
        count: o.tickets.length,
        free: o.totalMinor === 0,
        // un billet déjà scanné ne se rend plus, et passé le délai aucun
        until:
          until > now && o.tickets.some((t) => t.status === "VALID")
            ? {
                day: formatLongDay(until, after.timezone, locale),
                time: formatTime(until, after.timezone, locale),
              }
            : null,
        url: ticketsUrl(event.organization, o.id, o.accessTokenVersion),
      });
      await sendEmail({
        ...mail,
        to: o.buyerEmail,
        locale,
        template: "event.changed",
        category: "TRANSACTIONAL",
        organizationId: event.organizationId,
        orderId: o.id,
        eventChangeId: id,
        contactId: o.contactId ?? undefined,
        fromName: brand.fromName,
        replyTo: brand.replyTo,
      });
      sent += 1;
    } catch (err) {
      // gardé et renvoyé par la tâche des e-mails (RG-ARC-06) ; pas même gardé, il repart à la minute suivante
      console.error("changement non envoyé", o.id, safeError(err));
    }
  }
  const left =
    !over &&
    (await db.order.count({
      where: {
        OR: [
          toTell,
          // réservée avant le changement, encore en paiement : à prévenir aussi, une fois payée
          {
            ...reservedBefore(event.id, states),
            event: open,
            status: "PENDING",
          },
        ],
      },
    }));
  if (left) {
    await db.eventChangeNotice.update({
      where: { id },
      data: { lockedUntil: null },
    });
    return sent;
  }
  const buyers = (
    await db.emailMessage.findMany({
      where: { eventChangeId: id },
      distinct: ["toEmail"],
      select: { id: true },
    })
  ).length;
  await db.eventChangeNotice.update({
    where: { id },
    data: { sentAt: now, buyers, lockedUntil: null },
  });
  if (buyers)
    await audit({
      action: "event.change_announced",
      organizationId: event.organizationId,
      targetType: "Event",
      targetId: event.id,
      metadata: {
        buyers,
        before: snapshot(states[0]!),
        after: snapshot(after),
      },
    });
  return sent;
}

/** Les valeurs annoncées, comme une ligne de la base : l'en-tête de l'e-mail dit la même chose que sa fiche. */
const asRow = (e: EventWhenWhere) => ({
  startsAt: e.startsAt,
  timezone: e.timezone,
  locationType: e.locationType,
  locationName: e.locationName ?? null,
  addressLine1: e.addressLine1 ?? null,
  postalCode: e.postalCode ?? null,
  city: e.city ?? null,
});
