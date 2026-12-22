import { formatMoney, MESSAGES, type Locale } from "@evoly/i18n";
import {
  ticketCopy,
  voidLabel,
  type RefundPolicy,
  type VoidReason,
} from "./copy";
import { ticketDate } from "./format";

/**
 * Règles de contenu communes au billet PDF et aux pass Wallet (maquette `UIUX/billets-wallet.html`) : un champ n'est
 * écrit que s'il a une valeur, un billet qui ne vaut plus porte le nom du scanner, jamais un mot sur les frais.
 */

const nb = "\u00a0";

/** Code du billet en deux groupes : « 4UF6 ENWQ ». */
export const groupCode = (code: string) =>
  code.length > 4 ? `${code.slice(0, 4)}${nb}${code.slice(4)}` : code;

export const holderName = (
  first: string | null | undefined,
  last: string | null | undefined,
) => (first ? `${first} ${last ?? ""}`.trim() : null);

export interface Seat {
  row: string;
  label: string;
}

/** Place courte, sur la face d'un pass : « F · 14 ». */
export const seatShort = (s: Seat) => `${s.row} · ${s.label}`;

/** Place en entier : « Rang F · Place 14 ». */
export const seatLong = (s: Seat, locale: Locale) =>
  ticketCopy(locale).seatLong(s.row, s.label);

/** Initiale de la pastille : la première lettre ou le premier chiffre du nom. */
export function initialOf(name: string): string | null {
  const m = /[\p{L}\p{N}]/u.exec(name);
  return m ? m[0].toLocaleUpperCase() : null;
}

export interface Venue {
  locationType: string;
  locationName: string | null;
  addressLine1: string | null;
  postalCode: string | null;
  city: string | null;
}

/** Lieu court : « Salle des fêtes, Namur » ; rien pour un événement en ligne. */
export function venueShort(e: Venue): string | null {
  if (e.locationType === "ONLINE") return null;
  return [e.locationName, e.city].filter(Boolean).join(", ") || null;
}

/** Adresse complète, seulement si elle dit plus que le lieu court : « Salle des fêtes, Rue de Fer 25, 5000 Namur ». */
export function venueAddress(e: Venue): string | null {
  if (e.locationType === "ONLINE" || (!e.addressLine1 && !e.postalCode))
    return null;
  return (
    [
      e.locationName,
      e.addressLine1,
      [e.postalCode, e.city].filter(Boolean).join(" "),
    ]
      .filter(Boolean)
      .join(", ") || null
  );
}

/** Prix payé pour le billet (sans frais de service) : « 22,00 € », « Gratuit ». */
export const priceText = (minor: number, currency: string, locale: Locale) =>
  minor === 0
    ? ticketCopy(locale).free
    : formatMoney(minor, currency, locale).replace(/\u202f/g, nb);

/** Conditions de remboursement de l'événement, comme la page de l'événement les annonce. */
export function refundText(
  policy: RefundPolicy,
  deadline: Date | null,
  timezone: string,
  locale: Locale,
): string {
  if (policy === "UNTIL_DEADLINE" && deadline)
    return ticketCopy(locale).refundUntil(
      ticketDate(deadline, timezone, locale),
    );
  // les mots de la page de l'événement, comme la maquette
  return MESSAGES[locale].orders[`policy_${policy}`];
}

/** État d'un billet : null s'il vaut, sinon la raison pour laquelle il ne vaut plus. */
export function voidReasonOf(
  status: string | null | undefined,
  reason: string | null | undefined,
): VoidReason | null {
  if (!status || status === "VALID" || status === "CHECKED_IN") return null;
  if (status === "REFUNDED") return "REFUNDED";
  return reason &&
    [
      "RESOLD",
      "REFUNDED",
      "EVENT_CANCELLED",
      "ORDER_CANCELLED",
      "MANUAL",
    ].includes(reason)
    ? (reason as VoidReason)
    : "OTHER";
}

/** Le mot du bandeau : ce que la page est (« Billet 1 sur 2 », « Billet désactivé · Revendu », « Retrait des options »). */
export function eyebrow(
  p: {
    kind: "ticket" | "options";
    void?: VoidReason | null;
    index?: [number, number] | null;
  },
  locale: Locale,
): string {
  const c = ticketCopy(locale);
  if (p.kind === "options") return c.optionsPickup;
  if (p.void) return voidLabel(p.void, locale);
  return p.index && p.index[1] > 1
    ? c.ticketOf(p.index[0], p.index[1])
    : c.ticket;
}
