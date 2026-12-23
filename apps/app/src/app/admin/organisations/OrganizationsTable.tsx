"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/Card";
import { DataTable, type TableColumn } from "@/components/ui/DataTable";
import { OrgMark } from "../ui";

export interface OrganizationRow {
  id: string;
  name: string;
  slug: string;
  color: string | null;
  active: boolean;
  partner: boolean;
  mollieLinked: boolean;
  events: number;
  sales: string;
  salesMinor: number;
  created: string;
  createdAt: number;
}

/** Back-office : toutes les organisations, triables et filtrables ; chaque ligne ouvre la fiche (section 9.24). */
export function OrganizationsTable({ rows }: { rows: OrganizationRow[] }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLocaleLowerCase("fr");
  const shown = q
    ? rows.filter(
        (r) =>
          r.name.toLocaleLowerCase("fr").includes(q) ||
          r.slug.toLocaleLowerCase("fr").includes(q),
      )
    : rows;
  const columns: TableColumn<OrganizationRow>[] = [
    {
      key: "name",
      header: "Organisation",
      sortable: true,
      mobile: "title",
      cell: (r) => (
        <span className="flex min-w-0 items-center gap-3">
          <OrgMark name={r.name} color={r.color} />
          <span className="grid min-w-0">
            <span className="truncate font-medium">{r.name}</span>
            <span className="truncate text-sm text-ink-soft">{r.slug}</span>
          </span>
        </span>
      ),
    },
    {
      key: "status",
      header: "Statut",
      mobile: "badge",
      sortValue: (r) => (r.active ? 0 : 1),
      cell: (r) => (
        <Badge tone={r.active ? "success" : "danger"} dot>
          {r.active ? "Active" : "Suspendue"}
        </Badge>
      ),
    },
    {
      key: "partner",
      header: "Offre",
      sortValue: (r) => (r.partner ? 0 : 1),
      cell: (r) => (r.partner ? "Partenaire" : "Formule gratuite"),
    },
    {
      key: "mollie",
      header: "Mollie",
      sortValue: (r) => (r.mollieLinked ? 0 : 1),
      cell: (r) => (r.mollieLinked ? "Relié" : "Non relié"),
    },
    {
      key: "events",
      header: "Événements",
      sortable: true,
      align: "right",
      cell: (r) => <span className="tabular-nums">{r.events}</span>,
    },
    {
      key: "sales",
      header: "Ventes (30 j)",
      sortable: true,
      align: "right",
      sortValue: (r) => r.salesMinor,
      cell: (r) => (
        <span className="whitespace-nowrap tabular-nums">{r.sales}</span>
      ),
    },
    {
      key: "created",
      header: "Créée le",
      sortable: true,
      align: "right",
      sortValue: (r) => r.createdAt,
      cell: (r) => (
        <span className="whitespace-nowrap text-ink-soft">{r.created}</span>
      ),
    },
  ];
  return (
    <DataTable
      rows={shown}
      columns={columns}
      getRowId={(r) => r.id}
      rowHref={(r) => `/admin/organisations/${r.id}`}
      caption="Organisations"
      defaultSort={{ key: "created", dir: "desc" }}
      search={{
        value: query,
        onChange: setQuery,
        placeholder: "Nom ou adresse de l’organisation",
      }}
      emptyState={{
        title: q ? "Aucune organisation trouvée" : "Aucune organisation",
      }}
    />
  );
}
