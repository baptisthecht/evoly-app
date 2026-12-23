import { can, salesPace, salesWindow } from "@evoly/core";
import { formatEventWhen, formatMoney, type Locale } from "@evoly/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonClass } from "@/components/ui/Button";
import { Badge, Banner } from "@/components/ui/Card";
import { SectionTitle, segClass, segLinkClass } from "@/components/ui/Controls";
import {
  BandCountdown,
  BandText,
  BandTitle,
  HighlightBand,
} from "@/components/ui/HighlightBand";
import { Gauge } from "@/components/ui/SalesGauge";
import {
  Stat,
  StatCell,
  StatMoney,
  StatRow,
  statUp,
} from "@/components/ui/Stat";
import { cn } from "@/components/ui/cn";
import { requireOrgContext } from "@/server/context";
import { eventPublicationBlockers, getEventWithTickets } from "@/server/events";
import { EventCommand } from "./EventCommands";
import { AutoRefresh } from "@/components/public/AutoRefresh";
import { CheckIcon } from "@/components/ui/icons";
import { SalesChart } from "@/components/events/overview/SalesChart";
import { RecentOrders, TiersTable } from "@/components/events/overview/Widgets";
import { eventOverview, parsePeriod } from "@/server/eventOverview";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("events");
  return { title: t("tabOverview") };
}

