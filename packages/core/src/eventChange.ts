import { EVENT_CHANGE_REFUND_DAYS } from "./refunds";
import { utcToZonedLocal } from "./time";
import { samePlace, type VenueFields } from "./venue";

/**
 * RG-EVT-05 : la date, l'heure ou le lieu d'un événement publié change, ses acheteurs l'apprennent par e-mail. Ici, ce qui
 * compte comme un changement : ce qu'un acheteur doit savoir pour venir au bon endroit au bon moment.
 */
export interface EventWhenWhere extends VenueFields {
  startsAt: Date;
  endsAt?: Date | null;
  timezone: string;
  locationType: "PHYSICAL" | "ONLINE" | "HYBRID";
}

export interface EventChange {
  /** Un autre jour, ou une autre heure du même jour. */
  start: "date" | "time" | null;
  /** Pareil pour la fin ; rien quand elle suit simplement le début. */
  end: "date" | "time" | null;
  place: boolean;
}

/**
 * Le temps de finir une modification : les réglages s'enregistrent seuls une seconde après la dernière touche, et la date
 * puis le lieu ne font qu'un e-mail. L'ancienne valeur remise dans ce délai, rien ne part.
 */
export const EVENT_CHANGE_DELAY_MS = 10 * 60_000;

const DAY_MS = 86_400_000;

/**
 * Ce qui change pour un acheteur entre deux états d'un événement ; rien s'il viendrait quand même au bon endroit au bon
 * moment : une faute corrigée, une adresse ou une fin ajoutées, un détail retiré, un lien en plus de la salle.
 */
export function eventChange(
  before: EventWhenWhere,
  after: EventWhenWhere,
): EventChange | null {
  // à une salle, l'heure compte là où elle est : un fuseau corrigé n'y change rien ; en ligne, c'est l'instant
  const online = [before, after].every((e) => e.locationType === "ONLINE");
  const from = clock(before);
  const to = clock(after);
  const moved = (a: Date, b: Date, x: string, y: string) =>
    online ? a.getTime() !== b.getTime() : x !== y;
  const start = moved(before.startsAt, after.startsAt, from.start, to.start)
    ? from.start.slice(0, 10) === to.start.slice(0, 10)
      ? "time"
      : "date"
    : null;
  const end =
    before.endsAt &&
    after.endsAt &&
    from.length !== to.length &&
    moved(before.endsAt, after.endsAt, from.end, to.end)
      ? endChange(from, to)
      : null;
  const place =
    (venue(before) && !venue(after)) ||
    (remote(before) && !remote(after)) ||
    (venue(before) && venue(after) && !samePlace(before, after));
  return start || end || place ? { start, end, place } : null;
}

const venue = (e: EventWhenWhere) => e.locationType !== "ONLINE";
const remote = (e: EventWhenWhere) => e.locationType !== "PHYSICAL";

/** Le début, la fin et la durée, lus sur la pendule de l'événement. */
function clock(e: EventWhenWhere) {
  const start = utcToZonedLocal(e.startsAt, e.timezone);
  const end = e.endsAt ? utcToZonedLocal(e.endsAt, e.timezone) : "";
  return {
    start,
    end,
    length: Date.parse(`${end}Z`) - Date.parse(`${start}Z`),
  };
}

type Clock = ReturnType<typeof clock>;

/**
 * La fin d'une soirée se dit par son heure, même passé minuit ; son jour ne compte que pour un événement d'un jour entier
 * ou plus. Une soirée déplacée qui finit à la même heure n'a donc pas de fin à annoncer.
 */
function endChange(from: Clock, to: Clock): EventChange["end"] {
  const days = Math.max(from.length, to.length) >= DAY_MS;
  if (days && from.end.slice(0, 10) !== to.end.slice(0, 10)) return "date";
  return from.end.slice(11) === to.end.slice(11) ? null : "time";
}

/** Ce que l'organisateur doit remettre pour que rien ne parte. */
export interface EventChangeUndo {
  start: boolean;
  /**
   * La fin, son heure seule quand le jour n'a pas bougé ; même quand elle a seulement suivi le début, car lui remis seul la
   * ferait changer à son tour.
   */
  end: "date" | "time" | null;
  /** Le fuseau d'un événement en ligne, où la même heure est un autre instant. */
  zone: boolean;
  /** « Sur place », « En ligne » ou « Les deux ». */
  type: boolean;
  venue: boolean;
}

/** Tout ce qui, remis comme avant, suffit pour qu'il n'y ait plus rien à annoncer (`eventChange` : rien). */
export function eventChangeUndo(
  before: EventWhenWhere,
  after: EventWhenWhere,
): EventChangeUndo {
  const change = eventChange(before, after);
  const from = clock(before);
  const to = clock(after);
  const time = !!(change?.start || change?.end);
  const type =
    !!change?.place &&
    ((venue(before) && !venue(after)) || (remote(before) && !remote(after)));
  // en ligne une fois le type remis : l'heure redevient un instant, et le fuseau compte
  const online =
    before.locationType === "ONLINE" &&
    (type || after.locationType === "ONLINE");
  return {
    start: time && from.start !== to.start,
    end:
      time && from.end && to.end && from.end !== to.end
        ? from.end.slice(0, 10) === to.end.slice(0, 10)
          ? "time"
          : "date"
        : null,
    zone:
      !!change &&
      online &&
      from.start !== utcToZonedLocal(before.startsAt, after.timezone),
    type,
    venue:
      !!change?.place &&
      venue(before) &&
      !(venue(after) && samePlace(before, after)),
  };
}

/** Un événement d'un jour entier ou plus : sa fin se dit avec sa date. */
export const lastsDays = (e: {
  startsAt: Date;
  endsAt?: Date | null;
}): boolean =>
  !!e.endsAt && e.endsAt.getTime() - e.startsAt.getTime() >= DAY_MS;

/** Jusqu'à quand un acheteur peut rendre ses billets après un changement (RG-EVT-05, décision 9). */
export function eventChangeRefundUntil(changedAt: Date): Date {
  return new Date(changedAt.getTime() + EVENT_CHANGE_REFUND_DAYS * DAY_MS);
}
