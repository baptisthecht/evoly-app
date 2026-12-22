import "server-only";
import { randomBytes } from "node:crypto";
import { can, CoreError, startReminderDueAt } from "@evoly/core";
import { formatDateTime, toLocale } from "@evoly/i18n";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { findOrgContext } from "@/server/context";
import { EVOLY_REPLY_TO } from "@/server/email/kit";
import { sendEmail } from "@/server/email/send";
import { startMollieReminderEmail } from "@/server/email/templates";
import { salesOpenFor } from "./create";
import type { StartUser } from "./session";

/** Les rappels traités restent 30 jours (le lien d'annulation de l'e-mail répond encore), puis s'effacent. */
const KEEP_MS = 30 * 86_400_000;

/** Ce que le rappel doit savoir de l'événement, à la demande comme à l'heure dite. */
const EVENT = {
  id: true,
  title: true,
  status: true,
  deletedAt: true,
  startsAt: true,
  timezone: true,
  organizationId: true,
  organization: { select: { slug: true, name: true, namePending: true } },
} as const;

/** Le compte peut-il encore relier Mollie pour cette organisation (membre actif, organisation qui n'est pas suspendue) ? */
async function canConnectMollie(userId: string, slug: string) {
  const found = await findOrgContext(userId, slug);
  return !!found && !found.readOnly && can(found.membership, "PAYMENTS_MANAGE");
}

/**
 * RG-ONB-07 : « Me le rappeler demain à 18 h », sur la page publiée d'un événement payant dont la vente attend Mollie.
 * Un seul rappel par compte et par événement : le redemander avant l'heure le reprogramme, après il est refusé.
 */
export async function scheduleStartReminder(
  user: StartUser,
  eventId: string,
  deviceTimeZone: string | null,
  locale: string,
  now = new Date(),
) {
  const event = await db.event.findFirst({
    where: { id: eventId, deletedAt: null },
    select: EVENT,
  });
  if (!event) throw new CoreError("NOT_FOUND");
  if (!(await canConnectMollie(user.id, event.organization.slug)))
    throw new CoreError("FORBIDDEN");
  if (event.status !== "PUBLISHED" || event.startsAt <= now)
    throw new CoreError("REMINDER_NOT_PUBLISHED");
  if (await salesOpenFor(event.id, event.organizationId))
    throw new CoreError("REMINDER_NOT_NEEDED");
  const key = { eventId_userId: { eventId, userId: user.id } };
  const before = await db.startReminder.findUnique({ where: key });
  if (before?.doneAt) throw new CoreError("REMINDER_ALREADY_SENT");
  const dueAt = startReminderDueAt(now, deviceTimeZone, event.timezone);
  const r = await db.startReminder.upsert({
    where: key,
    create: {
      eventId,
      userId: user.id,
      email: user.email,
      locale: toLocale(locale),
      dueAt,
      token: randomBytes(18).toString("base64url"),
    },
    update: { email: user.email, locale: toLocale(locale), dueAt },
  });
  return { prevu: r.dueAt.toISOString(), email: r.email };
}

/** « Annuler le rappel » sur la page : le rappel de ce compte pour cet événement, tant qu'il n'est pas parti. */
export async function cancelStartReminder(user: StartUser, eventId: string) {
  const { count } = await db.startReminder.deleteMany({
    where: { eventId, userId: user.id, doneAt: null },
  });
  return { annule: count > 0 };
}

/** Le rappel d'un lien d'annulation (page sans connexion) : à venir, déjà traité, ou inconnu (effacé). */
export async function startReminderByToken(token: string) {
  const r = await db.startReminder.findUnique({
    where: { token: token.slice(0, 64) },
    select: { doneAt: true, event: { select: { title: true } } },
  });
  return r ? { done: !!r.doneAt, title: r.event.title } : null;
}

/** Annulation par le lien de l'e-mail ou en un clic depuis la messagerie (RFC 8058) ; un rappel parti ne change plus. */
export async function cancelStartReminderByToken(token: string) {
  await db.startReminder.deleteMany({
    where: { token: token.slice(0, 64), doneAt: null },
  });
}

/** Le prénom de l'en-tête de l'e-mail : le premier mot du nom du compte, s'il y en a un (jamais une adresse e-mail). */
const firstNameOf = (name: string | null | undefined) => {
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  return first && !first.includes("@") ? first : null;
};

/**
 * Tâche planifiée (chaque minute, avec la publication programmée) : les rappels dont l'heure est venue. Chacun est pris
 * une seule fois, même si deux exécutions se croisent ; l'e-mail ne part que s'il sert encore : événement en ligne et
 * à venir, vente toujours en attente de Mollie, compte qui peut encore la relier.
 */
export async function sendStartReminders(now = new Date(), limit = 100) {
  const due = await db.startReminder.findMany({
    where: { doneAt: null, dueAt: { lte: now } },
    include: { user: { select: { name: true } }, event: { select: EVENT } },
    orderBy: [{ dueAt: "asc" }, { id: "asc" }],
    take: limit,
  });
  let sent = 0;
  let skipped = 0;
  const app = env().NEXT_PUBLIC_APP_URL;
  for (const r of due) {
    const claimed = await db.startReminder.updateMany({
      where: { id: r.id, doneAt: null },
      data: { doneAt: now },
    });
    if (claimed.count === 0) continue; // déjà pris par une exécution parallèle
    const e = r.event;
    const useful =
      e.status === "PUBLISHED" &&
      !e.deletedAt &&
      e.startsAt > now &&
      !(await salesOpenFor(e.id, e.organizationId)) &&
      (await canConnectMollie(r.userId, e.organization.slug));
    if (!useful) {
      skipped++;
      continue;
    }
    const locale = toLocale(r.locale);
    const mail = startMollieReminderEmail({
      title: e.title,
      date: formatDateTime(e.startsAt, e.timezone, locale),
      organization: e.organization.namePending ? null : e.organization.name,
      firstName: firstNameOf(r.user.name),
      mollieUrl: `${app}/o/${encodeURIComponent(e.organization.slug)}/settings/payments`,
      unsubscribeUrl: `${app}/rappel/${r.token}`,
      locale,
    });
    await db.startReminder.update({
      where: { id: r.id },
      data: { sent: true },
    });
    // un envoi en échec est gardé et renvoyé par la tâche des e-mails (RG-ARC-06) : le rappel reste pris
    await sendEmail({
      to: r.email,
      ...mail,
      category: "SERVICE",
      template: "start.mollie_reminder",
      organizationId: e.organizationId,
      locale,
      replyTo: EVOLY_REPLY_TO,
      unsubscribeUrl: `${app}/api/start/rappel/${r.token}`,
    }).catch((err) =>
      console.error(
        "rappel de la création rapide non envoyé",
        err instanceof Error ? err.message : "erreur",
      ),
    );
    sent++;
  }
  await db.startReminder.deleteMany({
    where: { doneAt: { lt: new Date(now.getTime() - KEEP_MS) } },
  });
  return { sent, skipped };
}
