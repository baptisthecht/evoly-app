import { formatMoney, INTL_LOCALE, type Locale } from "@evoly/i18n";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/Card";
import { SectionTitle } from "@/components/ui/Controls";
import { cn } from "@/components/ui/cn";
import { Gauge } from "@/components/ui/SalesGauge";
import type { eventOverview } from "@/server/eventOverview";

/*
 * Vue d'ensemble d'un événement (nouvelle charte, maquette UIUX/appli-charte « Bal folk des Rois ») : l'encart du rythme,
 * trois chiffres et les billets vendus par jour, puis les tarifs et les dernières commandes, en listes à filets
 * (« .rows ») ; le petit graphique de l'accueil (« .spark ») est ici aussi.
 */

type Overview = Awaited<ReturnType<typeof eventOverview>>;
type T = (key: string, values?: Record<string, string | number>) => string;

/**
 * Les billets vendus jour par jour (nouvelle charte, « .spark ») : des barres grises de 72 px au plus, celle
 * d'aujourd'hui en rose avec son chiffre au-dessus, à droite ; la colonne prend sa largeur.
 */
export function TicketsSpark({
  days,
  label,
}: {
  days: readonly { day: string; tickets: number }[];
  label: string;
}) {
  const max = Math.max(1, ...days.map((d) => d.tickets));
  return (
    <div
      role="img"
      aria-label={label}
      className="relative box-content flex h-[4.5rem] items-end gap-[3px] pt-4"
    >
      {days.map((d, i) => (
        <i
          key={d.day}
          className={cn(
            "min-h-[2px] min-w-1 flex-1 rounded-t-[2px]",
            i === days.length - 1
              ? "bg-[var(--chart-now)]"
              : "bg-[var(--chart-bar)]",
          )}
          style={{ height: `${(d.tickets / max) * 100}%` }}
        />
      ))}
      {/* le chiffre du jour, 4 px au-dessus de sa barre (les 16 px du haut laissent la place au plus haut) */}
      <b
        className="absolute right-0 text-[0.75rem] leading-none font-semibold tabular-nums"
        style={{
          bottom: `calc(4.5rem * ${(days.at(-1)?.tickets ?? 0) / max} + 4px)`,
        }}
      >
        {days.at(-1)?.tickets ?? 0}
      </b>
    </div>
  );
}

interface TierRow {
  id: string;
  name: string;
  description: string | null;
  priceMinor: number;
  quantity: number | null;
  quantitySold: number;
  salesEndAt: Date | null;
}

/** Le jour et le mois (« 5 janvier ») ; en français, le premier du mois en ordinal, « er » en exposant (maquette). */
function dayMonth(date: Date, timeZone: string, locale: Locale): ReactNode {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    timeZone,
    day: "numeric",
    month: "long",
  })
    .formatToParts(date)
    .map((p, i) =>
      p.type === "day" && locale === "fr" && p.value === "1" ? (
        <span key={i}>
          1<sup>er</sup>
        </span>
      ) : (
        p.value
      ),
    );
}

/** Une phrase traduite dont l'argument est un morceau de page (« jusqu'au 1er décembre »). */
function withNode(text: (v: string) => string, node: ReactNode): ReactNode {
  const mark = "\u0001";
  const [before, after = ""] = text(mark).split(mark);
  return (
    <>
      {before}
      {node}
      {after}
    </>
  );
}

/**
 * Les tarifs (« Tarifs » de la maquette, « .tier ») : le nom en 15 px (graisse 500), « Épuisé » avec sa pastille pleine,
 * le prix à droite ; la période ou la description, et les ventes, en 14 px gris ; une jauge fine (verte au complet).
 */
