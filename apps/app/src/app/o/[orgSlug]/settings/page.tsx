import { baseLocale } from "@evoly/i18n";
import { can, canOwnerOnly } from "@evoly/core";
import type { Locale } from "@evoly/i18n";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ButtonLink } from "@/components/ui/Button";
import { SettingsRow } from "@/components/ui/Controls";
import { db } from "@/lib/db";
import { LAUNCH_COUNTRIES } from "@/lib/countries";
import { canonicalOrgUrl } from "@/server/canonical";
import { requireOrgContext } from "@/server/context";
import { deletionBlockers, hasSales } from "@/server/organization";
import { DeleteOrganization, OrganizationSettingsForm } from "./SettingsClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("settings") };
}

/** Section 9.3 : page Paramètres, paiements, suppression de l'organisation. */
export default async function SettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { orgSlug } = await params;
  const tab = (await searchParams).tab === "advanced" ? "advanced" : "general";
  const ctx = await requireOrgContext(orgSlug);
  const ts = await getTranslations("orgSettings");
  const locale = (await getLocale()) as Locale;
  const [org, locked, currencies, url] = await Promise.all([
    db.organization.findUniqueOrThrow({ where: { id: ctx.organization.id } }),
    hasSales(ctx.organization.id),
    db.planCurrencyTerms.findMany({
      where: { planId: "free" },
      select: { currency: true },
    }),
    canonicalOrgUrl({
      id: ctx.organization.id,
      subdomain: ctx.organization.subdomain,
      slug: ctx.organization.slug,
      features: ctx.features,
    }),
  ]);
  const owner = canOwnerOnly(ctx.membership, "ORGANIZATION_DELETE");
  const blockers = owner ? await deletionBlockers(org.id) : [];
  // Avancé : supprimer l'organisation (le propriétaire seulement)
  // refonte A3 (maquette « Réglages de l'événement ») : des rangées, le titre et l'explication à gauche
  if (tab === "advanced")
    return owner ? (
      <div>
        <SettingsRow title={ts("deleteTitle")} description={ts("deleteIntro")}>
          <DeleteOrganization
            orgSlug={orgSlug}
            name={org.name}
            blockers={blockers}
          />
        </SettingsRow>
      </div>
    ) : (
      <p className="text-sm text-ink-muted">{ts("deleteOwnerOnly")}</p>
    );
  return (
    <div>
      <OrganizationSettingsForm
        orgSlug={orgSlug}
        readOnly={!can(ctx.membership, "ORG_SETTINGS_EDIT") || ctx.readOnly}
        namePending={org.namePending}
        currencyLocked={locked}
        currencies={[...new Set(currencies.map((c) => c.currency))]}
        countries={LAUNCH_COUNTRIES.map((c) => ({
          code: c.code,
          name: c.name[baseLocale(locale)],
        }))}
        values={{
          name: org.name,
          legalName: org.legalName ?? "",
          licenceNumbers: org.licenceNumbers ?? "",
          type: org.type,
          description: org.description ?? "",
          contactEmail: org.contactEmail ?? "",
          phone: org.phone ?? "",
          website: org.website ?? "",
          country: org.country,
          currency: org.currency,
          locale: org.locale,
          timezone: org.timezone,
          addressLine1: org.addressLine1 ?? "",
          addressLine2: org.addressLine2 ?? "",
          postalCode: org.postalCode ?? "",
          city: org.city ?? "",
          vatNumber: org.vatNumber ?? "",
          vatRegistered: org.vatRegistered,
        }}
        extra={
          // l'adresse de la billetterie, sans champ : elle se change dans Marque ; l'encaissement a son onglet
          // (Paiements), comme la maquette, où l'onglet Général ne montre que le formulaire
          <SettingsRow
            title={ts("pageAddress")}
            description={url.replace(/^https?:\/\//, "")}
            className="border-b-0"
          >
            <div>
              <ButtonLink href={`/o/${orgSlug}/brand`} variant="secondary">
                {ts("changeAddress")}
              </ButtonLink>
            </div>
          </SettingsRow>
        }
      />
    </div>
  );
}
