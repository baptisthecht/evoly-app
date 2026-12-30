import { displayTitle } from "@evoly/core";
import { formatDateTime, formatMoney, type Locale } from "@evoly/i18n";
import type { Metadata } from "next";
import { orgOgImageUrl } from "@/server/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ProductGrid } from "@/components/public/shop/ProductGrid";
import { productGridItems, publicShopProducts } from "@/server/shopPublic";
import { PublicShell } from "@/components/public/PublicShell";
import { OrgMark } from "@/components/public/OrgMark";
import { Photo } from "@/components/public/Photo";
import { publicTheme } from "@/components/public/publicTheme";
import { ButtonLink } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { DisabledSite } from "@/components/public/DisabledSite";
import { PublicEventPage, eventMetadata } from "@/components/public/EventPage";
import {
  EventRouteView,
  eventRouteMetadata,
  loadEventForVisitor,
} from "@/components/public/Prepublished";
import { canonicalOrgUrl } from "@/server/canonical";
import {
  listPublicEvents,
  loadPublicEvent,
  featuredOf,
  publicEventCards,
  resolveSite,
} from "@/server/publicEvents";
import { siteGate } from "@/server/siteGuard";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ sub: string }>;
  searchParams: Promise<{ apercu?: string; prevente?: string }>;
};

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const { sub } = await params;
  const site = await resolveSite(sub);
  if (site?.kind === "EVENT") {
    const query = await searchParams;
    const data = await loadEventForVisitor(
      site.org,
      { id: site.eventId },
      query.apercu,
    );
    return data ? eventRouteMetadata(site.org, data, query) : {};
  }
  if (site?.kind !== "ORG") return {};
  const name = site.org.brand?.displayName ?? site.org.name;
  const tp = await getTranslations("public");
  const description = tp("seoOrgDescription", { org: name });
  const image = {
    url: orgOgImageUrl(site.org.id),
    width: 1200,
    height: 630,
    alt: name,
  };
  return {
    title: { absolute: tp("seoOrgTitle", { org: name }) },
    description,
    openGraph: {
      type: "website",
      siteName: name,
      title: name,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: name,
      description,
      images: [image],
    },
    alternates: { canonical: await canonicalOrgUrl(site.org) },
    robots: { index: true, follow: true },
    icons: site.org.brand?.faviconUrl
      ? { icon: site.org.brand.faviconUrl }
      : undefined,
  };
}

