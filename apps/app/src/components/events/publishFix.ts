/**
 * Où donner ce qui empêche encore de publier (RG-EVT-02, RG-ONB-06) : le nom dans les réglages de l'organisation, le
 * tarif dans la billetterie, le lieu dans l'onglet Lieu des réglages de l'événement, l'heure et la date au champ
 * « Début » de son onglet Général. La liste « Avant de publier » et le refus de « Publier » mènent au même endroit.
 */
export const PUBLISH_BLOCKERS = [
  "ORGANIZATION_NAME_MISSING",
  "NO_TICKET_TYPE",
  "TIME_MISSING",
  "PLACE_MISSING",
  "IN_THE_PAST",
] as const;
export type PublishBlocker = (typeof PUBLISH_BLOCKERS)[number];

export function publishFixHref(
  orgSlug: string,
  eventId: string,
  blocker: PublishBlocker,
): string {
  if (blocker === "ORGANIZATION_NAME_MISSING") return `/o/${orgSlug}/settings`;
  const event = `/o/${orgSlug}/events/${eventId}`;
  if (blocker === "NO_TICKET_TYPE") return `${event}/tickets`;
  if (blocker === "PLACE_MISSING") return `${event}/settings/venue`;
  return `${event}/settings#startsAtLocal`;
}

/** Le détail manquant d'un refus (« PUBLISH_TIME_MISSING »), ou null si le refus vient d'autre chose. */
export function publishBlocker(error: string): PublishBlocker | null {
  const key = error.replace(/^PUBLISH_/, "");
  return PUBLISH_BLOCKERS.find((b) => b === key) ?? null;
}

/** Tous les détails manquants d'un refus : le serveur les dit d'un coup, pour ne pas refuser une fois par détail. */
export function publishBlockers(refused: {
  error: string;
  details?: string[];
}): PublishBlocker[] {
  return (refused.details ?? [refused.error])
    .map(publishBlocker)
    .filter((b) => b !== null);
}
