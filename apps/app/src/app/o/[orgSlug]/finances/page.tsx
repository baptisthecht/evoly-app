import { can, growthPct } from "@evoly/core";
import { formatDate, formatMoney, type Locale } from "@evoly/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/Card";
import { SectionTitle } from "@/components/ui/Controls";
import { Stat, StatCell, StatMoney, StatRow } from "@/components/ui/Stat";
import { requireOrgContext } from "@/server/context";
import { FinanceEventsTable } from "./FinanceTables";
import {
  financeOverview,
  paymentsOverview,
  type Period,
} from "@/server/finances";
import { ArrowRightIcon } from "@/components/ui/icons";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("finances") };
}

const PERIODS: Period[] = [
  "LAST_30_DAYS",
  "THIS_MONTH",
  "LAST_MONTH",
  "THIS_YEAR",
  "ALL",
];

/**
 * Section 9.16, nouvelle charte (maquette UIUX/appli-charte, « Finances ») : les totaux se lisent comme un calcul (ventes,
 * moins les remboursements, égale le total), le tableau par événement avec sa ligne de total, puis une phrase sur Mollie.
 * Nouveau modèle (docs/FRAIS_DE_SERVICE.md) : ni solde ni versements Mollie, ni anciens relevés de commissions (le relevé
 * reste téléchargeable à son adresse, celle des e-mails). Ensuite, hors maquette : options, litiges.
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
  const [overview, pay] = await Promise.all([
    financeOverview(ctx, { period, eventId }),
    paymentsOverview(ctx),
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
  const growth =
    overview.previousSalesMinor != null
      ? growthPct(salesMinor, overview.previousSalesMinor)
      : null;
  const pct = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 0,
    signDisplay: "exceptZero",
  });
  return (
    <div className="grid gap-6">
      {!pay.connected ? (
        <Link
          href={`/o/${orgSlug}/settings/payments`}
          className="flex items-center justify-between gap-3 rounded-[10px] bg-info-soft px-3.5 py-2.5 text-[13.5px] font-medium text-info"
        >
          {t("mollieNotConnected")}
          <ArrowRightIcon className="size-4 shrink-0" />
        </Link>
      ) : pay.actionRequired ? (
        <Link
          href={`/o/${orgSlug}/settings/payments`}
          className="flex items-center justify-between gap-3 rounded-[10px] bg-warning-soft px-3.5 py-2.5 text-[13.5px] font-medium text-warning"
        >
          {pay.restricted ? t("mollieRestricted") : t("mollieActionRequired")}
          <ArrowRightIcon className="size-4 shrink-0" />
        </Link>
      ) : null}

      {/* les totaux comme un calcul : ventes, remboursements en rouge doux avec un vrai signe moins, total en vert */}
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
            valueTone={tot.refundedMinor ? "minus" : undefined}
            sub={t("ordersCount", { count: overview.refundedOrders })}
          />
        </StatCell>
        <StatCell>
          <Stat
            label={t("card_net")}
            value={
              <StatMoney
                minor={salesMinor}
                currency={overview.currency}
                locale={locale}
              />
            }
            valueTone="success"
            sub={
              growth != null
                ? t("growth", { value: pct.format(growth / 100) })
                : null
            }
            subTone={growth != null && growth > 0 ? "success" : "muted"}
          />
        </StatCell>
      </StatRow>

      <section aria-labelledby="by-event">
        <SectionTitle
          id="by-event"
          title={t("byEvent")}
          link={{
            href: `/o/${orgSlug}/finances/export/tickets?${query}`,
            label: t("exportTickets"),
          }}
        />
        {overview.byEvent.length === 0 ? (
          <p className="border-b border-line py-[9px] text-ink-muted">
            {t("emptyTitle")} {t("emptyBody")}
          </p>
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

      {/* nouveau modèle (maquette « Finances », point 1) : plus de bloc Mollie ni d'anciens relevés, une phrase en petit
          sous le tableau ; le nom du compte Mollie n'est pas connu d'Evoly */}
      <p className="max-w-[44rem] text-[0.875rem] text-ink-soft">
        {t("noInternalBalanceMollie")}
        {pay.connected ? (
          <>
            {" "}
            <a
              href={pay.dashboardUrl}
              target="_blank"
              rel="noreferrer"
              className="font-medium whitespace-nowrap text-ink underline underline-offset-[3px]"
            >
              {t("openMollieShort")}
            </a>
          </>
        ) : null}
      </p>

      {/* hors maquette, dans le même style : les options vendues, le compte Mollie, les relevés, les litiges */}
      {overview.options.rows.length ? (
        <section aria-labelledby="options-title">
          <SectionTitle
            id="options-title"
            title={t("optionsTitle")}
            link={{
              href: `/o/${orgSlug}/finances/export/options?${query}`,
              label: t("exportOptions"),
            }}
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse">
              <thead>
                <tr>
                  {[
                    ["optionCol", "text-left"],
                    ["optionEventCol", "text-left"],
                    ["optionSold", "text-right"],
                    ["optionRedeemed", "text-right"],
                    ["optionAmount", "text-right"],
                  ].map(([k, align]) => (
                    <th
                      key={k}
                      scope="col"
                      className={`border-b border-line px-2.5 py-[7px] text-[12.5px] leading-[normal] font-medium text-ink-muted ${align}`}
                    >
                      {t(k!)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="[&_:is(td,th)]:border-b [&_:is(td,th)]:border-line [&_:is(td,th)]:p-2.5 [&_td]:tabular-nums">
                {overview.options.rows.map((r) => (
                  <tr key={r.optionId}>
                    {/* le nom de l'option : en-tête de sa ligne (lecteurs d'écran) */}
                    <th scope="row" className="text-left font-semibold">
                      {r.name}
                    </th>
                    <td>{r.eventTitle}</td>
                    <td className="text-right">{r.sold}</td>
                    <td className="text-right">{r.redeemed}</td>
                    <td className="text-right">{money(r.amountMinor)}</td>
                  </tr>
                ))}
                <tr className="font-semibold [&>td]:border-t-[1.5px] [&>td]:border-b-0 [&>td]:border-t-ink-strong">
                  <td colSpan={2}>{t("optionTotal")}</td>
                  <td className="text-right">{overview.options.totals.sold}</td>
                  <td className="text-right">
                    {overview.options.totals.redeemed}
                  </td>
                  <td className="text-right">
                    {money(overview.options.totals.amountMinor)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-2.5 text-[12.5px] text-ink-muted">
            {t("optionsHint")}
          </p>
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
          <ul role="list">
            {pay.disputes.map((d) => (
              <li
                key={d.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-line py-[9px]"
              >
                <span>
                  <b className="font-medium">
                    {money(d.amountMinor, d.currency)}
                  </b>
                  <small className="block text-[12.5px] text-ink-muted">
                    {d.reason}
                    {d.order ? (
                      <>
                        {", "}
                        <Link
                          href={`/o/${orgSlug}/orders/${d.order.id}`}
                          className="underline underline-offset-[3px]"
                        >
                          {d.order.reference}
                        </Link>
                      </>
                    ) : null}
                  </small>
                </span>
                <span className="text-[13px] font-medium text-warning">
                  {d.evidenceDueBy
                    ? t("disputeDue", {
                        date: formatDate(
                          d.evidenceDueBy,
                          ctx.organization.timezone,
                          locale,
                        ),
                      })
                    : t(`dispute_${d.status}`)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
