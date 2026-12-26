import "server-only";
import { can, isCustomized } from "@evoly/core";
import { db } from "@/lib/db";
import { mollieState } from "@/lib/mollieState";
import type { OrgContext } from "./context";

/** Ce que la personnalisation enregistre sur un événement (`isCustomized`, RG-EVT-15). */
export const lookSelect = {
  layout: true,
  colorStyle: true,
  pageSections: true,
  primaryColor: true,
  accentColor: true,
  backgroundColor: true,
  radius: true,
  headingFont: true,
  bodyFont: true,
  buttonLabel: true,
  coverImageUrl: true,
  posterImageUrl: true,
  galleryImageUrls: true,
  pageBackground: true,
} as const;

/**
 * RG-EVT-15 : les prochaines étapes d'un événement publié et à venir, jusqu'à la première vente (ou réservation) d'un
 * acheteur : personnaliser la page, relier Mollie si un tarif est payant, partager le lien. Null quand elles n'ont plus
 * lieu d'être, ou pour qui ne peut pas modifier l'événement.
 */
export async function nextSteps(
  ctx: OrgContext,
  eventId: string,
  now = new Date(),
) {
  if (ctx.readOnly || !can(ctx.membership, "EVENTS_EDIT")) return null;
  const event = await db.event.findFirst({
    where: {
      id: eventId,
      organizationId: ctx.organization.id,
      deletedAt: null,
      status: "PUBLISHED",
      startsAt: { gt: now },
      // ni les billets offerts par l'organisateur, ni une liste importée (comme la page de création rapide)
      orders: {
        none: {
          status: { in: ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] },
          source: { in: ["ONLINE", "BOX_OFFICE"] },
        },
      },
    },
    select: {
      ...lookSelect,
      _count: {
        select: {
          ticketTypes: {
            where: {
              status: "ACTIVE",
              OR: [
                { priceMinor: { gt: 0 } },
                { priceTiers: { some: { priceMinor: { gt: 0 } } } },
              ],
            },
          },
        },
      },
    },
  });
  if (!event) return null;
  const brand = await db.organizationBrand.findUnique({
    where: { organizationId: ctx.organization.id },
  });
  return {
    customized: isCustomized(event, brand),
    /** Un tarif payant, et Mollie pas encore prêt : la vente attend (RG-ONB-03). */
    mollie:
      event._count.ticketTypes > 0 &&
      mollieState(ctx.mollie) !== "ready" &&
      can(ctx.membership, "PAYMENTS_MANAGE"),
  };
}
