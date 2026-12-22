import "server-only";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

/*
 * Les e-mails d'abonnement de l'ancien modèle (Pro, prélèvements, facture, fin du Pro) sont supprimés depuis le
 * 22 décembre 2026 : il n'y a plus d'abonnement. Le code de l'abonnement, gardé pour une offre payante future, garde ces
 * deux outils ; une telle offre aura ses propres e-mails, dans le gabarit de la nouvelle charte.
 */

/** Page Abonnement de l'organisation, dans l'application. */
export const billingUrl = (slug: string) =>
  `${env().NEXT_PUBLIC_APP_URL}/o/${slug}/billing`;

/** Propriétaire de l'organisation (client Mollie d'un abonnement). */
export async function subscriptionOwner(organizationId: string) {
  const m = await db.organizationMember.findFirst({
    where: { organizationId, role: { systemKey: "OWNER" } },
    include: { user: { select: { email: true, name: true } } },
  });
  return m?.user ?? null;
}
