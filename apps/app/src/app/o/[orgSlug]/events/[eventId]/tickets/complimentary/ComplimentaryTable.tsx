"use client";

import { useTranslations } from "next-intl";
import { BarActions } from "@/components/shell/EventTabs";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Card";
import { DataTable, type TableColumn } from "@/components/ui/DataTable";
import { Dialog } from "@/components/ui/Dialog";
import { ComplimentaryForm } from "../ComplimentaryForm";
import { PlusIcon } from "@/components/ui/icons";

export interface ComplimentaryRow {
  id: string;
  name: string;
  email: string;
  types: string;
  tickets: number;
  entered: number;
  sent: string;
  sentAt: number;
  href: string;
}

/** Billetterie, billets offerts : le tableau des invitations, et « Offrir des billets » dans une fenêtre. */
export function ComplimentaryTable({
  rows,
  orgSlug,
  eventId,
  ticketTypes,
  manage,
}: {
  rows: ComplimentaryRow[];
  orgSlug: string;
  eventId: string;
  ticketTypes: { id: string; name: string }[];
  manage: boolean;
}) {
  const t = useTranslations("complimentary");
  const [open, setOpen] = useState(false);
  const columns: TableColumn<ComplimentaryRow>[] = [
    {
      key: "name",
      header: t("tableGuest"),
      sortable: true,
      mobile: "title",
      cell: (r) => (
        <span className="grid min-w-0">
          <span className="truncate font-medium">{r.name}</span>
          <span className="truncate text-[0.875rem] text-ink-soft">
            {r.email}
          </span>
        </span>
      ),
    },
    {
      key: "types",
      header: t("tableTypes"),
      mobile: "subtitle",
      cell: (r) => <span className="line-clamp-2">{r.types}</span>,
    },
    {
      key: "tickets",
      header: t("tableTickets"),
      sortable: true,
      align: "right",
      width: "6rem",
    },
    {
      key: "entered",
      header: t("tableEntered"),
      sortable: true,
      mobile: "badge",
      cell: (r) =>
        r.entered >= r.tickets ? (
          <Badge tone="success" icon="s-ok">
            {t("allIn")}
          </Badge>
        ) : r.entered > 0 ? (
          <Badge tone="info" dot>
            {t("someIn", { count: r.entered, total: r.tickets })}
          </Badge>
        ) : (
          <Badge>{t("notYet")}</Badge>
        ),
    },
    {
      key: "sent",
      header: t("tableSent"),
      sortable: true,
      align: "right",
      sortValue: (r) => r.sentAt,
      cell: (r) => <span className="text-ink-muted">{r.sent}</span>,
    },
  ];
  return (
    // refonte A3 (maquette « Tarifs ») : le bouton de la page à droite des onglets en boutons (BarActions), puis le tableau
    <>
      {manage ? (
        <BarActions>
          {/* maquette « Tarifs » : le bouton secondaire, « Copier le lien » est le principal */}
          <Button
            type="button"
            variant="secondary"
            onClick={() => setOpen(true)}
          >
            <PlusIcon />
            {t("new")}
          </Button>
          <Dialog
            open={open}
            onClose={() => setOpen(false)}
            title={t("new")}
            size="lg"
          >
            <ComplimentaryForm
              orgSlug={orgSlug}
              eventId={eventId}
              ticketTypes={ticketTypes}
              onDone={() => setOpen(false)}
            />
          </Dialog>
        </BarActions>
      ) : null}
      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(r) => r.id}
        rowHref={(r) => r.href}
        caption={t("tableCaption")}
        defaultSort={{ key: "sent", dir: "desc" }}
        emptyState={{
          title: t("emptyTitle"),
          description: t("emptyBody"),
          icon: "i-mail",
        }}
      />
    </>
  );
}
