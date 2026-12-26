import type { Minor } from "./money";

/** Prix minimum d'un billet payant par devise (RG-TKT-01, décision 8). */
export const MIN_PAID_PRICE: Readonly<Record<string, Minor>> = {
  EUR: 100,
  GBP: 100,
  CHF: 100,
  USD: 100,
  CAD: 100,
  AUD: 100,
};

export type PriceCheck = "OK" | "NEGATIVE" | "NOT_INTEGER" | "BELOW_MINIMUM";

export function checkTicketPrice(
  priceMinor: number,
  currency: string,
): PriceCheck {
  if (!Number.isSafeInteger(priceMinor)) return "NOT_INTEGER";
  if (priceMinor < 0) return "NEGATIVE";
  if (priceMinor === 0) return "OK";
  return priceMinor >= (MIN_PAID_PRICE[currency] ?? 100)
    ? "OK"
    : "BELOW_MINIMUM";
}

/** RG-TKT-05 : prix de base figé après la première vente. */
export function canEditBasePrice(ticketType: {
  priceLockedAt?: Date | null;
  quantitySold: number;
}): boolean {
  return !ticketType.priceLockedAt && ticketType.quantitySold === 0;
}

/** RG-TKT-05 : la quantité ne peut pas descendre sous le nombre déjà vendu ou réservé. */
export function canSetQuantity(
  newQuantity: number | null,
  ticketType: {
    quantitySold: number;
    quantityHeld: number;
    quantityAllocated?: number;
  },
): boolean {
  if (newQuantity == null) return true;
  // jamais sous les places vendues, en cours de paiement ou confiées aux réseaux
  return (
    Number.isInteger(newQuantity) &&
    newQuantity >=
      ticketType.quantitySold +
        ticketType.quantityHeld +
        (ticketType.quantityAllocated ?? 0)
  );
}

/** RG-TKT-06 : suppression uniquement sans vente ; sinon masquer ou archiver. */
export function canDeleteTicketType(ticketType: {
  quantitySold: number;
  quantityHeld: number;
  quantityAllocated?: number;
}): boolean {
  return (
    ticketType.quantitySold === 0 &&
    ticketType.quantityHeld === 0 &&
    (ticketType.quantityAllocated ?? 0) === 0
  );
}

/** RG-TKT-09 : prix d'un palier figé dès sa première vente ; dates et quota restent modifiables. */
export function canEditTierPrice(tier: {
  lockedAt?: Date | null;
  quantitySold: number;
}): boolean {
  return !tier.lockedAt && tier.quantitySold === 0;
}

export type PublicationBlocker =
  | "ORGANIZATION_NAME_MISSING"
  | "NO_TICKET_TYPE"
  | "TIME_MISSING"
  | "PLACE_MISSING"
  | "IN_THE_PAST";

/**
 * RG-EVT-02 : conditions de publication d'un événement, dans l'ordre de la page de création rapide (qui organise, prix,
 * heure, lieu). Mollie n'en fait plus partie (RG-ONB-03) : un tarif payant attend, « bientôt en vente ».
 */
export function publicationBlockers(input: {
  activeTicketTypes: number;
  startsAt: Date;
  now: Date;
  /** RG-ONB-06 : détails laissés à plus tard à la création rapide */
  organizationNamePending?: boolean;
  startTimePending?: boolean;
  placePending?: boolean;
}): PublicationBlocker[] {
  const blockers: PublicationBlocker[] = [];
  if (input.organizationNamePending) blockers.push("ORGANIZATION_NAME_MISSING");
  if (input.activeTicketTypes === 0) blockers.push("NO_TICKET_TYPE");
  if (input.startTimePending) blockers.push("TIME_MISSING");
  if (input.placePending) blockers.push("PLACE_MISSING");
  if (input.startsAt.getTime() <= input.now.getTime())
    blockers.push("IN_THE_PAST");
  return blockers;
}

/** RG-ONB-03 : un tarif payant ne se vend qu'une fois le compte de paiement prêt ; d'ici là, « bientôt en vente ». */
export function awaitingPayments(
  priceMinor: number,
  paymentsReady: boolean,
): boolean {
  return priceMinor > 0 && !paymentsReady;
}

/**
 * RG-ONB-03 : la page est en ligne, mais rien ne s'y vend encore : tous les tarifs actifs, paliers compris, attendent le
 * compte de paiement. L'événement est « En ligne », pas « En vente ».
 */
export function salesAwaitPayments(
  ticketTypes: readonly {
    status: string;
    priceMinor: number;
    priceTiers: readonly { priceMinor: number }[];
  }[],
  paymentsReady: boolean,
): boolean {
  const active = ticketTypes.filter((t) => t.status === "ACTIVE");
  return (
    active.length > 0 &&
    active.every((t) =>
      [t, ...t.priceTiers].every((p) =>
        awaitingPayments(p.priceMinor, paymentsReady),
      ),
    )
  );
}
