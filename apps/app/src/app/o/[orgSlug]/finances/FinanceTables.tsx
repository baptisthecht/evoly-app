import { formatDate, type Locale } from "@evoly/i18n";
import Link from "next/link";
import { cn } from "@/components/ui/cn";
import { DateLeaf } from "@/components/ui/SalesGauge";

export interface FinanceEventRow {
  id: string;
  title: string;
  /** « en vente », « terminé », « gratuit » : sous le titre. */
  state: string;
  startsAt: Date | null;
  timezone: string;
  /** Événement gratuit : un tiret dans chaque colonne de montant. */
  free: boolean;
  tickets: number;
  gross: string;
  refunded: string;
  refundedMinor: number;
  net: string;
  href: string;
}

export interface FinanceOptionRow {
  id: string;
  name: string;
  eventTitle: string;
  sold: number;
  redeemed: number;
  amount: string;
}

// nouvelle charte (maquette UIUX/appli-charte, « .table ») : texte de 14 px, en-têtes de 40 px en graisse 500 grise,
// lignes de 56 px au moins, cellules de 8 px sur 16 px, un filet sous chaque ligne, le survol discret ; les nombres à
// droite, en chiffres de même largeur ; la ligne du total sous un filet plus marqué, en graisse 500
const table = "w-full border-collapse text-[0.875rem] leading-[1.4]";
const thBase =
  "h-10 border-b border-line px-4 font-medium whitespace-nowrap text-ink-soft";
const thLeft = `${thBase} text-left`;
const thRight = `${thBase} text-right`;
const td = "h-14 border-b border-line px-4 py-2 align-middle";
const num = cn(td, "text-right whitespace-nowrap tabular-nums");
const row =
  "transition-colors duration-[var(--motion-base)] hover:bg-[var(--row-hover)]";
const totalRow = "font-medium [&>td]:border-t [&>td]:border-t-line-strong";

/** Un montant retiré, avec un vrai signe moins ; nul, « 0,00 € ». */
const minus = (value: string, minor: number) =>
  minor ? `\u2212${value}` : value;

/**
 * Finances, par événement (maquette « Finances ») : la feuille de calendrier, le titre et l'état, les billets, les
 * ventes, les remboursements, le total en graisse 500 ; un événement gratuit a un tiret dans les montants ; la dernière
 * ligne fait le total de la période.
 */
export function FinanceEventsTable({
  rows,
  total,
  labels,
  locale,
}: {
  rows: FinanceEventRow[];
  total: {
    label: string;
    tickets: number;
    gross: string;
    refunded: string;
    refundedMinor: number;
    net: string;
  };
  labels: {
    caption: string;
    event: string;
    tickets: string;
    gross: string;
    refunded: string;
    net: string;
  };
  locale: Locale;
}) {
  return (
    <div className="overflow-x-auto">
      <table aria-label={labels.caption} className={cn(table, "min-w-[44rem]")}>
        <thead>
          <tr>
            <th scope="col" className={thLeft}>
              {labels.event}
            </th>
            <th scope="col" className={thRight}>
              {labels.tickets}
            </th>
            <th scope="col" className={thRight}>
              {labels.gross}
            </th>
            <th scope="col" className={thRight}>
              {labels.refunded}
            </th>
            <th scope="col" className={thRight}>
              {labels.net}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={row}>
              {/* « .evcell » : la feuille (cachée aux lecteurs d'écran, qui lisent la date), le titre et l'état */}
              <td className={td}>
                <Link href={r.href} className="flex min-w-0 items-center gap-3">
                  {r.startsAt ? (
                    <>
                      <DateLeaf
                        date={r.startsAt}
                        timezone={r.timezone}
                        locale={locale}
                      />
                      <span className="sr-only">
                        {formatDate(r.startsAt, r.timezone, locale)}
                      </span>
                    </>
                  ) : null}
                  <span className="min-w-0">
                    <b className="block font-medium">{r.title}</b>
                    <span className="block text-ink-soft">{r.state}</span>
                  </span>
                </Link>
              </td>
              <td className={num}>{r.tickets}</td>
              <td className={num}>{r.free ? "-" : r.gross}</td>
              <td className={num}>
                {r.free ? "-" : minus(r.refunded, r.refundedMinor)}
              </td>
              <td className={cn(num, !r.free && "font-medium")}>
                {r.free ? "-" : r.net}
              </td>
            </tr>
          ))}
          <tr className={totalRow}>
            <td className={td}>{total.label}</td>
            <td className={num}>{total.tickets}</td>
            <td className={num}>{total.gross}</td>
            <td className={num}>
              {minus(total.refunded, total.refundedMinor)}
            </td>
            <td className={num}>{total.net}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/**
 * Les options vendues (hors maquette, au dessin du tableau par événement) : le nom de l'option en tête de sa ligne
 * (lecteurs d'écran), l'événement, les quantités vendues et servies, le montant ; la dernière ligne fait le total.
 */
export function FinanceOptionsTable({
  rows,
  total,
  labels,
}: {
  rows: FinanceOptionRow[];
  total: { label: string; sold: number; redeemed: number; amount: string };
  labels: {
    option: string;
    event: string;
    sold: string;
    redeemed: string;
    amount: string;
  };
}) {
  return (
    <div className="overflow-x-auto">
      <table className={cn(table, "min-w-[36rem]")}>
        <thead>
          <tr>
            <th scope="col" className={thLeft}>
              {labels.option}
            </th>
            <th scope="col" className={thLeft}>
              {labels.event}
            </th>
            <th scope="col" className={thRight}>
              {labels.sold}
            </th>
            <th scope="col" className={thRight}>
              {labels.redeemed}
            </th>
            <th scope="col" className={thRight}>
              {labels.amount}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={row}>
              <th scope="row" className={cn(td, "text-left font-medium")}>
                {r.name}
              </th>
              <td className={td}>{r.eventTitle}</td>
              <td className={num}>{r.sold}</td>
              <td className={num}>{r.redeemed}</td>
              <td className={num}>{r.amount}</td>
            </tr>
          ))}
          <tr className={totalRow}>
            <td colSpan={2} className={td}>
              {total.label}
            </td>
            <td className={num}>{total.sold}</td>
            <td className={num}>{total.redeemed}</td>
            <td className={num}>{total.amount}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
