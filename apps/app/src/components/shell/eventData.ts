import { can, salesAwaitPayments } from "@evoly/core";
import { getTranslations } from "next-intl/server";
import { cache } from "react";
import { db } from "@/lib/db";
import { mollieState } from "@/lib/mollieState";
import { requireOrgContext } from "@/server/context";
import { nextSteps } from "@/server/nextSteps";
import { buildEventTabs } from "./eventTabItems";

/** Événement de l'en-tête et ses onglets (une seule lecture par requête, partagée par la bande et la seconde rangée). */
export const eventHeaderData = cache(
  async (orgSlug: string, eventId: string) => {
    const ctx = await requireOrgContext(orgSlug);
    const event = await db.event.findFirst({
      where: {
        id: eventId,
        organizationId: ctx.organization.id,
        deletedAt: null,
      },
      select: {
        title: true,
        slug: true,
        subdomain: true,
        status: true,
        startsAt: true,
        startTimePending: true,
        salesStartAt: true,
        publishAt: true,
        timezone: true,
        locationName: true,
        city: true,
        seatingMode: true,
        seatingMap: { select: { id: true } },
        _count: { select: { options: true, ambassadors: true } },
        ticketTypes: {
          select: {
            quantitySold: true,
            status: true,
            priceMinor: true,
            priceTiers: { select: { priceMinor: true } },
          },
        },
      },
    });
    if (!event) return null;
    const t = await getTranslations("nav");
    const base = `/o/${ctx.organization.slug}/events/${eventId}`;
    const { tabs, hidden } = buildEventTabs({
      t: (k) => t(k),
      base,
      used: {
        seating:
          event.seatingMode !== "GENERAL_ADMISSION" || !!event.seatingMap,
        options: event._count.options > 0,
        ambassadors: event._count.ambassadors > 0,
      },
      canPublish: can(ctx.membership, "EVENTS_PUBLISH"),
    });
    // « Participants 312 » (maquette UIUX/appli-charte) : les billets vendus, comme la vue d'ensemble
    const sold = event.ticketTypes.reduce((n, tt) => n + tt.quantitySold, 0);
    for (const tab of tabs)
      if (tab.key === "attendees" && sold) tab.count = sold;
    // RG-EVT-13 : tant que l'événement est un brouillon, « Aperçu » et « Publier » le suivent sur toutes ses pages
    const draft = event.status === "DRAFT";
    const canPublish = can(ctx.membership, "EVENTS_PUBLISH") && !ctx.readOnly;
    const awaiting = salesAwaitPayments(
      event.ticketTypes,
      mollieState(ctx.mollie) === "ready",
    );
    return { ctx, event, base, tabs, hidden, draft, awaiting, canPublish };
  },
);

/** Les prochaines étapes d'un événement publié (RG-EVT-15), partagées par sa vue d'ensemble et son en-tête. */
export const eventNextSteps = cache(async (orgSlug: string, eventId: string) =>
  nextSteps(await requireOrgContext(orgSlug), eventId),
);
