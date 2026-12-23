/** Onglets de la page Événements, dans l'ordre de la maquette (UIUX/appli-charte « Événements »). */
export const EVENT_TABS = ["upcoming", "past", "drafts", "archived"] as const;
export type EventTabKey = (typeof EVENT_TABS)[number];

const CLOSED = ["ENDED", "ARCHIVED", "CANCELLED"];

/**
 * Événements de chaque onglet. « À venir » (maquette) : les événements publiés à venir et les brouillons, dans l'ordre
 * des dates ; « Passés » et « Archivés » : du plus récent au plus ancien.
 */
export function groupEvents<E extends { status: string; startsAt: Date }>(
  events: readonly E[],
  now = Date.now(),
): Record<EventTabKey, E[]> {
  const drafts = events.filter((e) => e.status === "DRAFT");
  const upcoming = events.filter(
    (e) =>
      e.status !== "DRAFT" &&
      e.startsAt.getTime() >= now &&
      !CLOSED.includes(e.status),
  );
  return {
    upcoming: [...upcoming, ...drafts].sort(
      (a, b) => a.startsAt.getTime() - b.startsAt.getTime(),
    ),
    past: events
      .filter(
        (e) =>
          e.status !== "DRAFT" &&
          e.status !== "ARCHIVED" &&
          (e.startsAt.getTime() < now || CLOSED.includes(e.status)),
      )
      .reverse(),
    drafts,
    archived: events.filter((e) => e.status === "ARCHIVED").reverse(),
  };
}

/** Adresse d'un onglet (« À venir » sans paramètre). */
export const eventTabHref = (base: string, k: EventTabKey) =>
  `${base}/events${k === "upcoming" ? "" : `?tab=${k}`}`;