export default async function EventOverview({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string; eventId: string }>;
  searchParams: Promise<{ period?: string }>;
}) {
  const { orgSlug, eventId } = await params;
  const ctx = await requireOrgContext(orgSlug);
  const event = await getEventWithTickets(ctx, eventId);
  // la période du graphique (« 7 j », « 14 j », « Tout ») : 14 jours par défaut, comme la maquette ; toute la vente
  // une fois l'événement passé, dont les 14 derniers jours n'ont plus de ventes
  const defaultPeriod =
    (event.endsAt ?? event.startsAt) < new Date() ? "all" : "14";
  const period = parsePeriod((await searchParams).period, defaultPeriod);
  const [t, ov, td] = await Promise.all([
    getTranslations("events"),
    getTranslations("overview"),
    getTranslations("dashboard"),
  ]);
  const locale = (await getLocale()) as Locale;
  const blockers =
    event.status === "DRAFT" || event.status === "SALES_PAUSED"
      ? await eventPublicationBlockers(ctx, eventId)
      : [];
  const canPublish = can(ctx.membership, "EVENTS_PUBLISH") && !ctx.readOnly;
  const sold = event.ticketTypes.reduce((n, tt) => n + tt.quantitySold, 0);
  // RG-ONB-06 : les détails laissés à plus tard à la création rapide, montrés seulement tant qu'ils manquent
  const pending = (
    key: "ORGANIZATION_NAME_MISSING" | "TIME_MISSING" | "PLACE_MISSING",
    href: string,
  ) => (blockers.includes(key) ? [{ key, done: false, href }] : []);
  const checks = [
    ...pending("ORGANIZATION_NAME_MISSING", `/o/${orgSlug}/settings`),
    {
      key: "NO_TICKET_TYPE",
      done: !blockers.includes("NO_TICKET_TYPE"),
      href: `/o/${orgSlug}/events/${eventId}/tickets`,
    },
    ...pending("TIME_MISSING", `/o/${orgSlug}/events/${eventId}/settings`),
    ...pending("PLACE_MISSING", `/o/${orgSlug}/events/${eventId}/settings`),
    {
      key: "IN_THE_PAST",
      done: !blockers.includes("IN_THE_PAST"),
      href: `/o/${orgSlug}/events/${eventId}/settings`,
    },
  ];
  const isLive =
    event.status === "PUBLISHED" || event.status === "SALES_PAUSED";
  const o = await eventOverview(eventId, event.timezone, period);
  const money = can(ctx.membership, "FINANCE_VIEW");
  const base = `/o/${orgSlug}/events/${eventId}`;
  // refonte A3 : le bandeau du rythme (packages/core/src/pace.ts), tant que l'événement est en vente et à venir
  const pace = salesPace({
    sold,
    capacity: o.capacity,
    ...salesWindow(event),
    now: new Date(),
  });
  const tz = event.timezone;
  const dayKey = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);
  const daysBetween = (a: Date, b: Date) =>
    Math.round((Date.parse(dayKey(a)) - Date.parse(dayKey(b))) / 86_400_000);
  const daysLeft = daysBetween(event.startsAt, new Date());
  const showPace = isLive && daysLeft >= 0;
  const projected =
    pace.pace === "ahead" && pace.soldOutAt ? pace.soldOutAt : null;
  const longDay = (d: Date) =>
    new Intl.DateTimeFormat(locale, {
      timeZone: tz,
      day: "numeric",
      month: "long",
    }).format(d);
  const where = [event.locationName, event.city].filter(Boolean).join(", ");
  const pct = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 0,
  });
  const signed = (n: number, text: string) =>
    n > 0 ? `+${text}` : n < 0 ? `\u2212${text}` : text;
  // la pastille du rythme (badges A) : verte en avance, dans le rythme ou complet, orange quand c'est lent
  const paceTone =
    pace.pace === "ahead" || pace.pace === "onTrack" || pace.pace === "soldOut"
      ? "success"
      : pace.pace === "behind"
        ? "warning"
        : "neutral";
  // au téléphone, la forme courte (« En avance ») : le mot du rythme, la majuscule en tête
  const tp = await getTranslations("pace");
  const paceShortKey =
    pace.pace === "unknown"
      ? null
      : (pace.pace as Exclude<typeof pace.pace, "unknown">);
  const paceShort = paceShortKey
    ? tp(paceShortKey).charAt(0).toLocaleUpperCase(locale) +
      tp(paceShortKey).slice(1)
    : ov("pace_unknown");
  const fill = o.capacity !== null ? sold / Math.max(1, o.capacity) : 0;
  const marker =
    pace.elapsedRatio != null &&
    pace.pace !== "soldOut" &&
    pace.pace !== "notStarted"
      ? pace.elapsedRatio
      : null;
  const gaugeTone =
    pace.pace === "soldOut"
      ? "success"
      : pace.pace === "behind"
        ? "warning"
        : "ink";
  const ticketsHref =
    can(ctx.membership, "EVENTS_EDIT") && !ctx.readOnly
      ? `${base}/tickets`
      : null;

  // nouvelle charte (maquette UIUX/appli-charte « Bal folk des Rois ») : l'encart du rythme, trois chiffres, les billets
  // vendus par jour, puis les tarifs et les dernières commandes. Les liens à partager et les visites sont dans Vente,
  // Diffusion ; l'export des participants dans Participants ; la mise en pause des ventes dans Réglages, Vente.
  return (
    // nouvelle charte : 48 px entre les blocs sur ordinateur (« .app-content »), 16 px au téléphone
    <div className="grid gap-4 sm:gap-12">
      {/* US-STAT-01 : ventes et remplissage à jour sans recharger la page */}
      <AutoRefresh everyMs={5_000} maxTimes={720} />
      {event.status === "DRAFT" || event.status === "SALES_PAUSED" ? (
        <section aria-labelledby="checklist">
          <SectionTitle
            id="checklist"
            title={t(
              event.status === "DRAFT" ? "checklistTitle" : "pausedTitle",
            )}
          />
          <ul role="list">
            {checks.map((c) => (
              <li
                key={c.key}
                className="flex items-center gap-2.5 border-b border-line py-[9px]"
              >
                {c.done ? (
                  <CheckIcon
                    className="size-4 shrink-0 text-success"
                    strokeWidth={2.2}
                    strokeLinecap="butt"
                    strokeLinejoin="miter"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="size-4 shrink-0 rounded-full border-[1.5px] border-check-line"
                  />
                )}
                <span
                  className={cn("min-w-0 flex-1", c.done && "text-ink-muted")}
                >
                  {t(`check_${c.key}`)}
                </span>
                {!c.done ? (
                  <Link
                    href={c.href}
                    className="shrink-0 text-[0.875rem] leading-[1.45] font-medium text-ink underline decoration-line-strong decoration-1 underline-offset-[0.28em] transition-[text-decoration-color] duration-[var(--motion-base)] hover:decoration-ink"
                  >
                    {t(`checkFix_${c.key}`)}
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
          <div className="mt-3.5 flex flex-wrap gap-2">
            {canPublish && blockers.length === 0 ? (
              <EventCommand
                orgSlug={orgSlug}
                eventId={eventId}
                command={event.status === "DRAFT" ? "publish" : "resume"}
                variant="primary"
              />
            ) : null}
            <Link href={`${base}/preview`} className={buttonClass("secondary")}>
              {t("preview")}
            </Link>
          </div>
        </section>
      ) : null}

      {showPace ? (
        // ordinateur (maquette « .inset.pace ») : la pastille du rythme, la date du complet et sa phrase ; le grand
        // chiffre des jours restants ; les ventes sur la jauge, le trait rose expliqué, la liste d'attente
        <HighlightBand
          aria-labelledby="pace-title"
          className="max-sm:hidden md:grid-cols-[minmax(0,1.1fr)_13rem_minmax(0,1fr)] md:gap-8 md:p-8"
        >
          <div className="grid min-w-0 justify-items-start gap-2">
            <Badge tone={paceTone} dot>
              {ov(`pace_${pace.pace}`)}
            </Badge>
            <BandTitle>
              <span id="pace-title">
                {projected
                  ? ov("soldOutAround", { date: longDay(projected) })
                  : formatEventWhen(event.startsAt, tz, locale)}
              </span>
            </BandTitle>
            <BandText>
              {projected
                ? `${ov("aheadText", {
                    count: Math.max(0, daysBetween(event.startsAt, projected)),
                  })} ${ov("waitlistHint")}`
                : where}
            </BandText>
          </div>
          <BandCountdown
            pace
            value={
              daysLeft === 0
                ? td("countdownToday")
                : daysLeft === 1
                  ? td("countdownTomorrow")
                  : daysLeft
            }
            word={daysLeft <= 1}
            unit={daysLeft > 1 ? td("daysUnit", { count: daysLeft }) : null}
            caption={
              daysLeft > 1 ? td("daysBeforeDoors", { count: daysLeft }) : null
            }
          />
          <div className="grid min-w-0 justify-items-stretch gap-6">
            {o.capacity !== null ? (
              <div className="grid gap-3 text-[0.875rem]">
                <p className="tabular-nums">
                  <b className="font-semibold">
                    {ov("soldOf", { sold, total: o.capacity })}
                  </b>
                  , {ov("remaining", { count: Math.max(0, o.capacity - sold) })}
                </p>
                <div className="flex items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <Gauge ratio={fill} tone={gaugeTone} marker={marker} />
                  </span>
                  <span className="text-ink-soft tabular-nums">
                    {pct.format(fill)}
                  </span>
                </div>
                {marker != null ? (
                  <p className="text-ink-soft">{ov("markerHint")}</p>
                ) : null}
              </div>
            ) : (
              <p className="text-[0.875rem] tabular-nums">
                <b className="font-semibold">{ov("soldUnlimited", { sold })}</b>
              </p>
            )}
            {pace.pace === "ahead" || pace.pace === "soldOut" ? (
              <Link
                href={`${base}/waitlist`}
                className={buttonClass("secondary", "md", "justify-self-start")}
              >
                {ov("openWaitlist")}
              </Link>
            ) : null}
          </div>
        </HighlightBand>
      ) : null}

      {/* maquette : 32 px entre les chiffres et le graphique ; au téléphone, deux encarts, puis l'encart du rythme */}
      <div className="grid gap-4 sm:gap-8">
        <StatRow label={ov("kpis")}>
          {money ? (
            <StatCell>
              <Stat
                label={ov("collected")}
                value={
                  <StatMoney
                    minor={o.netMinor}
                    currency={event.currency}
                    locale={locale}
                  />
                }
                // comme la maquette : « +1 260 € en 7 jours », le montant en vert foncé quand il monte
                sub={
                  o.weekNetMinor
                    ? ov.rich("weekUp", {
                        value: signed(
                          o.weekNetMinor,
                          formatMoney(
                            Math.abs(o.weekNetMinor),
                            event.currency,
                            locale,
                            { units: true },
                          ),
                        ),
                        up: o.weekNetMinor > 0 ? statUp : (chunks) => chunks,
                      })
                    : null
                }
              />
            </StatCell>
          ) : null}
          <StatCell>
            <Stat
              label={ov("ticketsSold")}
              value={sold}
              // « sur 400 places » ; au téléphone, « sur 400 » (maquette « Sur téléphone »)
              sub={
                o.capacity !== null ? (
                  <>
                    <span className="max-sm:hidden">
                      {ov("ofPlaces", { count: o.capacity })}
                    </span>
                    <span className="sm:hidden">
                      {ov("ofCapacity", { n: o.capacity })}
                    </span>
                  </>
                ) : null
              }
            />
          </StatCell>
          {/* au téléphone, deux chiffres (maquette « Sur téléphone ») */}
          <StatCell phone={false}>
            <Stat
              label={ov("orders")}
              value={o.ordersCount}
              sub={
                money && o.ordersCount
                  ? ov("averageBasket", {
                      amount: formatMoney(
                        o.averageBasketMinor,
                        event.currency,
                        locale,
                      ),
                    })
                  : null
              }
            />
          </StatCell>
        </StatRow>

        {showPace ? (
          // au téléphone (maquette « Sur téléphone ») : un encart, la date du complet et la pastille courte, la jauge,
          // puis « 312 sur 400, il reste 88 places. »
          <section
            aria-labelledby="pace-title-phone"
            className="evoly-corner grid gap-3 rounded-[var(--r-xl)] bg-surface-sunken p-6 sm:hidden"
          >
            <div className="flex items-center justify-between gap-3 text-[0.875rem]">
              <b id="pace-title-phone" className="min-w-0 font-semibold">
                {projected
                  ? ov("soldOutAround", { date: longDay(projected) })
                  : ov("paceTitle")}
              </b>
              <Badge tone={paceTone} dot>
                {paceShort}
              </Badge>
            </div>
            {o.capacity !== null ? (
              <>
                <Gauge ratio={fill} tone={gaugeTone} marker={marker} />
                <p className="text-[0.875rem] text-ink-soft tabular-nums">
                  {ov("soldOf", { sold, total: o.capacity })},{" "}
                  {ov("remaining", { count: Math.max(0, o.capacity - sold) })}.
                </p>
              </>
            ) : (
              <p className="text-[0.875rem] text-ink-soft tabular-nums">
                {ov("soldUnlimited", { sold })}
              </p>
            )}
          </section>
        ) : null}

        {/* les billets vendus par jour, sur 7 ou 14 jours ou depuis la première vente ; pas au téléphone (maquette), ni
            avant la première vente (un graphique vide ; les chiffres disent déjà 0) */}
        {o.ordersCount > 0 ? (
          <section
            aria-labelledby="chart-title"
            className="grid gap-4 max-sm:hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2
                id="chart-title"
                className="font-display text-[1.125rem] leading-[1.3] font-medium tracking-[-0.005em]"
              >
                {ov("chartTitle")}
              </h2>
              <nav aria-label={ov("period")} className={segClass}>
                {(["7", "14", "all"] as const).map((p) => (
                  <Link
                    key={p}
                    href={p === defaultPeriod ? base : `${base}?period=${p}`}
                    aria-current={p === period ? "true" : undefined}
                    className={segLinkClass}
                    scroll={false}
                  >
                    {ov(p === "all" ? "periodAll" : `period${p}`)}
                  </Link>
                ))}
              </nav>
            </div>
            <SalesChart
              days={o.days}
              locale={locale}
              labels={{
                summary: (v) => ov("chartSummary", v),
                caption: (v) => ov("chartCaption", v),
                day: ov("day"),
                tickets: ov("tickets"),
                today: ov("today"),
                bar: ({ count, date, today }) =>
                  ov(today ? "barToday" : "bar", { count, date }),
              }}
            />
          </section>
        ) : null}
      </div>

      {/* maquette « .cols-2 » : les tarifs et les dernières commandes, 48 px entre eux */}
      <div className="grid gap-4 sm:gap-8 lg:grid-cols-2 lg:gap-12">
        <TiersTable
          t={ov}
          locale={locale}
          currency={event.currency}
          timezone={tz}
          types={event.ticketTypes}
          ticketsHref={ticketsHref}
        />
        {can(ctx.membership, "ORDERS_VIEW") ? (
          <RecentOrders
            o={o}
            t={ov}
            locale={locale}
            ordersHref={`${base}/orders`}
            orderBase={`/o/${orgSlug}/orders`}
            showAmounts={money}
          />
        ) : null}
      </div>

      {event.status === "CANCELLED" ? (
        <Banner
          tone="danger"
          title={t("cancelledNotice", {
            reason: event.cancellationReason ?? "",
          })}
        />
      ) : null}
    </div>
  );
}
