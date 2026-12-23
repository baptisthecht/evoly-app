import { can } from "@evoly/core";
import { utcToZonedLocal } from "@evoly/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireOrgContext } from "@/server/context";
import { NewEventForm } from "./NewEventForm";
import { partnerVenueFor } from "@/server/events";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("events");
  return { title: t("newEvent") };
}

export default async function NewEventPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await requireOrgContext(orgSlug);
  if (!can(ctx.membership, "EVENTS_CREATE") || ctx.readOnly) notFound();
  const t = await getTranslations("events");
  // proposition : dans trois semaines, à 20 h, dans le fuseau de l'organisation
  const inThreeWeeks = new Date(Date.now() + 21 * 86_400_000);
  const defaultStart = `${utcToZonedLocal(inThreeWeeks, ctx.organization.timezone).slice(0, 10)}T20:00`;
  const symbol =
    new Intl.NumberFormat("fr-BE", {
      style: "currency",
      currency: ctx.organization.currency,
    })
      .formatToParts(0)
      .find((p) => p.type === "currency")?.value ?? ctx.organization.currency;
  return (
    // refonte A3 : le titre est dans la bande d'en-tête (« Nouvel événement ») ; ici, l'explication puis les rangées
    <div className="grid gap-2">
      <p className="max-w-[720px] text-[0.875rem] leading-[1.5] text-ink-soft">
        {t("newEventIntro")}
      </p>
      <NewEventForm
        orgSlug={orgSlug}
        venue={await partnerVenueFor(ctx.organization.id)}
        timezone={ctx.organization.timezone}
        country={ctx.organization.country}
        defaultStart={defaultStart}
        currencySymbol={symbol}
      />
    </div>
  );
}
