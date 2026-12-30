import "server-only";
import { draftReminderDue, publicationBlockers, venueShort } from "@evoly/core";
import { Prisma } from "@evoly/db";
import { formatEventWhen, toLocale } from "@evoly/i18n";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { EVOLY_REPLY_TO, firstNameOf } from "./email/kit";
import { sendEmail } from "./email/send";
import { type DraftMissing, draftReminderEmail } from "./email/templates";

/** Les deux modèles d'e-mail ; leur début commun suffit à les reconnaître (plainte, adresse morte). */
const TEMPLATE = "event.draft_";

/**
 * Qui peut recevoir un rappel (RG-EVT-19) : une personne qui n'a encore rien publié sur Evoly, ni seule ni dans une
 * organisation dont elle est membre, qui n'a pas demandé l'arrêt des rappels. Jamais un compte de test ou de l'équipe.
 */
const NEWCOMER = {
  deletedAt: null,
  emailVerified: true,
  isTest: false,
  platformRole: "NONE",
  eventsCreated: { none: { publishedAt: { not: null } } },
  memberships: {
    none: {
      organization: { events: { some: { publishedAt: { not: null } } } },
    },
  },
  OR: [{ draftReminder: null }, { draftReminder: { stoppedAt: null } }],
} satisfies Prisma.UserWhereInput;

/** Un événement qui attend encore d'être publié. */
const PENDING = {
  status: "DRAFT",
  deletedAt: null,
} satisfies Prisma.EventWhereInput;

const DRAFT = {
  id: true,
  title: true,
  startsAt: true,
  startTimePending: true,
  placePending: true,
  timezone: true,
  locationType: true,
  locationName: true,
  city: true,
  createdAt: true,
  updatedAt: true,
  ticketTypes: {
    where: { status: "ACTIVE" },
    select: {
      priceMinor: true,
      priceTiers: { select: { priceMinor: true } },
    },
  },
  organization: {
    select: {
      id: true,
      slug: true,
      namePending: true,
      mollieAccount: { select: { disconnectedAt: true } },
      // qui peut le publier
      members: {
        where: {
          status: "ACTIVE",
          role: { permissions: { has: "EVENTS_PUBLISH" } },
        },
        select: { userId: true },
      },
    },
  },
  createdBy: {
    select: {
      id: true,
      name: true,
      email: true,
      locale: true,
      draftReminder: true,
    },
  },
} satisfies Prisma.EventSelect;
type Draft = Prisma.EventGetPayload<{ select: typeof DRAFT }>;
type Person = NonNullable<Draft["createdBy"]>;

/**
 * Le rappel qui attend une personne, parmi ses brouillons du plus récemment touché au plus ancien. Un événement créé depuis
 * le dernier e-mail prend la place du précédent : ses deux rappels commencent. Sinon, le dernier de l'événement déjà rappelé.
 */
function nextReminder(past: Person["draftReminder"], drafts: Draft[]) {
  const fresh = drafts.find((d) => !past || d.createdAt > past.since);
  if (fresh) return { draft: fresh, firstAt: null };
  if (!past?.firstAt || past.lastAt) return null;
  const same = drafts.find((d) => d.id === past.eventId);
  return same ? { draft: same, firstAt: past.firstAt } : null;
}

/** Prend un rappel : une seule fois, même si deux exécutions se croisent. Rend le jeton de son lien d'arrêt. */
async function claim(
  userId: string,
  draft: Draft,
  firstAt: Date | null,
  now: Date,
): Promise<string | null> {
  const eventId = draft.id;
  const taken = async () => {
    if (firstAt)
      return db.draftReminder.updateMany({
        where: { userId, eventId, firstAt, lastAt: null, stoppedAt: null },
        data: { lastAt: now },
      });
    const first = { eventId, firstAt: now, lastAt: null, since: now };
    const made = await db.draftReminder.createMany({
      data: { userId, ...first },
      skipDuplicates: true,
    });
    if (made.count > 0) return made;
    return db.draftReminder.updateMany({
      where: { userId, since: { lt: draft.createdAt }, stoppedAt: null },
      data: first,
    });
  };
  if ((await taken()).count === 0) return null;
  const { token } = await db.draftReminder.findUniqueOrThrow({
    where: { userId },
    select: { token: true },
  });
  return token;
}

/** L'e-mail d'un rappel pris ; un envoi en échec est gardé, puis renvoyé par la tâche des e-mails (RG-ARC-06). */
async function send(
  person: Person,
  draft: Draft,
  last: boolean,
  token: string,
  now: Date,
) {
  const app = env().NEXT_PUBLIC_APP_URL;
  const org = draft.organization;
  const locale = toLocale(person.locale);
  const missing = publicationBlockers({
    activeTicketTypes: draft.ticketTypes.length,
    startsAt: draft.startsAt,
    now,
    organizationNamePending: org.namePending,
    startTimePending: draft.startTimePending,
    placePending: draft.placePending,
  }).filter((b): b is DraftMissing => b !== "IN_THE_PAST");
  const paid = draft.ticketTypes.some((t) =>
    [t, ...t.priceTiers].some((p) => p.priceMinor > 0),
  );
  const mollieLinked = !!org.mollieAccount && !org.mollieAccount.disconnectedAt;
  const page = `${app}/o/${encodeURIComponent(org.slug)}/events/${draft.id}`;
  await sendEmail({
    to: person.email,
    ...draftReminderEmail({
      locale,
      last,
      title: draft.title,
      firstName: firstNameOf(person.name),
      when: formatEventWhen(
        draft.startsAt,
        draft.timezone,
        locale,
        draft.startTimePending,
      ),
      where: draft.locationType === "ONLINE" ? null : venueShort(draft),
      missing,
      mollie: paid && !mollieLinked,
      url: missing.length > 0 ? page : `${page}/preview`,
      unsubscribeUrl: `${app}/arret-rappels/${token}`,
    }),
    category: "SERVICE",
    template: `${TEMPLATE}${last ? "last_reminder" : "reminder"}`,
    organizationId: org.id,
    locale,
    replyTo: EVOLY_REPLY_TO,
    unsubscribeUrl: `${app}/api/arret-rappels/${token}`,
  }).catch((err) =>
    console.error(
      "rappel d'un événement pas encore publié non envoyé",
      err instanceof Error ? err.message : "erreur",
    ),
  );
}

