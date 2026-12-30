import { can, utcToZonedLocal } from "@evoly/core";
import { requireOrgContext } from "@/server/context";
import { eventChangeState } from "@/server/eventChanges";
import { getEventWithTickets } from "@/server/events";
import { ChangeNote } from "./ChangeNote";
import { SettingsForm } from "./SettingsForm";
import { partnerVenueFor } from "@/server/events";

/** Réglages d'un événement, une partie : Général, Lieu ou Vente (un seul formulaire, enregistré automatiquement). */
export async function EventSettingsSection({
  orgSlug,
  eventId,
  section,
}: {
  orgSlug: string;
  eventId: string;
  section: "general" | "venue" | "sales";
}) {
  const ctx = await requireOrgContext(orgSlug);
  const e = await getEventWithTickets(ctx, eventId);
  const local = (d: Date | null) => (d ? utcToZonedLocal(d, e.timezone) : "");
  const readOnly =
    !can(ctx.membership, "EVENTS_EDIT") ||
    ctx.readOnly ||
    ["CANCELLED", "ENDED", "ARCHIVED"].includes(e.status);
  // RG-EVT-05 : une date ou un lieu changés, ses acheteurs l'apprennent. Un seul e-mail pour les deux : tant qu'il n'est pas
  // parti, il se dit dans les deux onglets ; ensuite, là où quelque chose a changé
  const state = section === "sales" ? null : await eventChangeState(eventId);
  const moved =
    section === "venue"
      ? state?.change?.place
      : state?.change?.start || state?.change?.end;
  const note =
    section !== "sales" && state && (state.kind !== "sent" || moved) ? (
      <ChangeNote
        state={state}
        timezone={e.timezone}
        organizerZone={ctx.organization.timezone}
        section={section}
      />
    ) : null;
  return (
    <SettingsForm
      orgSlug={orgSlug}
      venue={await partnerVenueFor(ctx.organization.id)}
      eventId={eventId}
      section={section}
      whenNote={section === "general" ? note : null}
      whereNote={section === "venue" ? note : null}
      typeLimits={e.ticketTypes.map((tt) => ({
        name: tt.name,
        maxPerBuyer: tt.maxPerBuyer ?? null,
      }))}
      readOnly={readOnly}
      values={{
        title: e.title,
        summary: e.summary ?? "",
        // RG-EVT-17 : en France, par l'organisation ou par le lieu, ou déjà rempli
        producerLicence:
          e.producerLicence ??
          ([ctx.organization.country, e.country].includes("FR")
            ? ""
            : undefined),
        startsAtLocal: local(e.startsAt),
        startTimePending: e.startTimePending,
        endsAtLocal: local(e.endsAt),
        timezone: e.timezone,
        locationType: e.locationType,
        locationName: e.locationName ?? "",
        addressLine1: e.addressLine1 ?? "",
        postalCode: e.postalCode ?? "",
        city: e.city ?? "",
        atVenue: !!e.venuePartnerId,
        country: e.country ?? ctx.organization.country,
        onlineUrl: e.onlineUrl ?? "",
        capacity: e.capacity != null ? String(e.capacity) : "",
        maxTicketsPerOrder: e.maxTicketsPerOrder,
        maxTicketsPerBuyer: e.maxTicketsPerBuyer,
        presaleMaxTicketsPerBuyer: e.presaleMaxTicketsPerBuyer,
        version: e.updatedAt.toISOString(),
        visibility: e.visibility as "PUBLIC",
        hasAccessCode: !!e.accessCodeHash,
        refundPolicy: e.refundPolicy,
        refundDeadlineLocal: local(e.refundDeadlineAt),
        refundFeeMode: e.refundFeeMode,
        salesStartLocal: local(e.salesStartAt),
        salesEndLocal: local(e.salesEndAt),
        resaleEnabled: e.resaleEnabled,
        resaleCutoffHours: e.resaleCutoffMinutes / 60,
        resaleWaitlistFirst: e.resaleWaitlistFirst,
        resaleWaitlistMinutes: e.resaleWaitlistMinutes,
        showResaleSection: e.showResaleSection,
      }}
    />
  );
}
