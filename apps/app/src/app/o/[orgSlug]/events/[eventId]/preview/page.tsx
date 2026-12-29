import { can } from "@evoly/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { publishFixHref } from "@/components/events/publishFix";
import { EventPublicView } from "@/components/public/EventPublicView";
import { requireOrgContext } from "@/server/context";
import { getPublicOrganization, loadPublicEvent } from "@/server/publicEvents";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("events");
  return { title: t("preview") };
}

/**
 * US-EVT-04 : la page de vente telle que les acheteurs la verront, y compris pour un brouillon. À qui peut les changer,
 * « Modifier » mène de la date, du lieu et des billets à leur réglage, là où « Avant de publier » mène aussi.
 */
export default async function PreviewPage({
  params,
}: {
  params: Promise<{ orgSlug: string; eventId: string }>;
}) {
  const { orgSlug, eventId } = await params;
  const ctx = await requireOrgContext(orgSlug);
  const data = await loadPublicEvent({ id: eventId }, { allowDraft: true });
  if (!data || data.event.organizationId !== ctx.organization.id) notFound();
  const org = await getPublicOrganization(
    ctx.organization.subdomain ?? ctx.organization.slug,
  );
  if (!org) notFound();
  const t = await getTranslations("public");
  // les mêmes conditions que ces réglages : ni en lecture seule, ni une fois l'événement passé ou annulé
  const open =
    !ctx.readOnly &&
    !["CANCELLED", "ENDED", "ARCHIVED"].includes(data.event.status);
  const mayEdit = open && can(ctx.membership, "EVENTS_EDIT");
  const mayPrice = open && can(ctx.membership, "TICKETS_MANAGE");
  const at = (what: Parameters<typeof publishFixHref>[2]) =>
    publishFixHref(orgSlug, eventId, what);
  return (
    <div className="-mx-4 sm:-mx-8 lg:-mx-10">
      <p
        className="mx-4 mb-4 rounded-[8px] bg-info-soft px-3 py-2.5 text-[13px] sm:mx-8 lg:mx-10"
        role="status"
      >
        {t("previewBanner")}
      </p>
      {/* public-scope : les règles de l'espace organisateur (globals.css) n'y touchent pas */}
      <div className="public-scope overflow-hidden rounded-none bg-surface lg:mx-10 lg:rounded-lg lg:ring-1 lg:ring-line">
        <EventPublicView
          org={org}
          data={data}
          preview
          edit={{
            date: mayEdit ? at("IN_THE_PAST") : undefined,
            venue: mayEdit ? at("PLACE_MISSING") : undefined,
            tickets: mayPrice ? at("NO_TICKET_TYPE") : undefined,
          }}
        />
      </div>
    </div>
  );
}
