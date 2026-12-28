import { displayTitle, joinLicences, venueShort } from "@evoly/core";
import { formatDate, formatMoney, formatTime, type Locale } from "@evoly/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { PublicShell } from "@/components/public/PublicShell";
import { ResaleBuy } from "@/components/public/ResaleBuy";
import { buttonClass } from "@/components/ui/Button";
import { getPublicOrganization } from "@/server/publicEvents";
import { withEventTheme } from "@/server/brand";
import { getListingByCode } from "@/server/resale";
import { siteGate } from "@/server/siteGuard";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("resale");
  return { title: t("pageTitle"), robots: { index: false, follow: false } };
}

/** Page d'une annonce de revente (US-RSL-03) : evoly.me/r/[code] y redirige. */
export default async function ResaleListingPage({
  params,
}: {
  params: Promise<{ sub: string; code: string }>;
}) {
  const { sub, code } = await params;
  if ((await siteGate(sub, `/revente/${code}`)).kind === "DISABLED") notFound();
  const site = await getPublicOrganization(sub);
  const listing = await getListingByCode(code);
  if (!site || !listing || listing.event.organizationId !== site.id) notFound();
  const org = withEventTheme(site, listing.event); // revente d'un billet de l'événement : son style propre (Pro)
  const t = await getTranslations("resale");
  const locale = (await getLocale()) as Locale;
  const now = new Date();
  const e = listing.event;
  const stale =
    listing.status === "RESERVED" &&
    (!listing.reservedUntil || listing.reservedUntil <= now);
  const available =
    (listing.status === "ACTIVE" || stale) &&
    listing.expiresAt > now &&
    listing.ticket.status === "VALID" &&
    e.resaleEnabled;
  const price =
    listing.priceMinor === 0
      ? t("freeTransferShort")
      : formatMoney(listing.priceMinor, listing.currency, locale, {
          trimZeroCents: true,
        });
  return (
    <PublicShell
      org={org}
      homeHref="/"
      licence={joinLicences(org.licenceNumbers, e.producerLicence)}
    >
      <div className="mx-auto grid max-w-xl gap-6 px-5 pt-4 pb-16 sm:px-8">
        <p className="text-sm font-medium text-ink-muted">{t("pageTitle")}</p>
        <section className="grid gap-1 rounded-[calc(var(--r-xl)*4/3)] bg-surface-sunken p-6 [corner-shape:var(--corner)]">
          <h1 className="pub-screen mb-1 break-words hyphens-auto">
            {displayTitle(e.title)}
          </h1>
          <p>
            {formatDate(e.startsAt, e.timezone, locale)} ·{" "}
            {formatTime(e.startsAt, e.timezone, locale)}
          </p>
          {e.locationName || e.city ? (
            <p className="text-ink-muted">{venueShort(e)}</p>
          ) : null}
        </section>
        <section className="grid gap-4">
          <div className="flex items-baseline justify-between gap-3 border-b border-line pb-4">
            <p className="min-w-0 font-medium break-words">
              {listing.ticket.ticketType.name}
            </p>
            <p className="text-xl font-semibold tabular-nums">{price}</p>
          </div>
          <p className="text-sm text-ink-muted">{t("pageExplain")}</p>
          {available ? (
            <ResaleBuy
              linkCode={listing.linkCode}
              label={t("buy", { price })}
              organizationName={org.brand?.displayName ?? org.name}
              requirePhone={e.requireBuyerPhone}
            />
          ) : (
            <p className="rounded-[var(--r-lg)] bg-surface-sunken p-4 text-[0.9375rem] [corner-shape:var(--corner)]">
              {t(
                listing.status === "RESERVED"
                  ? "unavailable_RESERVED"
                  : "unavailable_GONE",
              )}
            </p>
          )}
        </section>
        <Link
          href={`/${e.slug}`}
          className={buttonClass("secondary", "lg", "justify-self-start")}
        >
          {t("backToEvent")}
        </Link>
      </div>
    </PublicShell>
  );
}
