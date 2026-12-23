import { can } from "@evoly/core";
import { formatDate, formatMoney, type Locale } from "@evoly/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import {
  blockTitle,
  captionClass,
  rowClass,
  rowsClass,
} from "@/components/orders/StatusBadges";
import { buttonClass } from "@/components/ui/Button";
import { Badge, EmptyState } from "@/components/ui/Card";
import { SectionTitle } from "@/components/ui/Controls";
import { FilterSelect } from "@/components/ui/FilterSelect";
import { DownloadIcon } from "@/components/ui/icons";
import {
  Stat,
  StatCell,
  StatMoney,
  StatRow,
  statUp,
} from "@/components/ui/Stat";
import { db } from "@/lib/db";
import { requireOrgContext } from "@/server/context";
import {
  financeOverview,
  paymentsOverview,
  type Period,
} from "@/server/finances";
import { MollieBanner } from "../MollieBanner";
import { FinanceEventsTable, FinanceOptionsTable } from "./FinanceTables";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("finances") };
}

/** Périodes, dans l'ordre de la liste (la première par défaut : les 30 derniers jours). */
const PERIODS: Period[] = [
  "LAST_30_DAYS",
  "THIS_MONTH",
  "LAST_MONTH",
  "THIS_YEAR",
  "ALL",
];

/**
 * Section 9.16, nouvelle charte (maquette UIUX/appli-charte, « Finances ») : l'événement et la période, « Exporter les
 * commandes », puis les totaux lus comme un calcul (ventes, moins les remboursements, égale le total, le grand chiffre
 * rose de l'écran, avec l'écart sur la période d'avant) ; le tableau par événement avec sa ligne de total, puis une
 * phrase sur Mollie. Nouveau modèle (docs/FRAIS_DE_SERVICE.md) : ni solde ni versements Mollie, ni anciens relevés de
 * commissions (le relevé reste téléchargeable à son adresse, celle des e-mails). Ensuite, hors maquette et dans le même
 * dessin : les options vendues, les litiges.
 */
