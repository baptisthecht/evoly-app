import "server-only";
import {
  effectiveEnd,
  EVENT_CHANGE_DELAY_MS,
  type EventChange,
  eventChange,
  eventChangeRefundUntil,
  type EventChangeUndo,
  eventChangeUndo,
  type EventWhenWhere,
} from "@evoly/core";
import type { Prisma } from "@evoly/db";
import { db } from "@/lib/db";

/*
 * RG-EVT-05 : la date, l'heure ou le lieu d'un événement publié change, ses acheteurs l'apprennent par e-mail. Une seule
 * annonce en attente par événement : elle garde ce que la page de vente a affiché, et part dix minutes après la dernière
 * modification (`eventChangeEmails.ts`), à ceux qui ont réservé ou payé quand elle affichait autre chose.
 */

/** Ce qu'une annonce garde d'un événement. */
export const WHEN_WHERE = {
  startsAt: true,
  endsAt: true,
  timezone: true,
  locationType: true,
  locationName: true,
  addressLine1: true,
  postalCode: true,
  city: true,
} as const satisfies Prisma.EventSelect;

export const snapshot = (e: EventWhenWhere) => ({
  startsAt: e.startsAt.toISOString(),
  endsAt: e.endsAt?.toISOString() ?? null,
  timezone: e.timezone,
  locationType: e.locationType,
  locationName: e.locationName ?? null,
  addressLine1: e.addressLine1 ?? null,
  postalCode: e.postalCode ?? null,
  city: e.city ?? null,
});

export function restored(json: Prisma.JsonValue): EventWhenWhere {
  const s = json as ReturnType<typeof snapshot>;
  return {
    ...s,
    startsAt: new Date(s.startsAt),
    endsAt: s.endsAt ? new Date(s.endsAt) : null,
  };
}

const same = (a: EventWhenWhere, b: EventWhenWhere) =>
  JSON.stringify(snapshot(a)) === JSON.stringify(snapshot(b));

export const isOver = (e: EventWhenWhere, now: Date) =>
  effectiveEnd(e.startsAt, e.endsAt) <= now;

/** Les états où un événement a des acheteurs à prévenir : ni brouillon, ni annulé, ni terminé. */
export const OPEN_STATUSES = ["PUBLISHED", "SALES_PAUSED"] as const;
const isOpen = (status: string) =>
  (OPEN_STATUSES as readonly string[]).includes(status);

/** Ce que la page de vente a affiché, et depuis quand. */
export type Shown = EventWhenWhere & { from: Date };
type Interim = ReturnType<typeof snapshot> & { from: string };

/** Tout ce qu'elle a affiché, dans l'ordre : avant la première modification, entre deux, puis `after`, depuis la dernière. */
export const shownStates = (
  n: {
    before: Prisma.JsonValue;
    interim: Prisma.JsonValue;
    changedAt: Date;
  },
  after: EventWhenWhere,
): Shown[] => [
  { ...restored(n.before), from: new Date(0) },
  ...(n.interim as Interim[]).map((s) => ({
    ...restored(s),
    from: new Date(s.from),
  })),
  { ...after, from: n.changedAt },
];

/**
 * La date choisie était déjà passée au moment de l'écrire (une année mal tapée, la fin corrigée ou non), ou l'événement est
 * terminé depuis : personne à prévenir tant qu'elle reste.
 */
export function isPast(states: Shown[], now: Date): boolean {
  const after = states.at(-1)!;
  return (
    isOver(after, now) ||
    (!!eventChange(states[0]!, after)?.start && after.startsAt <= after.from)
  );
}

/**
 * À l'enregistrement des réglages, dans la même transaction, juste avant d'écrire `next` : l'annonce créée ou repoussée, et
 * la date du dernier changement à écrire sur l'événement (rien : inchangée), d'où part le délai pour rendre ses billets.
 */
