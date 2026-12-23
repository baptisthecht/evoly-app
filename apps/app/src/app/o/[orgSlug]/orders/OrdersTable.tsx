"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { type ReactNode, useState, useTransition } from "react";
import { ToneBadge } from "@/components/orders/StatusBadges";
import type { BadgeTone } from "@/components/ui/Card";
import { DataTable, type TableColumn } from "@/components/ui/DataTable";
import { resendManyAction } from "./actions";

export interface OrderRow {
  id: string;
  kind: "order" | "network";
  name: string;
  email: string;
  event: string;
  reference: string;
  channel: string;
  statusLabel: string;
  statusTone: BadgeTone;
  extra: { label: string; tone: BadgeTone }[];
  tickets: number;
  total: string;
  totalMinor: number;
  /** « 18,00 € remboursés », sous le montant. */
  refunded: string | null;
  /** « aujourd'hui », « hier », « 5 nov. » */
  day: string;
  time: string;
  dateAt: number;
  href: string | null;
}

/**
 * Commandes (nouvelle charte, maquette UIUX/appli-charte, « Commandes ») : la commande et sa date, l'acheteur et
 * l'événement, les billets, le montant (et ce qui est remboursé), le canal, le statut en badges A ; les cases à cocher
 * ouvrent la barre des actions groupées. Commandes Evoly et billets des réseaux dans un seul tableau, filtré par le
 * canal ; une commande Evoly ouvre sa fiche. Au téléphone (maquette « Commandes », cadre du téléphone, « .m-orders ») :
 * le nom et, en haut à droite, le montant seul ; « référence, date » dessous, puis le statut ; ni billets ni canal.
 */
export function OrdersTable({
  rows,
  footer,
  caption,
  orgSlug,
  canManage,
  showEvent = true,
}: {
  rows: OrderRow[];
  footer?: ReactNode;
  caption: string;
  orgSlug: string;
  /** L'événement sous le nom (masqué dans l'onglet Participants d'un événement). */
  showEvent?: boolean;
  /** Renvoyer les billets, rembourser (droit de gérer les commandes). */
  canManage: boolean;
}) {
  const t = useTranslations("ordersAdmin");
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const columns: TableColumn<OrderRow>[] = [
    {
      key: "reference",
      header: t("tableOrder"),
      sortable: true,
      mobile: "subtitle",
      // trier par commande, c'est trier par date (les références ne suivent pas l'ordre)
      sortValue: (o) => o.dateAt,
      cell: (o) => (
        <>
          <b className="font-medium whitespace-nowrap max-md:font-normal md:block">
            {o.reference}
          </b>
          {o.day ? (
            <>
              <span className="md:hidden">, </span>
              <span className="whitespace-nowrap text-ink-soft md:block">
                {o.day}, {o.time}
              </span>
            </>
          ) : null}
        </>
      ),
    },
    {
      key: "name",
      header: t("tableBuyer"),
      sortable: true,
      mobile: "title",
      cell: (o) => (
        <>
          <b className="block font-medium">{o.name}</b>
          {/* l'événement sous le nom ; dans un événement, le tarif et la place d'un billet de réseau */}
          {(showEvent || o.kind === "network") && o.event ? (
            <span className="block whitespace-nowrap text-ink-soft max-md:hidden">
              {o.event}
            </span>
          ) : null}
        </>
      ),
    },
    {
      key: "tickets",
      header: t("tableTickets"),
      sortable: true,
      align: "right",
      mobile: "hidden",
    },
    {
      key: "total",
      header: t("tableTotal"),
      sortable: true,
      align: "right",
      mobile: "titleEnd",
      sortValue: (o) => o.totalMinor,
      cell: (o) => (
        <>
          <span className="block whitespace-nowrap">{o.total}</span>
          {/* au téléphone, le montant seul (maquette) ; le remboursement se lit sur la fiche */}
          {o.refunded ? (
            <span className="block whitespace-nowrap text-ink-soft max-md:hidden">
              {o.refunded}
            </span>
          ) : null}
        </>
      ),
    },
    {
      key: "channel",
      header: t("tableChannel"),
      sortable: true,
      mobile: "hidden",
      className: "whitespace-nowrap",
    },
    {
      key: "status",
      header: t("tableStatus"),
      mobile: "badge",
      sortValue: (o) => o.statusLabel,
      cell: (o) => (
        <span className="inline-flex flex-wrap gap-1.5">
          <ToneBadge tone={o.statusTone}>{o.statusLabel}</ToneBadge>
          {o.extra.map((x) => (
            <ToneBadge key={x.label} tone={x.tone}>
              {x.label}
            </ToneBadge>
          ))}
        </span>
      ),
    },
  ];
  return (
    <DataTable
      rows={rows}
      columns={columns}
      getRowId={(o) => `${o.kind}-${o.id}`}
      rowHref={(o) => o.href}
      caption={caption}
      mobileLines
      selectable={canManage}
      selectedLabel={(count) => notice ?? t("selectedCount", { count })}
      bulkActions={(ids) => {
        const orders = ids
          .filter((id) => id.startsWith("order-"))
          .map((id) => id.slice("order-".length));
        const bulk =
          "inline-flex h-[30px] items-center rounded-[8px] border border-sidebar-raised bg-sidebar-raised px-[13px] leading-[normal] font-medium text-white hover:brightness-125 disabled:opacity-50";
        return (
          <>
            <button
              type="button"
              className={bulk}
              disabled={pending || orders.length === 0}
              onClick={() =>
                start(async () => {
                  const r = await resendManyAction(orgSlug, orders);
                  if (r?.ok) {
                    setNotice(t("resentMany", { count: r.data }));
                    setTimeout(() => setNotice(null), 3000);
                  }
                })
              }
            >
              {t("resend")}
            </button>
            {/* un remboursement se décide billet par billet : il s'ouvre sur la fiche de la commande choisie */}
            {orders.length === 1 ? (
              <Link
                href={`/o/${orgSlug}/orders/${orders[0]}#rembourser`}
                className={bulk}
              >
                {t(
                  rows.find((r) => r.id === orders[0])?.totalMinor === 0
                    ? "freeCancel"
                    : "refundSelected",
                )}
              </Link>
            ) : null}
          </>
        );
      }}
      defaultSort={{ key: "reference", dir: "desc" }}
      // sans aucune commande, la liste montre l'état vide de la maquette (OrdersView) ; ici, une recherche sans résultat
      emptyState={{
        title: t("emptyFilteredTitle"),
        description: t("emptyFilteredBody"),
      }}
      footer={footer}
    />
  );
}
