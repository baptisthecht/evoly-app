import { cache } from "react";
import { listEvents } from "@/server/events";

/** Les événements d'une organisation, lus une seule fois par requête : l'en-tête (le nombre de chaque onglet) et la page. */
export const orgEvents = cache((organizationId: string) =>
  listEvents(organizationId),
);
