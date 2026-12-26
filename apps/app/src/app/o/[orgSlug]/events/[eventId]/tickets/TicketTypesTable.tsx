"use client";

import type { FeeTerms } from "@evoly/core";
import { formatMoney, type Locale } from "@evoly/i18n";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Badge, type BadgeTone } from "@/components/ui/Card";
import { DataTable, type TableColumn } from "@/components/ui/DataTable";
import { Dialog } from "@/components/ui/Dialog";
import { SUP } from "@/components/ui/DateTimeField";
import { Gauge } from "@/components/ui/Gauge";
import { Picto } from "@/components/ui/Picto";
import { TicketTypeEditPanel, type TicketTypeRow } from "./TicketTypeEditor";

/** « 15 octobre », « 1er décembre » (le premier du mois en ordinal, en français), comme la maquette. */
const dayMonth = (local: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" })
    .formatToParts(new Date(local))
    .map((p) =>
      p.type === "day" && locale === "fr" && p.value === "1" ? "1er" : p.value,
    )
    .join("");
/** Le jour seul (« 1er », « 16 »), pour une période dans un même mois. */
const dayOnly = (local: string, locale: string) => {
  const d = String(new Date(local).getDate());
  return locale === "fr" && d === "1" ? "1er" : d;
};
/** « 1er au 15 oct. » dans le même mois, « 16 oct. au 21 nov. » sinon (maquette). */
const sameMonth = (a: string, b: string) => a.slice(0, 7) === b.slice(0, 7);

/**
 * Billetterie, tarifs (nouvelle charte, UIUX/appli-charte « Tarifs ») : le tableau dans l'ordre de la billetterie ; le nom
 * et les places, le prix, les ventes sur leur jauge fine (verte au complet), la période de vente, le statut (« Épuisé »
 * avec sa pastille pleine), puis le bouton « ··· ». Un clic sur le nom, la ligne ou « ··· » ouvre le tarif dans une
 * fenêtre (paliers, ordre, pause et archivage compris).
 */
export function TicketTypesTable({
  rows,
  orgSlug,
  eventId,
  terms,
  currency,
  tiersEnabled,
  tiersLocked,
  manage,
  draft = false,
}: {
  rows: TicketTypeRow[];
  orgSlug: string;
  eventId: string;
  terms: FeeTerms;
  currency: string;
  tiersEnabled: boolean;
  tiersLocked: boolean;
  manage: boolean;
  /** L'événement est encore un brouillon : rien n'est en vente. */
  draft?: boolean;
}) {
  const t = useTranslations("tickets");
  const td = useTranslations("dashboard");
  const locale = useLocale() as Locale;
  const [editing, setEditing] = useState<string | null>(null);
  const current = rows.find((r) => r.id === editing) ?? null;
  const full = (r: TicketTypeRow) =>
    !!r.quantity && r.quantitySold >= Number(r.quantity);
  const status = (
    r: TicketTypeRow,
  ): { label: string; tone: BadgeTone; soldOut?: boolean } =>
    // maquette : un tarif complet (vendu jusqu'au bout ou marqué complet) est « Épuisé », avec la pastille pleine
    r.status === "SOLD_OUT" || (r.status === "ACTIVE" && full(r))
      ? { label: t("tableSoldOut"), tone: "success", soldOut: true }
      : draft && r.status === "ACTIVE"
        ? { label: td("notOnSale"), tone: "neutral" }
        : {
            label: t(`status_${r.status}`),
            tone:
              r.status === "ACTIVE"
                ? "success"
                : r.status === "PAUSED"
                  ? "warning"
                  : "neutral",
          };
  const window = (r: TicketTypeRow) => {
    const a = r.salesStartLocal;
    const b = r.salesEndLocal;
    if (a && b)
      return t("windowRange", {
        from: sameMonth(a, b) ? dayOnly(a, locale) : dayMonth(a, locale),
        to: dayMonth(b, locale),
      });
    if (a) return t("windowFrom", { from: dayMonth(a, locale) });
    if (b) return t("windowUntil", { to: dayMonth(b, locale) });
    return t("tableAlways");
  };
  const columns: TableColumn<TicketTypeRow>[] = [
    {
      key: "name",
      header: t("tableTicketType"),
      mobile: "title",
      cell: (r) => (
        <>
          <span className="font-medium">{r.name}</span>
          {r.visibility !== "VISIBLE" ? (
            <>
              {" "}
              <Badge>{t(`visibility_${r.visibility}`)}</Badge>
            </>
          ) : null}
          <span className="block font-normal text-ink-soft">
            {[
              r.quantity
                ? t("places", { count: Number(r.quantity) })
                : t("unlimited"),
              r.description || null,
            ]
              .filter(Boolean)
              .join(", ")}
          </span>
        </>
      ),
    },
    {
      key: "price",
      header: t("tablePrice"),
      align: "right",
      className: "whitespace-nowrap",
      cell: (r) =>
        r.priceMinor === 0
          ? t("free")
          : formatMoney(r.priceMinor, currency, locale),
    },
    {
      key: "sold",
      header: t("tableSold"),
      // maquette (« .gcell ») : « 120 sur 120 », puis la jauge fine 8 px plus bas, sur 13rem au moins dans le tableau ; au
      // téléphone, la largeur de sa moitié de fiche (sinon la jauge sortait de l'écran)
      cell: (r) =>
        r.quantity ? (
          <div className="grid gap-2 md:min-w-[13rem]">
            <span>
              {t("soldOf", { sold: r.quantitySold, total: Number(r.quantity) })}
            </span>
            <Gauge
              thin
              ratio={r.quantitySold / Math.max(1, Number(r.quantity))}
              tone={full(r) ? "success" : "ink"}
            />
          </div>
        ) : (
          <span>{r.quantitySold}</span>
        ),
    },
    {
      key: "window",
      header: t("tableWindow"),
      className: "whitespace-nowrap",
      // « 1er » avec « er » en exposant, comme la maquette
      cell: (r) =>
        window(r)
          .split(/(?<=\b1)(er)\b/)
          .map((part, i) =>
            i % 2 ? (
              <sup key={i} className={SUP}>
                {part}
              </sup>
            ) : (
              part
            ),
          ),
    },
    {
      key: "status",
      header: t("tableStatus"),
      mobile: "badge",
      cell: (r) => {
        const s = status(r);
        return s.soldOut ? (
          <Badge tone={s.tone} icon="s-ok">
            {s.label}
          </Badge>
        ) : (
          <Badge tone={s.tone} dot>
            {s.label}
          </Badge>
        );
      },
    },
    ...(manage
      ? [
          {
            key: "actions",
            header: <span className="sr-only">{t("actionsColumn")}</span>,
            width: "3.125rem",
            mobile: "hidden" as const,
            className: "md:pl-0",
            // maquette : le bouton discret « ··· » de 34 px ; il ouvre la fenêtre du tarif, où sont ses actions
            cell: (r: TicketTypeRow) => (
              <button
                type="button"
                onClick={() => setEditing(r.id)}
                aria-label={t("rowActions", { name: r.name })}
                className="evoly-corner grid size-[var(--h-s)] place-items-center rounded-[var(--btn-r-sm)] text-ink transition-colors duration-[var(--motion-base)] hover:bg-[var(--wash)] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[var(--focus-ring)]"
              >
                <Picto name="i-more" className="size-5" />
              </button>
            ),
          },
        ]
      : []),
  ];
  return (
    <>
      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(r) => r.id}
        onRowClick={manage ? (r) => setEditing(r.id) : undefined}
        caption={t("tableCaption")}
        emptyState={{
          title: t("emptyTitle"),
          description: t("emptyBody"),
          icon: "i-ticket",
        }}
      />
      <Dialog
        open={!!current}
        onClose={() => setEditing(null)}
        title={current?.name ?? t("edit")}
      >
        {current ? (
          <TicketTypeEditPanel
            orgSlug={orgSlug}
            eventId={eventId}
            row={current}
            terms={terms}
            tiersEnabled={tiersEnabled}
            tiersLocked={tiersLocked}
            onDone={() => setEditing(null)}
            position={{
              first: rows.indexOf(current) === 0,
              last: rows.indexOf(current) === rows.length - 1,
            }}
          />
        ) : null}
      </Dialog>
    </>
  );
}