export async function recordEventChange(
  tx: Prisma.TransactionClient,
  eventId: string,
  next: EventWhenWhere,
): Promise<{ major: boolean; lastMajorChangeAt?: Date | null }> {
  // deux enregistrements en même temps, une réservation, l'envoi qui commence : l'un après l'autre. « NO KEY » : un gros
  // import de billets ne retient pas les réglages
  await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${eventId} FOR NO KEY UPDATE`;
  // lue après l'attente : qui a réservé pendant ce temps l'a fait avant ce changement
  const now = new Date();
  const saved = await tx.event.findUniqueOrThrow({
    where: { id: eventId },
    select: { ...WHEN_WHERE, status: true, lastMajorChangeAt: true },
  });
  if (!isOpen(saved.status) || same(saved, next)) return { major: false };
  const major = !!eventChange(saved, next);
  const waiting = await tx.eventChangeNotice.findFirst({
    where: { eventId, startedAt: null },
  });
  // déjà passé pour ses acheteurs : plus rien à leur annoncer
  if (!waiting && isOver(saved, now))
    return major ? { major, lastMajorChangeAt: now } : { major };
  const previous = waiting
    ? waiting.previousMajorChangeAt
    : saved.lastMajorChangeAt;
  if (waiting)
    await tx.eventChangeNotice.update({
      where: { id: waiting.id },
      data: {
        changedAt: now,
        interim: [
          ...(waiting.interim as Interim[]),
          { ...snapshot(saved), from: waiting.changedAt.toISOString() },
        ],
      },
    });
  else
    await tx.eventChangeNotice.create({
      data: {
        eventId,
        before: snapshot(saved),
        previousMajorChangeAt: previous,
        changedAt: now,
      },
    });
  // tout revenu comme avant la première modification : le délai pour rendre ses billets aussi
  const before = waiting ? restored(waiting.before) : saved;
  return {
    major,
    lastMajorChangeAt: eventChange(before, next) ? now : previous,
  };
}

/**
 * Les commandes à prévenir : réservées ou payées quand la page affichait autre chose, payées ou gratuites, avec un billet
 * valable.
 */
export const ordersToTell = (eventId: string, states: Shown[]) =>
  ({
    ...reservedBefore(eventId, states),
    status: { in: ["PAID", "PARTIALLY_REFUNDED"] },
    tickets: { some: { status: { in: ["VALID", "CHECKED_IN"] } } },
    // vendu sur place sans adresse, ou anonymisé (RG-RGPD-03) : personne à qui écrire
    NOT: [{ buyerEmail: "" }, { buyerEmail: { endsWith: "@evoly.invalid" } }],
  }) satisfies Prisma.OrderWhereInput;

/** Réservées ou payées quand la page affichait autre chose que ce qui est annoncé. */
export const reservedBefore = (eventId: string, states: Shown[]) =>
  ({
    eventId,
    OR: states.flatMap((s, i) => {
      if (!eventChange(s, states.at(-1)!)) return [];
      const at = { gte: s.from, lt: states[i + 1]!.from };
      return [{ createdAt: at }, { paidAt: at }];
    }),
  }) satisfies Prisma.OrderWhereInput;

/** Ce que l'acheteur croit bon : ce que dit sa confirmation ou, si c'est toujours vrai, ce qu'il a vu en réservant. */
export function knownBy(
  order: { createdAt: Date; paidAt: Date | null },
  states: Shown[],
): EventWhenWhere {
  const seen = [order.paidAt ?? order.createdAt, order.createdAt].map((at) =>
    states.filter((s) => s.from <= at).at(-1)!,
  );
  return seen.find((s) => eventChange(s, states.at(-1)!)) ?? states[0]!;
}

/** Une annonce gardée après un échec dit-elle encore vrai ? Ni annulé, ni terminé, ni un autre changement annoncé depuis. */
export async function stillTrue(
  noticeId: string | null,
  now: Date,
): Promise<boolean> {
  const n = await db.eventChangeNotice.findUnique({
    where: { id: noticeId ?? "" },
    select: {
      after: true,
      event: {
        select: {
          status: true,
          deletedAt: true,
          changeNotices: {
            where: { startedAt: { not: null } },
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { id: true },
          },
        },
      },
    },
  });
  return (
    !!n?.after &&
    !n.event.deletedAt &&
    isOpen(n.event.status) &&
    n.event.changeNotices[0]?.id === noticeId &&
    !isOver(restored(n.after), now)
  );
}

/**
 * D'où part le délai pour rendre les billets d'une commande : le dernier changement de l'événement ou, s'il est revenu comme
 * avant, celui que son acheteur a appris par e-mail parce qu'il avait commandé entre-temps.
 */
export async function orderChangedAt(
  orderId: string,
  eventChangedAt: Date | null,
): Promise<Date | null> {
  const told = await db.emailMessage.findFirst({
    where: { orderId, eventChangeId: { not: null } },
    orderBy: { queuedAt: "desc" },
    select: { eventChange: { select: { changedAt: true } } },
  });
  const at = told?.eventChange?.changedAt;
  return at && (!eventChangedAt || at > eventChangedAt) ? at : eventChangedAt;
}

/**
 * Où en est l'annonce, pour l'organisateur, dans les réglages : à venir, retenue parce que la date choisie est déjà passée,
 * en train de partir, ou partie, tant qu'un billet payé peut encore être rendu. Rien sans acheteur à prévenir.
 */
export interface EventChangeState {
  kind: "waiting" | "past" | "sending" | "sent";
  buyers: number;
  /** L'heure du départ, ou celle du dernier e-mail parti. */
  at: Date;
  /** Au moins un billet payé : il peut être remboursé pendant quatorze jours. */
  paid: boolean;
  /** Ce que savaient les acheteurs d'avant, et ce qu'il faut remettre pour ne rien leur envoyer. */
  before: EventWhenWhere;
  undo: EventChangeUndo;
  /** Ce qui change pour eux ; rien quand tout est remis comme avant et que seuls ceux d'entre-temps restent à prévenir. */
  change: EventChange | null;
}

export async function eventChangeState(
  eventId: string,
  now = new Date(),
): Promise<EventChangeState | null> {
  const [event, notices] = await Promise.all([
    db.event.findUnique({
      where: { id: eventId },
      select: { ...WHEN_WHERE, status: true },
    }),
    db.eventChangeNotice.findMany({
      where: { eventId },
      orderBy: { createdAt: "desc" },
      take: 2,
    }),
  ]);
  if (!event || !isOpen(event.status)) return null;
  for (const n of notices) {
    const states = shownStates(n, n.after ? restored(n.after) : event);
    const before = states[0]!;
    const change = eventChange(before, states.at(-1)!);
    // un détail corrigé, ou ceux d'entre-temps prévenus : la dernière annonce partie reste à l'écran
    if (!change && n.startedAt) continue;
    if (n.sentAt && eventChangeRefundUntil(n.changedAt) < now) return null;
    const past = !n.startedAt && isPast(states, now);
    if (past && isOver(before, now)) return null; // terminé entre-temps
    const orders = await db.order.findMany({
      where: ordersToTell(eventId, states),
      select: { buyerEmail: true, totalMinor: true },
    });
    const buyers =
      n.buyers ??
      new Set(orders.map((o) => o.buyerEmail.trim().toLowerCase())).size;
    if (!buyers && change) return null;
    if (!buyers) continue;
    const due = n.changedAt.getTime() + EVENT_CHANGE_DELAY_MS;
    return {
      kind: n.sentAt
        ? "sent"
        : n.startedAt
          ? "sending"
          : past
            ? "past"
            : "waiting",
      buyers,
      at: n.sentAt ?? new Date(Math.max(due, now.getTime())),
      paid: orders.some((o) => o.totalMinor > 0),
      before,
      undo: eventChangeUndo(before, event),
      change,
    };
  }
  return null;
}