/**
 * Tâche planifiée (chaque minute, avec la publication programmée), RG-EVT-19 : un e-mail à qui a créé un événement et l'a
 * laissé en brouillon, trois heures après son dernier changement, puis un dernier trois jours plus tard. Un événement
 * publié, supprimé ou passé n'est plus lu ici : ses rappels s'arrêtent d'eux-mêmes.
 */
export async function sendDraftReminders(now = new Date()) {
  const drafts = await db.event.findMany({
    where: {
      ...PENDING,
      startsAt: { gt: now },
      organization: { deletedAt: null, status: "ACTIVE" },
      createdBy: NEWCOMER,
    },
    select: DRAFT,
    orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
  });
  const byPerson = new Map<string, Draft[]>();
  for (const d of drafts) {
    const { id } = d.createdBy!;
    if (!d.organization.members.some((m) => m.userId === id)) continue;
    const mine = byPerson.get(id);
    if (mine) mine.push(d);
    else byPerson.set(id, [d]);
  }
  const waiting = [...byPerson.values()].flatMap((mine) => {
    const { createdBy, updatedAt } = mine[0]!;
    const next = nextReminder(createdBy!.draftReminder, mine);
    return next ? [{ ...next, person: createdBy!, touchedAt: updatedAt }] : [];
  });
  const sent = { first: 0, last: 0 };
  if (waiting.length === 0) return sent;
  // tarifs, images, apparence : ce qui ne touche pas l'événement lui-même est au journal de l'organisation
  const log = await db.auditLog.groupBy({
    by: ["actorUserId"],
    where: {
      organizationId: {
        in: [...new Set(waiting.map((w) => w.draft.organization.id))],
      },
      actorUserId: { in: waiting.map((w) => w.person.id) },
    },
    _max: { createdAt: true },
  });
  const logged = new Map(log.map((l) => [l.actorUserId, l._max.createdAt!]));
  for (const { person, draft, firstAt, touchedAt } of waiting) {
    const last = logged.get(person.id);
    if (
      !draftReminderDue({
        now,
        lastChangeAt: last && last > touchedAt ? last : touchedAt,
        firstAt,
        timeZone: draft.timezone,
      })
    )
      continue;
    // publié ou supprimé pendant que la tâche passait
    if ((await db.event.count({ where: { id: draft.id, ...PENDING } })) === 0)
      continue;
    const token = await claim(person.id, draft, firstAt, now);
    if (!token) continue; // déjà pris par une exécution parallèle
    await send(person, draft, !!firstAt, token, now);
    sent[firstAt ? "last" : "first"]++;
  }
  return sent;
}

/**
 * Un rappel dont l'envoi a échoué attend son renvoi (RG-ARC-06). Si l'événement a été publié ou supprimé entre-temps, ou les
 * rappels arrêtés, il ne sert plus : il n'est pas renvoyé.
 */
export async function dropOutdatedDraftReminders() {
  const failed = await db.emailMessage.findMany({
    where: {
      status: "FAILED",
      nextAttemptAt: { not: null },
      template: { startsWith: TEMPLATE },
    },
    select: { id: true, toEmail: true },
  });
  for (const { id, toEmail } of failed) {
    const useful = await db.draftReminder.count({
      where: { user: { email: toEmail }, stoppedAt: null, event: PENDING },
    });
    if (useful === 0)
      await db.emailMessage.update({
        where: { id },
        data: { nextAttemptAt: null, retryPayload: Prisma.DbNull },
      });
  }
}

/** Le lien d'arrêt d'un e-mail (page sans connexion) : les rappels sont-ils arrêtés ? null : lien inconnu. */
export async function draftRemindersByToken(token: string) {
  const r = await db.draftReminder.findUnique({
    where: { token: token.slice(0, 64) },
    select: { stoppedAt: true },
  });
  return r ? { stopped: !!r.stoppedAt } : null;
}

/** « Ne plus recevoir de rappels », pour toujours : par le lien de l'e-mail ou en un clic depuis la messagerie (RFC 8058). */
export async function stopDraftReminders(token: string, now = new Date()) {
  await db.draftReminder.updateMany({
    where: { token: token.slice(0, 64), stoppedAt: null },
    data: { stoppedAt: now },
  });
}

/** Un rappel signalé comme indésirable, ou parti vers une adresse qui n'existe plus, vaut une demande d'arrêt. */
export async function stopDraftRemindersAfter(
  message: { template: string; toEmail: string },
  now: Date,
) {
  if (!message.template.startsWith(TEMPLATE)) return;
  await db.draftReminder.updateMany({
    where: { user: { email: message.toEmail.toLowerCase() }, stoppedAt: null },
    data: { stoppedAt: now },
  });
}
