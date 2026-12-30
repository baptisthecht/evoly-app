import "./public.css";
import {
  refundRuleOf,
  type PageSection,
  venueFull,
  venueLines,
  venueShort,
  displayTitle,
} from "@evoly/core";
import {
  formatDate,
  formatEventWhen,
  formatMoney,
  formatTime,
  type Locale,
} from "@evoly/i18n";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import {
  hasPaidOrders,
  type PublicEventData,
  type PublicOrganization,
} from "@/server/publicEvents";
import type { PublicSeatMap } from "@/server/seating";
import { publicListings } from "@/server/resale";
import { eventPublicUrl } from "@/server/urls";
import { publicOptions } from "@/server/options";
import { serviceFeeOfPlan } from "@/server/plans";
import { waitlistOfferView } from "@/server/waitlist";
import { Picto } from "../ui/Picto";
import { cn } from "../ui/cn";
import { Photo } from "./Photo";
import { TicketPicker } from "./TicketPicker";
import { ReadMore } from "./ReadMore";
import { RefundRuleText } from "./RefundRuleText";
import { brandSocials, SOCIAL_NAMES } from "./socials";
import { SalesCountdown } from "./Prepublished";
import { headTint, publicTheme, type PublicTheme } from "./publicTheme";
import { withEventTheme } from "@/server/brand";
import { logoPixels } from "@/server/wallet/images";
import { logoPlacement } from "@/server/wallet/identity";

/** Questions fréquentes d'un événement (10 au plus), telles que l'organisateur les a écrites. */
function faqOf(value: unknown): Array<{ question: string; answer: string }> {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (f): f is { question: string; answer: string } =>
        !!f &&
        typeof f === "object" &&
        typeof (f as { question?: unknown }).question === "string" &&
        typeof (f as { answer?: unknown }).answer === "string",
    )
    .slice(0, 10);
}

/**
 * US-EVT-04 : dans l'aperçu de l'espace organisateur, l'adresse du réglage de ce qu'on a sous les yeux ; absente si le
 * membre n'a pas le droit de le changer.
 */
export interface PreviewEdit {
  date?: string;
  venue?: string;
  tickets?: string;
}

/** « Modifier », au style d'« Itinéraire » ; au lecteur d'écran, « Modifier (Date) ». */
function EditLink({
  href,
  label,
  what,
  className,
}: {
  href: string;
  label: string;
  what: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-6 flex-none items-center text-sm font-medium underline underline-offset-[0.28em]",
        className,
      )}
    >
      {label}
      <span className="sr-only"> ({what})</span>
    </Link>
  );
}

/**
 * Page de vente allégée (section 9.10 ; maquette de l'application, « La page de vente, allégée ») : le premier écran
 * garde l'en-tête, le titre, l'organisateur, la date, le lieu et les billets ; plus bas, les sections choisies dans
 * l'Apparence (RG-BRD-06), dans leur ordre. Sur ordinateur, les billets dans la colonne de droite ; en étroit, une seule
 * colonne, les billets juste après la date et le lieu. Le haut de page suit la disposition réglée (RG-BRD-04).
 */