export default async function FinancesPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{ period?: string; event?: string }>;
}) {
  const { orgSlug } = await params;
  const sp = await searchParams;
  const ctx = await requireOrgContext(orgSlug);
  if (!can(ctx.membership, "FINANCE_VIEW")) notFound();
  const period = (PERIODS as string[]).includes(sp.period ?? "")
    ? (sp.period as Period)
    : "LAST_30_DAYS";
  const eventId = sp.event || undefined;
  const [overview, pay, events] = await Promise.all([
    financeOverview(ctx, { period, eventId }),
    paymentsOverview(ctx),
    db.event.findMany({
      where: {
        organizationId: ctx.organization.id,
        deletedAt: null,
        status: { not: "DRAFT" },
      },
      select: { id: true, title: true },
      orderBy: { startsAt: "desc" },
    }),
  ]);
  const t = await getTranslations("finances");
  const locale = (await getLocale()) as Locale;
  const money = (v: number, c = overview.currency) => formatMoney(v, c, locale);
  const tot = overview.totals;
  // Evoly est gratuit pour l'organisateur (RG-FEE-21) : la page compte les ventes au prix des billets, sans commission,
  // frais bancaires ni montant net ; les frais de Mollie se lisent chez Mollie
  const salesMinor = tot.grossMinor - tot.refundedMinor;
  const query = new URLSearchParams({
    period,
    ...(eventId ? { event: eventId } : {}),
  }).toString();
  // l'écart sur la période d'avant, à l'euro près avec son signe (« +1 247 € »), le nombre en vert foncé quand il monte,
  // comme à l'accueil ; sans période d'avant (« Depuis le début »), pas de ligne
  const delta =
    overview.previousSalesMinor != null
      ? salesMinor - overview.previousSalesMinor
      : null;
  const signed = (n: number) =>
    (n > 0 ? "+" : n < 0 ? "\u2212" : "") +
    formatMoney(Math.abs(n), overview.currency, locale, { units: true });
  const eventName =
    events.find((e) => e.id === eventId)?.title ?? t("allEvents");
  return (
    <div className="grid gap-12">
      <div className="grid gap-8">
        <MollieBanner ctx={ctx} />
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          {/* la liste choisie envoie le formulaire : l'adresse garde l'événement et la période */}
          <form
            action={`/o/${orgSlug}/finances`}
            className="flex flex-wrap items-center gap-3"
          >
            {events.length > 1 ? (
              <FilterSelect
                variant="select"
                name="event"
                aria-label={t("event")}
                valueLabel={eventName}
                defaultValue={eventId ?? ""}
                autoSubmit
              >
                <option value="">{t("allEvents")}</option>
                {events.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title}
                  </option>
                ))}
              </FilterSelect>
            ) : eventId ? (
              <input type="hidden" name="event" value={eventId} />
            ) : null}
            <FilterSelect
              variant="select"
              name="period"
              aria-label={t("period")}
              valueLabel={t(`period_${period}`)}
              defaultValue={period}
              autoSubmit
            >
              {PERIODS.map((p) => (
                <option key={p} value={p}>
                  {t(`period_${p}`)}
                </option>
              ))}
            </FilterSelect>
          </form>
          {/* un simple lien : le lien préchargé de Next lançait l'export à chaque visite de la page */}
          <a
            href={`/o/${orgSlug}/finances/export/orders?${query}`}
            className={buttonClass("secondary", "md")}
          >
            <DownloadIcon />
            {t("exportOrders")}
          </a>
        </div>

        {/* les totaux comme un calcul : ventes, remboursements avec un vrai signe moins, puis le total */}
        <StatRow label={t("totals")}>
          <StatCell>
            <Stat
              label={t("card_gross")}
              value={
                <StatMoney
                  minor={tot.grossMinor}
                  currency={overview.currency}
                  locale={locale}
                />
              }
              sub={t("ordersCount", { count: tot.orders })}
            />
          </StatCell>
          <StatCell>
            <Stat
              label={t("card_refunded")}
              value={
                <StatMoney
                  minor={-tot.refundedMinor}
                  currency={overview.currency}
                  locale={locale}
                />
              }
              sub={t("ordersCount", { count: overview.refundedOrders })}
            />
          </StatCell>
          {/* le total : le grand chiffre rose de l'écran (« .figure.fig-m », Stack Sans Notch 44 px) ; au téléphone, l'encart
              prend toute la largeur et le chiffre suit sa largeur, comme les autres */}
          <StatCell className="max-sm:col-span-2">
            <div className="grid min-w-0 content-start gap-1">
              <p className="text-[0.875rem] text-ink-soft">{t("card_net")}</p>
              <p className="font-[family-name:var(--font-figures)] text-[length:max(1.125rem,min(2.75rem,23.6cqi))] leading-none font-semibold tracking-[-0.03em] whitespace-nowrap text-[var(--brand)] tabular-nums lg:text-[2.75rem]">
                <StatMoney
                  minor={salesMinor}
                  currency={overview.currency}
                  locale={locale}
                />
              </p>
              {delta != null ? (
                <p className="text-[0.875rem] text-ink-soft tabular-nums">
                  {t.rich("growth", {
                    value: signed(delta),
                    up: delta > 0 ? statUp : (chunks) => chunks,
                  })}
                </p>
              ) : null}
            </div>
          </StatCell>
        </StatRow>
      </div>

      <section aria-labelledby="by-event" className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h2 id="by-event" className={blockTitle}>
            {t("byEvent")}
          </h2>
          <a
            href={`/o/${orgSlug}/finances/export/tickets?${query}`}
            className={buttonClass("ghost", "sm")}
          >
            <DownloadIcon />
            {t("exportTickets")}
          </a>
        </div>
        {overview.byEvent.length === 0 ? (
          <EmptyState icon="i-card" title={t("emptyTitle")}>
            {t("emptyBody")}
          </EmptyState>
        ) : (
          <FinanceEventsTable
            locale={locale}
            labels={{
              caption: t("byEventCaption"),
              event: t("colEvent"),
              tickets: t("colTickets"),
              gross: t("colGross"),
              refunded: t("colRefunded"),
              net: t("colNet"),
            }}
            rows={overview.byEvent.map((r) => ({
              id: r.eventId,
              title: r.title,
              state: r.free
                ? t("state_free")
                : r.status
                  ? t(`state_${r.status}`)
                  : "",
              startsAt: r.startsAt,
              timezone: r.timezone,
              free: r.free,
              tickets: r.tickets,
              gross: money(r.grossMinor),
              refunded: money(r.refundedMinor),
              refundedMinor: r.refundedMinor,
              net: money(r.grossMinor - r.refundedMinor),
              href: `/o/${orgSlug}/events/${r.eventId}`,
            }))}
            total={{
              label: t("totalRow"),
              tickets: tot.tickets,
              gross: money(tot.grossMinor),
              refunded: money(tot.refundedMinor),
              refundedMinor: tot.refundedMinor,
              net: money(salesMinor),
            }}
          />
        )}
      </section>

      {/* nouveau modèle (maquette « Finances ») : plus de bloc Mollie ni d'anciens relevés, une phrase en petit sous le
          tableau ; le nom du compte Mollie n'est pas connu d'Evoly */}
      <p className="max-w-[44rem] text-[0.875rem] text-ink-soft">
        {t("noInternalBalanceMollie")}
        {pay.connected ? (
          <>
            {" "}
            <a
              href={pay.dashboardUrl}
              target="_blank"
              rel="noreferrer"
              className="font-medium whitespace-nowrap text-ink underline decoration-line-strong decoration-1 underline-offset-[0.28em] transition-[text-decoration-color] duration-[var(--motion-base)] hover:decoration-ink"
            >
              {t("openMollieShort")}
            </a>
          </>
        ) : null}
      </p>

      {/* hors maquette, dans le même dessin : les options vendues, puis les litiges */}
      {overview.options.rows.length ? (
        <section aria-labelledby="options-title" className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <h2 id="options-title" className={blockTitle}>
              {t("optionsTitle")}
            </h2>
            <a
              href={`/o/${orgSlug}/finances/export/options?${query}`}
              className={buttonClass("ghost", "sm")}
            >
              <DownloadIcon />
              {t("exportOptions")}
            </a>
          </div>
          <FinanceOptionsTable
            labels={{
              option: t("optionCol"),
              event: t("optionEventCol"),
              sold: t("optionSold"),
              redeemed: t("optionRedeemed"),
              amount: t("optionAmount"),
            }}
            rows={overview.options.rows.map((r) => ({
              id: r.optionId,
              name: r.name,
              eventTitle: r.eventTitle,
              sold: r.sold,
              redeemed: r.redeemed,
              amount: money(r.amountMinor),
            }))}
            total={{
              label: t("optionTotal"),
              sold: overview.options.totals.sold,
              redeemed: overview.options.totals.redeemed,
              amount: money(overview.options.totals.amountMinor),
            }}
          />
          <p className="text-[0.875rem] text-ink-soft">{t("optionsHint")}</p>
        </section>
      ) : null}

      {pay.connected && pay.disputes.length > 0 ? (
        <section aria-labelledby="disputes-title">
          <SectionTitle
            id="disputes-title"
            title={t("disputesTitle")}
            link={{
              href: pay.dashboardUrl,
              label: t("answerDisputesMollie"),
            }}
          />
          <ul role="list" className={rowsClass}>
            {pay.disputes.map((d) => (
              <li
                key={d.id}
                className={`${rowClass} grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6`}
              >
                <span className="min-w-0">
                  <b className="block font-medium tabular-nums">
                    {money(d.amountMinor, d.currency)}
                  </b>
                  <span className={captionClass}>
                    {d.reason}
                    {d.order ? (
                      <>
                        {", "}
                        <Link
                          href={`/o/${orgSlug}/orders/${d.order.id}`}
                          className="text-ink underline decoration-line-strong underline-offset-[0.28em] hover:decoration-ink"
                        >
                          {d.order.reference}
                        </Link>
                      </>
                    ) : null}
                  </span>
                </span>
                {d.evidenceDueBy ? (
                  <Badge tone="warning" icon="s-warn">
                    {t("disputeDue", {
                      date: formatDate(
                        d.evidenceDueBy,
                        ctx.organization.timezone,
                        locale,
                      ),
                    })}
                  </Badge>
                ) : d.status === "NEEDS_RESPONSE" ? (
                  <Badge tone="warning" icon="s-warn">
                    {t(`dispute_${d.status}`)}
                  </Badge>
                ) : (
                  <Badge dot>{t(`dispute_${d.status}`)}</Badge>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
