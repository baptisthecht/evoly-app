"use client";

import { useEffect } from "react";
import { identifyVisitor } from "./posthogClient";

/**
 * Compte connecté (et son organisation), reconnu par PostHog seulement après accord à la mesure d'audience : ses
 * visites d'avant l'inscription rejoignent alors son parcours. Son identifiant interne seulement, jamais son adresse.
 */
export function IdentifyVisitor({
  id,
  organizationId,
  organizationSlug,
}: {
  id: string;
  organizationId?: string;
  organizationSlug?: string;
}) {
  useEffect(() => {
    identifyVisitor({
      id,
      ...(organizationId && organizationSlug
        ? { organization: { id: organizationId, slug: organizationSlug } }
        : {}),
    });
  }, [id, organizationId, organizationSlug]);
  return null;
}