export function TiersTable({
  t,
  locale,
  currency,
  timezone,
  types,
  ticketsHref,
}: {
  t: T;
  locale: Locale;
  currency: string;
  timezone: string;
  types: TierRow[];
  ticketsHref: string | null;
}) {
  return (
    <section aria-labelledby="tiers-title" className="min-w-0">
      <SectionTitle
        id="tiers-title"
        title={t("tiersTitle")}
        link={
          ticketsHref
            ? { href: ticketsHref, label: t("manageTickets") }
            : undefined
        }
        className="max-md:[&>a]:hidden"
      />
      <ul role="list" className="border-t border-line text-[0.9375rem]">
        {types.map((tt) => {
          const full = tt.quantity !== null && tt.quantitySold >= tt.quantity;
          const sub = tt.description
            ? tt.description
            : tt.salesEndAt
              ? withNode(
                  (date) => t("untilDate", { date }),
                  dayMonth(tt.salesEndAt, timezone, locale),
                )
              : null;
          return (
            <li key={tt.id} className="grid gap-2 border-b border-line py-3">
              <div className="flex items-center justify-between gap-4">
                <span className="flex min-w-0 flex-wrap items-center gap-2">
                  <b className="font-medium">{tt.name}</b>
                  {full ? (
                    <Badge tone="success" icon="s-ok">
                      {t("soldOut")}
                    </Badge>
                  ) : null}
                </span>
                <span className="shrink-0 tabular-nums">
                  {tt.priceMinor === 0
                    ? t("free")
                    : formatMoney(tt.priceMinor, currency, locale)}
                </span>
              </div>
              <div className="flex flex-wrap justify-between gap-x-6 gap-y-1 text-[0.875rem] text-ink-soft">
                <span className="min-w-0">{sub}</span>
                <span className="ml-auto shrink-0 tabular-nums">
                  {tt.quantity !== null
                    ? t("soldOf", { sold: tt.quantitySold, total: tt.quantity })
                    : t("soldUnlimited", { sold: tt.quantitySold })}
                </span>
              </div>
              {tt.quantity !== null ? (
                <Gauge
                  thin
                  ratio={tt.quantitySold / Math.max(1, tt.quantity)}
                  tone={full ? "success" : "ink"}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * Les dernières commandes (« .ord ») : le nom en 15 px (graisse 500) et les billets avec leur tarif dessous, en gris ;
 * à droite, le montant (« Offert » pour une invitation) et quand. Chaque ligne mène à sa commande.
 */
export function RecentOrders({
  o,
  t,
  locale,
  ordersHref,
  orderBase,
  showAmounts,
}: {
  o: Overview;
  t: T;
  locale: Locale;
  ordersHref: string;
  /** Adresse des fiches de commande (« /o/club/orders »). */
  orderBase: string;
  showAmounts: boolean;
}) {
  const rtf = new Intl.RelativeTimeFormat(INTL_LOCALE[locale], {
    numeric: "auto",
    style: "short",
  });
  const ago = (d: Date) => {
    const m = Math.round((d.getTime() - Date.now()) / 60_000);
    if (Math.abs(m) < 60) return rtf.format(m, "minute");
    const h = Math.round(m / 60);
    if (Math.abs(h) < 24) return rtf.format(h, "hour");
    return rtf.format(Math.round(h / 24), "day");
  };
  return (
    <section aria-labelledby="recent-title" className="min-w-0">
      <SectionTitle
        id="recent-title"
        title={t("recentOrders")}
        // au téléphone, l'onglet « Participants » y mène déjà : le titre tient sur une ligne
        link={{ href: ordersHref, label: t("allOrders"), phone: false }}
      />
      {o.recent.length === 0 ? (
        <p className="border-y border-line py-3 text-[0.9375rem] text-ink-soft">
          {t("noOrders")}
        </p>
      ) : (
        <ul role="list" className="border-t border-line text-[0.9375rem]">
          {o.recent.slice(0, 3).map((r) => (
            <li key={r.id} className="border-b border-line">
              <Link
                href={`${orderBase}/${r.id}`}
                className="flex items-center gap-3 py-3 transition-colors duration-[var(--motion-base)] hover:bg-[var(--row-hover)]"
              >
                <span className="min-w-0 flex-1">
                  <b className="block font-medium">
                    {r.buyer || t("onsiteSale")}
                  </b>
                  <span className="block text-[0.875rem] text-ink-soft">
                    {r.complimentary
                      ? t("invitations", { count: r.tickets })
                      : r.ticketType
                        ? t("ticketsOfType", {
                            count: r.tickets,
                            type: r.ticketType,
                          })
                        : t("ticketsCount", { count: r.tickets })}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  {showAmounts ? (
                    <b className="block font-medium tabular-nums">
                      {r.complimentary
                        ? t("offered")
                        : formatMoney(r.totalMinor, r.currency, locale)}
                    </b>
                  ) : null}
                  <span className="block text-[0.875rem] text-ink-soft">
                    {ago(r.at)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