export async function EventPublicView({
  org,
  data,
  theme: given,
  preview = false,
  edit,
  seatMap = null,
  waitlistToken,
}: {
  org: PublicOrganization;
  data: PublicEventData;
  /** Thème de la page (PublicShell) ; l'aperçu de l'espace organisateur n'en prend que la disposition et les sections. */
  theme?: PublicTheme;
  preview?: boolean;
  /**
   * L'aperçu de l'espace organisateur seulement (RG-EVT-03) : ni la page en ligne, ni le lien d'aperçu donné à d'autres ne
   * le reçoivent.
   */
  edit?: PreviewEdit;
  seatMap?: PublicSeatMap | null;
  waitlistToken?: string;
}) {
  // texte du bouton d'achat choisi par l'organisateur (Apparence), sinon « Continuer »
  const buyLabel = org.brand?.buttonLabel?.trim() || null;
  const { event, ticketTypes, salesOpen } = data;
  // sans enveloppe (aperçu dans l'espace organisateur) : le thème posé sur la page de vente seule, pas sur l'espace
  const theme =
    given ??
    publicTheme(withEventTheme(org, event).brand, event, ".pub-preview");
  const layout = theme.layout;
  const logoUrl = org.brand?.logoUrl ?? null;
  const now = new Date();
  // lus ensemble, jamais l'un après l'autre : l'attente de la page est celle de la lecture la plus longue
  const [
    t,
    common,
    locale,
    resale,
    logoPx,
    refunded,
    options,
    serviceFee,
    waitlistOffer,
  ] = await Promise.all([
    getTranslations("public"),
    getTranslations("common"),
    getLocale() as Promise<Locale>,
    !preview && event.resaleEnabled && event.showResaleSection
      ? publicListings(event.id)
      : [],
    logoUrl && layout !== "banner" && layout !== "poster"
      ? logoPixels(logoUrl)
      : null,
    event.status === "CANCELLED" && hasPaidOrders(event.id),
    publicOptions(event.id, org.features, now),
    serviceFeeOfPlan(org.plan, event.currency),
    waitlistToken ? waitlistOfferView(waitlistToken, event.id) : null,
  ]);
  const editLabel = edit ? common("edit") : "";
  const orgName = org.brand?.displayName ?? org.name;
  // la date et l'heure du début ; la fin, si l'organisateur l'a donnée : l'heure seule dans les 24 heures (une soirée
  // qui finit à 1 h), sinon le jour et l'heure ; dans l'aperçu d'un brouillon, une heure pas encore choisie ne s'écrit pas
  const end = event.endsAt;
  const when =
    formatEventWhen(
      event.startsAt,
      event.timezone,
      locale,
      event.startTimePending,
    ) +
    (!end || end <= event.startsAt
      ? ""
      : end.getTime() - event.startsAt.getTime() < 86_400_000
        ? ` - ${formatTime(end, event.timezone, locale)}`
        : ` → ${formatDate(end, event.timezone, locale)}, ${formatTime(end, event.timezone, locale)}`);
  const online = event.locationType === "ONLINE";
  // le nom du lieu, puis ce que l'adresse y ajoute : une rue donnée comme nom n'est jamais écrite deux fois
  const venue = venueLines(event, "\u00a0");
  const address = venue.address;
  const placeName = online ? t("online") : venue.name;
  const placeLine = online ? t("online") : (venueShort(event) ?? venue.name);
  const mapsUrl =
    !online && venue.name
      ? `https://www.openstreetmap.org/search?query=${encodeURIComponent(venueFull(event) ?? "")}`
      : null;
  const state: "OPEN" | "NOT_STARTED" | "PAUSED" | "CLOSED" | "PREVIEW" =
    preview
      ? "PREVIEW"
      : event.status === "SALES_PAUSED"
        ? "PAUSED"
        : salesOpen
          ? "OPEN"
          : data.salesOpensAt && data.salesOpensAt > now
            ? "NOT_STARTED"
            : "CLOSED";
  const resaleCard = resale.length ? (
    <section aria-labelledby="resale-title" className="grid gap-3">
      <h2 id="resale-title" className="pub-h">
        {t("resaleTitle")}
      </h2>
      <p className="text-sm text-ink-muted">{t("resaleIntro")}</p>
      <ul className="border-t border-line">
        {resale.map((g) => (
          <li key={g.ticketTypeId} className="border-b border-line">
            <Link
              href={`/revente/${g.listings[0]!.linkCode}`}
              className="flex min-h-16 items-center justify-between gap-3 py-3"
            >
              <span className="min-w-0">
                <span className="block font-medium">{g.ticketTypeName}</span>
                <span className="block text-sm text-ink-muted">
                  {t("resaleCount", { count: g.count })}
                </span>
              </span>
              <span className="font-medium tabular-nums">
                {g.fromMinor === 0
                  ? t("free")
                  : t("resaleFrom", {
                      price: formatMoney(g.fromMinor, event.currency, locale),
                    })}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  ) : null;
  const tickets = ticketTypes.map((tt) => ({
    ...tt,
    // l'aperçu montre aussi les tarifs « bientôt en vente » (RG-ONB-03)
    onSale: preview ? tt.remaining > 0 && !tt.awaitingPayments : tt.onSale,
    next: tt.next
      ? {
          priceMinor: tt.next.priceMinor,
          startsAt: tt.next.startsAt.toISOString(),
        }
      : null,
  }));
  const title = displayTitle(event.title);
  const photo = event.coverImageUrl;
  const poster = event.posterImageUrl;
  // la même taille pour ses deux places (téléphone, ordinateur) : une seule image demandée
  const posterSizes = "(min-width: 64rem) 20rem, 100vw";
  const gallery = event.galleryImageUrls ?? [];
  const faq = faqOf(event.faq);
  const socials = brandSocials(org.brand?.socialLinks);
  // la photo du haut de page, posée sur la teinte, qui reste si elle ne se charge pas. `lazy` : demandée une fois la page mise en
  // forme, jamais en même temps que les styles, que le texte attend
  const headPhoto = (url: string, sizes: string) => (
    <Photo
      src={url}
      sizes={sizes}
      loading="lazy"
      className="absolute inset-0 size-full object-cover"
    />
  );

  // le nom de l'organisation sous le titre ; au téléphone, son logo devant (la barre du haut, qui le porte sur
  // ordinateur, y est masquée) : un organisateur qui a un logo le voit sur sa page. Sur l'en-tête (couleur ou photo),
  // le logo se pose comme sur le billet : sur une pastille blanche, sauf un logo blanc, à même la couleur ; un logo
  // opaque est sa propre pastille ; rien de lisible : le nom seul ; un logo que le serveur ne lit pas (SVG) : la
  // pastille
  const onHead =
    logoUrl && layout !== "banner" && layout !== "poster"
      ? logoPx
        ? logoPlacement(
            logoPx,
            headTint(withEventTheme(org, event).brand ?? {}).from,
          )
        : { chip: true, opaque: false }
      : null;
  const logo = (head: boolean) =>
    !logoUrl || (head && !onHead) ? null : (
      <Photo
        src={logoUrl}
        className={cn(
          "w-auto flex-none object-contain lg:hidden",
          head && onHead?.chip
            ? cn(
                "h-7 max-w-32 rounded-[var(--r-sm)] bg-blanc",
                !onHead.opaque && "px-1.5 py-1",
              )
            : "h-6 max-w-28",
        )}
      />
    );
  const orgLine = (className: string, head = false) => (
    <p className={cn("flex items-center gap-2", className)}>
      {logo(head)}
      <span className="min-w-0">{orgName}</span>
    </p>
  );
  // le titre n'est écrit qu'une fois : dans l'en-tête (couleur, plein écran) ou sous l'image (bannière, affiche)
  const titleBelow = layout === "banner" || layout === "poster";
  const titleBlock = (
    <div className="grid gap-1">
      <h1 className="pub-hs min-w-0 break-words hyphens-auto [hyphenate-limit-chars:8_4_4]">
        {title}
      </h1>
      {orgLine("text-sm text-ink-muted")}
    </div>
  );

  // les sections sous les billets, dans l'ordre réglé (RG-BRD-06) ; le lieu est déjà en haut sur ordinateur
  const section = (s: PageSection): ReactNode => {
    if (!s.visible) return null;
    switch (s.key) {
      case "about":
        return event.summary ? (
          <section
            key="about"
            aria-labelledby="about-title"
            className="grid gap-3"
          >
            <h2 id="about-title" className="pub-h">
              {t("about")}
            </h2>
            <ReadMore text={event.summary} more={t("readMore")} />
          </section>
        ) : null;
      case "photos":
        return gallery.length ? (
          <section
            key="photos"
            aria-labelledby="photos-title"
            className="grid gap-3"
          >
            <h2 id="photos-title" className="pub-h">
              {t("photos")}
            </h2>
            <ul className="grid grid-cols-2 gap-2 lg:grid-cols-[repeat(4,minmax(0,8rem))]">
              {gallery.map((url, i) => (
                <li
                  key={url + i}
                  className={cn(
                    "aspect-square overflow-hidden rounded-[var(--r-image,var(--r-lg))] bg-surface-2 [corner-shape:var(--corner)]",
                    i === 0 &&
                      "max-lg:col-span-2 max-lg:aspect-[16/10] lg:aspect-square",
                  )}
                >
                  <Photo
                    src={url}
                    sizes={`(min-width: 64rem) 15rem, ${i ? 90 : 100}vw`}
                    loading="lazy"
                    className="size-full object-cover"
                  />
                </li>
              ))}
            </ul>
          </section>
        ) : null;
      case "venue":
        return placeLine ? (
          <section
            key="venue"
            id="lieu"
            aria-labelledby="venue-title"
            className="grid scroll-mt-6 gap-3 lg:hidden"
          >
            <h2 id="venue-title" className="pub-h">
              {t("venue")}
            </h2>
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
              <p className="min-w-0">
                <span className="block font-medium">{placeName}</span>
                {online ? (
                  <span className="block text-sm text-ink-muted">
                    {t("onlineHint")}
                  </span>
                ) : address ? (
                  <span className="block text-sm text-ink-muted">
                    {address}
                  </span>
                ) : null}
              </p>
              {mapsUrl ? (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-6 items-center text-sm font-medium underline underline-offset-[0.28em]"
                >
                  {t("directions")}
                </a>
              ) : null}
            </div>
          </section>
        ) : null;
      case "faq":
        return faq.length ? (
          <section key="faq" aria-labelledby="faq-title" className="grid gap-3">
            <h2 id="faq-title" className="pub-h">
              {t("faq")}
            </h2>
            <div className="border-t border-line">
              {faq.map((f, i) => (
                <details key={i} className="border-b border-line py-3">
                  <summary className="cursor-pointer font-medium">
                    {f.question}
                  </summary>
                  <p className="mt-2 whitespace-pre-line text-ink-muted">
                    {f.answer}
                  </p>
                </details>
              ))}
            </div>
          </section>
        ) : null;
      case "organizer":
        return (
          <section
            key="organizer"
            aria-labelledby="organizer-title"
            className="grid gap-3"
          >
            <h2 id="organizer-title" className="pub-h">
              {t("organizerTitle")}
            </h2>
            <p className="font-medium">{orgName}</p>
            {socials.length ? (
              <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                {socials.map(([k, href]) => (
                  <li key={k}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-6 items-center font-medium underline underline-offset-[0.28em]"
                    >
                      {k === "website" ? t("website") : SOCIAL_NAMES[k]}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        );
    }
  };
  const sections = theme.sections.map(section).filter(Boolean);
  // RG-REF-11 : la règle de remboursement, avant l'achat (billets payants seulement)
  const refund = ticketTypes.some((tt) => tt.priceMinor > 0) ? (
    <section aria-labelledby="refund-title" className="grid gap-3">
      <h2 id="refund-title" className="pub-h">
        {t("refundTitle")}
      </h2>
      <RefundRuleText bare rule={refundRuleOf(event, event.refundFeeMode)} />
    </section>
  ) : null;

  // RG-REF-12 : annulé sans une commande payée, l'événement ne parle pas de remboursement
  const notices = (
    <>
      {event.status === "CANCELLED" ? (
        <p className="rounded-[var(--r-md)] bg-[var(--evoly-danger-soft)] px-4 py-3 font-medium text-[var(--evoly-danger)]">
          {t(refunded ? "cancelled" : "cancelledFree")}
        </p>
      ) : null}
      {event.status === "ENDED" ? (
        <p className="rounded-[var(--r-md)] bg-surface-sunken px-4 py-3 font-medium">
          {t("ended")}
        </p>
      ) : null}
    </>
  );

  const page = (
    <article>
      {/* le haut de page : en-tête de couleur, bannière, plein écran (l'affiche est dans la colonne) */}
      {layout === "color" ? (
        <header className="pub-cover">
          <div className="flex min-h-[12.25rem] flex-col justify-end px-5 pt-10 pb-6 lg:block lg:min-h-0 lg:px-[max(3rem,calc((100%-74rem)/2))] lg:pt-24 lg:pb-16">
            <h1 className="pub-display pub-cover-title max-w-[16ch] break-words hyphens-auto">
              {title}
            </h1>
            {orgLine(
              "mt-3 text-sm leading-[1.5] text-white/82 lg:hidden",
              true,
            )}
          </div>
        </header>
      ) : null}
      {layout === "banner" && photo ? (
        <div
          aria-hidden="true"
          className="pub-photo h-[12.25rem] lg:h-auto lg:min-h-[22rem]"
        >
          {headPhoto(photo, "100vw")}
        </div>
      ) : null}
      {layout === "full" && photo ? (
        <header className="pub-photo flex min-h-[min(24.25rem,calc(100svh-6rem))] flex-col justify-end lg:min-h-[min(32rem,calc(100svh-4rem))]">
          {headPhoto(photo, "max(100vw, 44rem)")}
          <div className="pub-veil relative px-5 pt-12 pb-6 text-white lg:px-[max(3rem,calc((100%-74rem)/2))] lg:pb-16">
            <h1 className="pub-display pub-cover-title max-w-[16ch] break-words hyphens-auto">
              {title}
            </h1>
            {orgLine(
              "mt-3 text-sm leading-[1.5] text-white/82 lg:hidden",
              true,
            )}
          </div>
        </header>
      ) : null}
      {layout === "poster" && poster ? (
        <Photo
          src={poster}
          sizes={posterSizes}
          frame="mx-5 mt-2 aspect-[4/5] overflow-hidden rounded-[var(--r-image,var(--r-lg))] [corner-shape:var(--corner)] lg:hidden"
          className="size-full object-cover"
        />
      ) : null}

      <div className="grid gap-6 px-5 pt-6 pb-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-16 lg:px-[max(3rem,calc((100%-74rem)/2))] lg:pt-12 lg:pb-16">
        {/* la colonne principale : titre (bannière, affiche), date et lieu, puis les sections */}
        <div className="contents lg:grid lg:content-start lg:gap-8">
          <div className="grid gap-3 lg:flex lg:flex-wrap lg:items-start lg:gap-6">
            {layout === "poster" && poster ? (
              <Photo
                src={poster}
                sizes={posterSizes}
                frame="hidden aspect-[4/5] max-w-80 flex-[1_1_15rem] overflow-hidden rounded-[var(--r-image,var(--r-lg))] [corner-shape:var(--corner)] lg:block"
                className="size-full object-cover"
              />
            ) : null}
            <div className="grid gap-3 lg:min-w-0 lg:flex-[1_1_12rem] lg:gap-6">
              {titleBelow ? titleBlock : null}
              {notices}
              {/* au téléphone : la date, puis le lieu, qui mène à la section « Lieu », ou à son réglage dans l'aperçu */}
              <p className="flex items-start gap-2 lg:hidden">
                <Picto name="i-cal" className="mt-0.5 size-5 flex-none" />
                <span>{when}</span>
                {edit?.date ? (
                  <EditLink
                    href={edit.date}
                    label={editLabel}
                    what={t("date")}
                    className="ml-auto pl-2"
                  />
                ) : null}
              </p>
              {placeLine ? (
                <p className="flex items-start gap-2 lg:hidden">
                  <Picto name="i-pin" className="mt-0.5 size-5 flex-none" />
                  {online ? (
                    <span>{placeLine}</span>
                  ) : edit?.venue ? (
                    <Link href={edit.venue} className="pub-link">
                      {placeLine}
                    </Link>
                  ) : (
                    <a href="#lieu" className="pub-link">
                      {placeLine}
                    </a>
                  )}
                  {edit?.venue ? (
                    <EditLink
                      href={edit.venue}
                      label={editLabel}
                      what={t("venue")}
                      className="ml-auto pl-2"
                    />
                  ) : null}
                </p>
              ) : null}
              {/* sur ordinateur : la date et le lieu côte à côte (dessous, à côté de l'affiche) */}
              <dl
                className={cn(
                  "hidden gap-8 lg:grid",
                  layout === "poster" && poster
                    ? "lg:grid-cols-1 lg:gap-5"
                    : "lg:grid-cols-2",
                )}
              >
                <div>
                  <dt className="mb-2 text-sm text-ink-muted">{t("date")}</dt>
                  <dd>{when}</dd>
                  {edit?.date ? (
                    <dd>
                      <EditLink
                        href={edit.date}
                        label={editLabel}
                        what={t("date")}
                        className="mt-2"
                      />
                    </dd>
                  ) : null}
                </div>
                {placeLine ? (
                  <div>
                    <dt className="mb-2 text-sm text-ink-muted">
                      {t("venue")}
                    </dt>
                    <dd>{placeName}</dd>
                    {online ? (
                      <dd className="text-sm text-ink-muted">
                        {t("onlineHint")}
                      </dd>
                    ) : address ? (
                      <dd className="text-sm text-ink-muted">{address}</dd>
                    ) : null}
                    {mapsUrl || edit?.venue ? (
                      <dd>
                        {mapsUrl ? (
                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-2 inline-flex min-h-6 items-center text-sm font-medium underline underline-offset-[0.28em]"
                          >
                            {t("directions")}
                          </a>
                        ) : null}
                        {edit?.venue ? (
                          <EditLink
                            href={edit.venue}
                            label={editLabel}
                            what={t("venue")}
                            className={mapsUrl ? "mt-2 ml-4" : "mt-2"}
                          />
                        ) : null}
                      </dd>
                    ) : null}
                  </div>
                ) : null}
              </dl>
            </div>
          </div>
          <div className="order-last grid gap-8 lg:order-none">
            {sections}
            {refund}
          </div>
        </div>

        {/* les billets : juste après la date et le lieu au téléphone, dans la colonne de droite sur ordinateur */}
        <section
          id="billets"
          aria-labelledby="tickets-title"
          className="grid scroll-mt-6 content-start gap-3 lg:sticky lg:top-6 lg:gap-4 lg:self-start"
        >
          {data.soldOut ? resaleCard : null}
          {edit?.tickets ? (
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="tickets-title" className="pub-h">
                {t("tickets")}
              </h2>
              <EditLink
                href={edit.tickets}
                label={editLabel}
                what={t("tickets")}
              />
            </div>
          ) : (
            <h2 id="tickets-title" className="pub-h">
              {t("tickets")}
            </h2>
          )}
          {state === "NOT_STARTED" && data.salesOpensAt ? (
            <SalesCountdown
              opensAt={data.salesOpensAt}
              timeZone={event.timezone}
              now={now}
              eventId={event.id}
              eventTitle={event.title}
              url={eventPublicUrl(org, event)}
            />
          ) : null}
          {tickets.length || event.status === "PUBLISHED" ? (
            <TicketPicker
              tickets={tickets}
              currency={event.currency}
              timeZone={event.timezone}
              maxPerOrder={event.maxTicketsPerOrder}
              state={state}
              options={options}
              serviceFee={serviceFee}
              waitlistOffer={waitlistOffer}
              checkout={
                preview
                  ? undefined
                  : {
                      eventId: event.id,
                      organizationName: orgName,
                      requirePhone: event.requireBuyerPhone,
                    }
              }
              seatMap={seatMap}
              buyLabel={buyLabel}
              fixedBar={!preview}
            />
          ) : (
            <p className="text-ink-muted">{t("noTickets")}</p>
          )}
          {!preview ? (
            <Link
              href="/billets"
              className="inline-flex min-h-6 items-center justify-self-start text-sm text-ink-muted underline underline-offset-[0.28em]"
            >
              {t("findTickets")}
            </Link>
          ) : null}
          {data.soldOut ? null : resaleCard}
        </section>
      </div>
    </article>
  );
  if (given) return page;
  return (
    <div
      className="pub-page pub-preview bg-surface text-ink [font-family:var(--type-body)]"
      {...theme.attrs}
    >
      <style>{theme.css}</style>
      {page}
    </div>
  );
}
