import type { SalesPaceResult } from "@evoly/core";
import {
  formatDayMonth,
  formatMoney,
  formatTime,
  type Locale,
} from "@evoly/i18n";
import Link from "next/link";
import type { CSSProperties } from "react";
import { getTranslations } from "next-intl/server";
import { EventStatusBadge } from "@/components/events/StatusBadge";
import { cn } from "@/components/ui/cn";
import { DateLeaf, SalesGauge } from "@/components/ui/SalesGauge";
import { EventRowMenu } from "./EventRowMenu";

export interface EventsTableRow {
  id: string;
  title: string;
  status: Parameters<typeof EventStatusBadge>[0]["status"];
  currency: string;
  collectedMinor: number;
  startsAt: Date;
  salesStartAt: Date | null;
  timezone: string;
  /** Lieu et ville ; vide : « Lieu à préciser ». */
  place: string;
  sold: number;
  capacity: number | null;
  pace: SalesPaceResult;
  /** Tous les tarifs sont gratuits : « Gratuit » à la place de l'encaissé. */
  free?: boolean;
  /** Billets scannés à l'entrée (événements passés). */
  entries?: number;
  /** Adresse publique, pour « Copier le lien » du menu. */
  url?: string;
}

const dayOf = (d: Date, tz: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
const daysBetween = (d: Date, tz: string) =>
  Math.round(
    (Date.parse(dayOf(d, tz)) - Date.parse(dayOf(new Date(), tz))) / 86_400_000,
  );

// nouvelle charte (maquette UIUX/appli-charte, « .table ») : en-têtes de 40 px en 14 px gris (graisse 500), lignes de
// 56 px au moins, 16 px de marge de côté, un filet sous chaque ligne, le gris au survol
const th =
  "h-10 border-b border-line px-4 text-left font-medium whitespace-nowrap text-ink-soft";
const td = "h-14 border-b border-line px-4 py-2 align-middle";

/**
 * Tableau des événements (nouvelle charte, maquette UIUX/appli-charte, « Accueil ») : feuille de calendrier, date
 * relative, jauge du rythme, encaissé, statut et menu. Les événements passés montrent leur bilan (vendus, entrées) à la
 * place de la jauge ; sans en-tête quand ils suivent la liste à venir.
 */
export async function EventsTable({
  events,
  base,
  locale,
  money,
  past = false,
  head = true,
  withTime = true,
  menu = false,
  canDuplicate = false,
  salesWidth,
}: {
  events: EventsTableRow[];
  base: string;
  locale: Locale;
  money: boolean;
  past?: boolean;
  /** Ligne des titres de colonnes (absente sous « Récemment passés »). */
  head?: boolean;
  /** L'heure après le jour de la semaine (« samedi, 20:00 »). */
  withTime?: boolean;
  /** Le menu « ⋯ » de chaque ligne (page Événements). */
  menu?: boolean;
  /** « Dupliquer » dans le menu (droit de créer un événement). */
  canDuplicate?: boolean;
  /** Largeur fixe de la colonne des ventes, pour aligner deux tableaux qui se suivent (sinon, selon le contenu). */
  salesWidth?: number;
}) {
  const [t, te, tn] = await Promise.all([
    getTranslations("dashboard"),
    getTranslations("events"),
    getTranslations("nav"),
  ]);
  const now = Date.now();
  return (
    <div className="overflow-x-auto">
      {/* sur téléphone (maquette « Sur téléphone ») : l'événement et ses ventes seulement ; la feuille dit déjà la date */}
      <table className="w-full border-collapse text-[0.875rem] leading-[1.4] sm:min-w-[44rem]">
        {head ? (
          <thead>
            <tr>
              <th scope="col" className={th}>
                {t("colEvent")}
              </th>
              <th scope="col" className={cn(th, "max-sm:hidden")}>
                {t("colDate")}
              </th>
              <th
                scope="col"
                className={cn(
                  th,
                  salesWidth != null && "sm:w-[var(--sales-w)]",
                )}
                style={
                  salesWidth
                    ? ({ "--sales-w": `${salesWidth}px` } as CSSProperties)
                    : undefined
                }
              >
                {t("colSales")}
              </th>
              {money ? (
                <th scope="col" className={cn(th, "text-right max-sm:hidden")}>
                  {t("colCollected")}
                </th>
              ) : null}
              <th scope="col" className={cn(th, "max-sm:hidden")}>
                {t("colStatus")}
              </th>
              {menu ? (
                <th scope="col" className={cn(th, "max-sm:hidden")}>
                  <span className="sr-only">{te("actionsTitle")}</span>
                </th>
              ) : null}
            </tr>
          </thead>
        ) : null}
        <tbody>
          {events.map((e) => {
            const days = daysBetween(e.startsAt, e.timezone);
            const draft = e.status === "DRAFT";
            const scheduled =
              e.status === "PUBLISHED" &&
              !!e.salesStartAt &&
              e.salesStartAt.getTime() > now;
            const weekday = new Intl.DateTimeFormat(locale, {
              timeZone: e.timezone,
              weekday: "long",
            }).format(e.startsAt);
            const leaf = formatDayMonth(e.startsAt, e.timezone, locale);
            const sold =
              e.capacity != null
                ? e.sold >= e.capacity
                  ? te("pastSoldOut", { sold: e.sold, total: e.capacity })
                  : te("pastSoldOf", { sold: e.sold, total: e.capacity })
                : te("soldCount", { sold: e.sold });
            return (
              <tr
                key={e.id}
                className="transition-colors duration-[var(--motion-base)] hover:bg-[var(--row-hover)]"
              >
                <td className={td}>
                  <Link
                    href={`${base}/events/${e.id}`}
                    className="flex min-w-0 items-center gap-3"
                  >
                    <DateLeaf
                      date={e.startsAt}
                      timezone={e.timezone}
                      locale={locale}
                      draft={draft}
                    />
                    {/* la feuille est cachée aux lecteurs d'écran : la date, dite une fois (« .sr » de la maquette) */}
                    <span className="sr-only">{`${leaf.day} ${leaf.month}`}</span>
                    {/* comme la maquette (« .evcell ») : le titre en graisse 500, le lieu dessous en gris */}
                    <span className="min-w-0">
                      <b className="block font-medium">{e.title}</b>
                      <span className="block text-ink-soft">
                        {e.place || te("placeTbd")}
                      </span>
                      {/* sur téléphone, la colonne Statut est masquée (écran sans maquette) : la pastille sous le lieu,
                          pour qu'un brouillon, un événement programmé ou annulé se voie dans la liste */}
                      <span className="mt-1 block sm:hidden">
                        <EventStatusBadge
                          status={e.status}
                          salesStartAt={e.salesStartAt}
                        />
                      </span>
                    </span>
                  </Link>
                </td>
                {past ? (
                  <td className={cn(td, "max-sm:hidden")}>
                    <span className="whitespace-nowrap text-ink-soft">
                      {t("daysAgo", { count: -days })}
                    </span>
                  </td>
                ) : (
                  <td className={cn(td, "whitespace-nowrap max-sm:hidden")}>
                    <b className="block font-medium">
                      {days >= 0
                        ? t("inDays", { count: days })
                        : t("daysAgo", { count: -days })}
                    </b>
                    <span className="block text-ink-soft">
                      {withTime && !draft
                        ? `${weekday}, ${formatTime(e.startsAt, e.timezone, locale)}`
                        : weekday}
                    </span>
                  </td>
                )}
                <td
                  className={cn(
                    td,
                    "tabular-nums",
                    past &&
                      !head &&
                      salesWidth != null &&
                      "sm:w-[var(--sales-w)]",
                  )}
                  style={
                    past && !head && salesWidth
                      ? ({ "--sales-w": `${salesWidth}px` } as CSSProperties)
                      : undefined
                  }
                >
                  {draft ? (
                    <span className="text-ink-soft">{t("notOnSale")}</span>
                  ) : past ? (
                    <>
                      {sold}
                      {e.entries != null ? (
                        <>
                          ,{" "}
                          <b className="inline font-medium">
                            {te("entriesCount", { count: e.entries })}
                          </b>
                        </>
                      ) : null}
                    </>
                  ) : (
                    <SalesGauge
                      sold={e.sold}
                      capacity={e.capacity}
                      pace={e.pace}
                      timezone={e.timezone}
                      locale={locale}
                      opensAt={scheduled ? e.salesStartAt : null}
                      className="sm:min-w-[13rem]"
                    />
                  )}
                </td>
                {money ? (
                  <td
                    className={cn(
                      td,
                      "text-right whitespace-nowrap tabular-nums max-sm:hidden",
                    )}
                  >
                    {draft || scheduled
                      ? "-"
                      : e.free
                        ? t("free")
                        : formatMoney(e.collectedMinor, e.currency, locale)}
                  </td>
                ) : null}
                <td className={cn(td, "max-sm:hidden")}>
                  <EventStatusBadge
                    status={e.status}
                    salesStartAt={e.salesStartAt}
                  />
                </td>
                {menu ? (
                  <td className={cn(td, "max-sm:hidden")}>
                    <EventRowMenu
                      base={base}
                      eventId={e.id}
                      title={e.title}
                      url={draft ? undefined : e.url}
                      labels={{
                        menu: te("rowActions", { title: e.title }),
                        open: te("open"),
                        preview: tn("previewPage"),
                        copy: tn("copyLink"),
                        copied: tn("linkCopied"),
                        duplicate: canDuplicate ? te("duplicate") : undefined,
                      }}
                    />
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