/** RG-PUB-07 : la page de l'organisation liste ses événements publics à venir, puis passés. */
export default async function OrganizationPublicPage({
  params,
  searchParams,
}: Props) {
  const { sub } = await params;
  const site = await siteGate(sub, "/");
  if (site.kind === "DISABLED")
    return <DisabledSite fallback={site.fallback} />;
  if (site.kind === "EVENT") {
    // hôte dédié à un événement (sous-domaine d'événement ou domaine personnalisé) : la page de l'événement
    const query = await searchParams;
    const data = await loadEventForVisitor(
      site.org,
      { id: site.eventId },
      query.apercu,
    );
    if (!data) notFound();
    return (
      <EventRouteView
        org={site.org}
        data={data}
        homeHref={await canonicalOrgUrl(site.org)}
        query={query}
      />
    );
  }
  const org = site.org;
  const { upcoming, past } = await listPublicEvents(org.id);
  const t = await getTranslations("public");
  const ts = await getTranslations("shopPublic");
  const shop = await publicShopProducts(org.id);
  const locale = (await getLocale()) as Locale;
  const cards = await publicEventCards(upcoming);
  const name = org.brand?.displayName ?? org.name;
  const book = org.brand?.buttonLabel ?? t("orgBook");
  const { featured, rest } = featuredOf(
    org.featuredMode,
    org.featuredEventId,
    upcoming,
  );
  // le thème de la marque ; la photo de l'événement mis en avant fait le haut de sa carte (bannière, affiche, plein écran)
  const theme = publicTheme(
    org.brand,
    featured ? { coverImageUrl: featured.coverImageUrl } : null,
  );
  type Ev = (typeof upcoming)[number];
  const capital = (s: string) =>
    s.charAt(0).toLocaleUpperCase(locale) + s.slice(1);
  const lower = (s: string) =>
    s.charAt(0).toLocaleLowerCase(locale) + s.slice(1);
  const place = (e: Ev) =>
    e.locationType === "ONLINE"
      ? t("online")
      : (e.city ?? e.locationName ?? "");
  const time = (e: Ev) =>
    new Intl.DateTimeFormat(locale, {
      timeZone: e.timezone,
      hour: "numeric",
      minute: "2-digit",
    }).format(e.startsAt);
  const stamp = (e: Ev) =>
    new Intl.DateTimeFormat(locale, {
      timeZone: e.timezone,
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(e.startsAt);
  /** « Mardi 5 janvier, 20:00 » (« 1er » en français) ; l'année pour une date à plus de dix mois. */
  const longWhen = (e: Ev) => {
    const far = e.startsAt.getTime() - Date.now() > 300 * 86_400_000;
    const day = new Intl.DateTimeFormat(locale, {
      timeZone: e.timezone,
      weekday: "long",
      day: "numeric",
      month: "long",
      ...(far ? { year: "numeric" as const } : {}),
    })
      .formatToParts(e.startsAt)
      .map((p) =>
        p.type === "day" && locale === "fr" && p.value === "1"
          ? "1er"
          : p.value,
      )
      .join("");
    return capital(`${day}, ${time(e)}`);
  };
  const dayOf = (d: Date, tz: string) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  /** Sous le titre de la carte mise en avant : ce soir, demain, dans quelques jours, sinon la date. */
  const when = (e: Ev) => {
    const days = Math.round(
      (Date.parse(dayOf(e.startsAt, e.timezone)) -
        Date.parse(dayOf(new Date(), e.timezone))) /
        86_400_000,
    );
    const hour = Number(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: e.timezone,
        hour: "2-digit",
        hourCycle: "h23",
      }).format(e.startsAt),
    );
    if (days <= 0)
      return hour >= 17
        ? t("orgTonight", { time: time(e) })
        : t("orgToday", { time: time(e) });
    if (days === 1) return t("orgTomorrow", { time: time(e) });
    if (days <= 30) return t("orgInDays", { count: days });
    return formatDateTime(e.startsAt, e.timezone, locale, "short");
  };
  const price = (id: string) => {
    const c = cards.get(id);
    if (!c || c.fromPriceMinor == null) return null;
    return c.fromPriceMinor === 0
      ? t("orgFree")
      : t("orgFrom", {
          price: formatMoney(c.fromPriceMinor, c.currency, locale),
        });
  };
  const left = (id: string) => {
    const c = cards.get(id);
    if (!c) return null;
    if (c.soldOut) return { label: t("orgSoldOut"), full: true };
    if (c.remaining != null && c.remaining <= 20)
      return { label: t("orgFewLeft", { count: c.remaining }), full: false };
    return null;
  };
  // la vignette d'un événement : sa photo, sinon la teinte de la page et son titre (maquette, « .card-ev .mini »)
  const mini = (e: { title: string; coverImageUrl: string | null }) => {
    const tint = (
      <span className="pub-cover flex size-full items-end p-2.5">
        <span
          lang={locale}
          className="line-clamp-4 text-sm leading-[1.05] font-medium break-words hyphens-auto [font-family:var(--type-headline)]"
        >
          {displayTitle(e.title)}
        </span>
      </span>
    );
    return e.coverImageUrl ? (
      <Photo
        src={e.coverImageUrl}
        sizes="12rem"
        loading="lazy"
        className="size-full object-cover"
        fallback={tint}
      />
    ) : (
      tint
    );
  };
  const eventRow = (e: Ev, info: string) => (
    <li
      key={e.id}
      className="relative grid grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-4"
    >
      <span
        aria-hidden="true"
        className="block aspect-square overflow-hidden rounded-[var(--r-md)] [corner-shape:var(--corner)]"
      >
        {mini(e)}
      </span>
      <div className="min-w-0">
        <p className="text-sm leading-[1.5] text-ink-muted">{stamp(e)}</p>
        <h3 className="font-medium break-words">
          <Link
            href={`/${e.slug}`}
            className="after:absolute after:inset-0 after:content-['']"
          >
            {displayTitle(e.title)}
          </Link>
        </h3>
        {info ? (
          <p className="text-sm leading-[1.5] text-ink-muted">{info}</p>
        ) : null}
      </div>
    </li>
  );

  // la carte mise en avant : la teinte et le titre (en-tête de couleur), sinon la photo, le titre par-dessus en plein écran
  const featuredImage =
    featured && theme.layout !== "color" ? featured.coverImageUrl : null;
  const featuredLeft = featured ? left(featured.id) : null;

  return (
    <PublicShell org={org} homeHref="/" theme={theme} column="org">
      <div className="mx-auto flex w-full max-w-[46rem] flex-col gap-8 px-5 pt-8 pb-6 lg:gap-12 lg:px-0 lg:pt-12 lg:pb-16">
        <header className="flex flex-col items-start gap-3">
          <OrgMark name={name} logoUrl={org.brand?.logoUrl} size="lg" />
          <h1 className="pub-screen max-w-full break-words">{name}</h1>
          {org.description ? (
            <p className="max-w-[36rem] whitespace-pre-line text-ink-muted">
              {org.description}
            </p>
          ) : null}
          <p className="text-sm leading-[1.5] text-ink-muted">
            {t("orgUpcomingCount", { count: upcoming.length })}
          </p>
        </header>

        {featured ? (
          <section aria-labelledby="featured" className="flex flex-col gap-4">
            <Link
              href={`/${featured.slug}`}
              tabIndex={-1}
              aria-hidden="true"
              // la teinte reste sous la photo, qui peut ne pas se charger
              className="pub-cover relative flex min-h-60 flex-col overflow-hidden rounded-[var(--r-image,var(--r-lg))] [corner-shape:var(--corner)] lg:min-h-80"
            >
              {featuredImage ? (
                <Photo
                  src={featuredImage}
                  sizes="(min-width: 46rem) 46rem, max(100vw, 27rem)"
                  fetchPriority="high"
                  className="absolute inset-0 size-full object-cover"
                />
              ) : null}
              {!featuredImage || theme.layout === "full" ? (
                <span
                  className={cn(
                    "relative mt-auto block px-5 pb-6 lg:px-8 lg:pb-8",
                    featuredImage ? "pub-veil pt-12 text-white" : "pt-10",
                  )}
                >
                  <span
                    lang={locale}
                    className="pub-display pub-feature-title block break-words hyphens-auto"
                  >
                    {displayTitle(featured.title)}
                  </span>
                  <span className="mt-3 block text-sm leading-[1.5]">
                    {when(featured)}
                  </span>
                </span>
              ) : null}
            </Link>
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
              <div className="min-w-0 flex-[1_1_12rem]">
                <h2 id="featured" className="font-bold break-words">
                  <Link href={`/${featured.slug}`}>
                    {displayTitle(featured.title)}
                  </Link>
                </h2>
                <p className="text-sm leading-[1.5] text-ink-muted">
                  {[longWhen(featured), place(featured)]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                {price(featured.id) || featuredLeft ? (
                  <p className="text-sm leading-[1.5] text-ink-muted">
                    {capital(
                      [price(featured.id), featuredLeft?.label]
                        .filter((s): s is string => Boolean(s))
                        .map((s, i) => (i ? lower(s) : s))
                        .join(", "),
                    )}
                  </p>
                ) : null}
              </div>
              <ButtonLink href={`/${featured.slug}`} className="flex-none">
                {featuredLeft?.full || cards.get(featured.id)?.awaitingPayments
                  ? t("orgSee")
                  : book}
              </ButtonLink>
            </div>
          </section>
        ) : upcoming.length === 0 ? (
          <p className="text-ink-muted">{t("noUpcoming")}</p>
        ) : null}

        {rest.length ? (
          <section aria-labelledby="upcoming" className="flex flex-col gap-4">
            <h2 id="upcoming" className="pub-h">
              {t("orgOnStage")}
            </h2>
            <ul className="grid gap-5 lg:grid-cols-2 lg:gap-x-8">
              {rest.map((e) =>
                eventRow(
                  e,
                  [
                    time(e),
                    price(e.id),
                    left(e.id)?.full ? t("orgSoldOut") : null,
                  ]
                    .filter((s): s is string => Boolean(s))
                    .map((s, i) => (i ? lower(s) : s))
                    .join(", "),
                ),
              )}
            </ul>
          </section>
        ) : null}

        {shop?.length ? (
          // boutique (section 9.35) : quelques produits, mis en avant d'abord, et le lien vers toute la boutique
          <section aria-labelledby="shop" className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="shop" className="pub-h">
                {ts("title")}
              </h2>
              <Link
                href="/boutique"
                className="text-sm font-medium underline underline-offset-[0.28em]"
              >
                {ts("seeAll")}
              </Link>
            </div>
            <ProductGrid
              products={productGridItems(shop.slice(0, 4), locale, (price) =>
                ts("from", { price }),
              )}
              soldOutLabel={ts("soldOut")}
            />
          </section>
        ) : null}

        {past.length ? (
          <section aria-labelledby="past" className="flex flex-col gap-4">
            <h2 id="past" className="pub-h">
              {t("orgPastTitle")}
            </h2>
            <ul className="grid gap-5 lg:grid-cols-2 lg:gap-x-8">
              {past.slice(0, 6).map((e) => eventRow(e, place(e)))}
            </ul>
          </section>
        ) : null}
      </div>
    </PublicShell>
  );
}
