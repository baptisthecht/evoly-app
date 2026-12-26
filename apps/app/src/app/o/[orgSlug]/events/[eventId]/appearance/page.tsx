import { can, hasFeature, normalizeSections } from "@evoly/core";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ProLocked } from "@/components/ProLocked";
import { db } from "@/lib/db";
import { brandFonts } from "@/server/brand";
import { canonicalOrgUrl } from "@/server/canonical";
import { requireOrgContext } from "@/server/context";
import { getEventWithTickets } from "@/server/events";
import {
  AppearanceEditor,
  type AppearanceValues,
} from "../../../brand/AppearanceEditor";
import { previewEvent } from "../../../brand/previewData";
import { saveEventAppearanceAction } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("eventPage") };
}

/** Apparence d'un événement (RG-BRD-04) : chaque groupe suit la marque, ou le change pour cet événement. */
export default async function EventAppearancePage({
  params,
}: {
  params: Promise<{ orgSlug: string; eventId: string }>;
}) {
  const { orgSlug, eventId } = await params;
  const ctx = await requireOrgContext(orgSlug);
  const e = await getEventWithTickets(ctx, eventId);
  const readOnly =
    !can(ctx.membership, "EVENTS_EDIT") ||
    ctx.readOnly ||
    ["CANCELLED", "ENDED", "ARCHIVED"].includes(e.status);
  const tn = await getTranslations("nav");
  if (!hasFeature(ctx.features, "BRANDING"))
    return (
      <ProLocked
        orgSlug={orgSlug}
        feature="BRANDING"
        canUpgrade={can(ctx.membership, "BILLING_MANAGE")}
      />
    );
  const [ev, brand, fonts, orgUrl] = await Promise.all([
    db.event.findUniqueOrThrow({
      where: { id: eventId },
      select: {
        slug: true,
        layout: true,
        colorStyle: true,
        primaryColor: true,
        accentColor: true,
        backgroundColor: true,
        radius: true,
        headingFont: true,
        bodyFont: true,
        pageSections: true,
        buttonLabel: true,
        pageBackground: true,
        coverImageUrl: true,
        posterImageUrl: true,
        galleryImageUrls: true,
      },
    }),
    db.organizationBrand.findUnique({
      where: { organizationId: ctx.organization.id },
    }),
    brandFonts(ctx.organization.id),
    canonicalOrgUrl({
      id: ctx.organization.id,
      subdomain: ctx.organization.subdomain,
      slug: ctx.organization.slug,
      features: ctx.features,
    }),
  ]);
  const brandValues: AppearanceValues = {
    layout: brand?.layout ?? "",
    colorStyle: brand?.colorStyle ?? "",
    primaryColor: brand?.primaryColor ?? "",
    accentColor: brand?.accentColor ?? "",
    backgroundColor: brand?.backgroundColor ?? "",
    radius: brand?.radius ?? "",
    headingFont: brand?.headingFont ?? "",
    bodyFont: brand?.bodyFont ?? "",
    pageSections: normalizeSections(brand?.pageSections),
    buttonLabel: brand?.buttonLabel ?? "",
  };
  const sections = normalizeSections(ev.pageSections);
  const own = {
    layout: !!ev.layout,
    fonts: !!(ev.headingFont || ev.bodyFont),
    colors: !!(
      ev.colorStyle ||
      ev.primaryColor ||
      ev.accentColor ||
      ev.backgroundColor
    ),
    shapes: !!ev.radius,
    sections: !!sections,
    button: !!ev.buttonLabel,
  };
  // un groupe changé montre ce que la page affiche : pour les couleurs d'avant les styles (champ par champ), celles de
  // la marque là où l'événement n'en a pas
  const initial: AppearanceValues = {
    layout: ev.layout ?? "",
    colorStyle: ev.colorStyle ?? (own.colors ? brandValues.colorStyle : ""),
    primaryColor:
      ev.primaryColor ??
      (own.colors && !ev.colorStyle ? brandValues.primaryColor : ""),
    accentColor:
      ev.accentColor ??
      (own.colors && !ev.colorStyle ? brandValues.accentColor : ""),
    backgroundColor:
      ev.backgroundColor ??
      (own.colors && !ev.colorStyle ? brandValues.backgroundColor : ""),
    radius: ev.radius ?? "",
    headingFont: ev.headingFont ?? (own.fonts ? brandValues.headingFont : ""),
    bodyFont: ev.bodyFont ?? (own.fonts ? brandValues.bodyFont : ""),
    pageSections: sections,
    buttonLabel: ev.buttonLabel ?? "",
  };
  return (
    <div>
      {readOnly ? (
        <p className="mb-6 text-sm text-ink-muted">{tn("readOnlyPage")}</p>
      ) : null}
      <AppearanceEditor
        mode="event"
        orgSlug={orgSlug}
        eventId={eventId}
        action={saveEventAppearanceAction.bind(null, orgSlug, eventId)}
        readOnly={readOnly}
        initial={initial}
        brand={brandValues}
        own={own}
        images={{
          coverImageUrl: ev.coverImageUrl,
          posterImageUrl: ev.posterImageUrl,
          galleryImageUrls: ev.galleryImageUrls,
          pageBackground: ev.pageBackground,
        }}
        fonts={fonts.map((f) => ({ id: f.id, name: f.name }))}
        preview={await previewEvent(
          ctx.organization.id,
          brand?.displayName || ctx.organization.name,
          eventId,
        )}
        // un brouillon n'a pas encore de page en ligne : rien à ouvrir, « Aperçu » la montre (RG-EVT-13)
        publicUrl={
          e.status === "DRAFT"
            ? null
            : `${orgUrl.replace(/\/$/, "")}/${ev.slug}`
        }
      />
    </div>
  );
}
