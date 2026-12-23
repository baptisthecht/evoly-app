"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/Card";
import { DataTable, type TableColumn } from "@/components/ui/DataTable";
import { FilterSelect } from "@/components/ui/FilterSelect";

export interface AccountRow {
  id: string;
  name: string;
  email: string;
  verified: boolean;
  /** Membre de l'équipe Evoly. */
  staff: boolean;
  method: string;
  created: string;
  createdAt: number;
  seen: string | null;
  seenAt: number | null;
  organizations: { id: string; name: string }[];
}

const FILTERS = {
  tous: { label: "Tous les comptes", keep: () => true },
  sans: {
    label: "Sans organisation",
    keep: (r: AccountRow) => !r.organizations.length,
  },
  verifier: {
    label: "Adresse non vérifiée",
    keep: (r: AccountRow) => !r.verified,
  },
} as const;
type Filter = keyof typeof FILTERS;

const textLink =
  "underline decoration-[var(--line-strong)] decoration-1 underline-offset-[0.25em] hover:decoration-current";

/** Back-office : les personnes inscrites ; l'adresse ouvre un message, l'organisation sa fiche (RG-ADM-04). */
export function AccountsTable({ rows }: { rows: AccountRow[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("tous");
  const q = query.trim().toLocaleLowerCase("fr");
  const shown = rows.filter(
    (r) =>
      FILTERS[filter].keep(r) &&
      (!q ||
        [r.name, r.email, ...r.organizations.map((o) => o.name)].some((v) =>
          v.toLocaleLowerCase("fr").includes(q),
        )),
  );
  const columns: TableColumn<AccountRow>[] = [
    {
      key: "name",
      header: "Personne",
      sortable: true,
      mobile: "title",
      sortValue: (r) => (r.name || r.email).toLocaleLowerCase("fr"),
      cell: (r) => (
        <span className="grid min-w-0">
          <span className="truncate font-medium">
            {r.name || "Sans nom"}
            {r.staff ? (
              <span className="font-normal text-ink-soft"> · Équipe Evoly</span>
            ) : null}
          </span>
          <a
            href={`mailto:${r.email}`}
            className={`truncate text-sm text-ink-soft hover:text-ink ${textLink}`}
          >
            {r.email}
          </a>
        </span>
      ),
    },
    {
      key: "organizations",
      header: "Organisation",
      sortable: true,
      sortValue: (r) =>
        r.organizations.map((o) => o.name.toLocaleLowerCase("fr")).join(", "),
      cell: (r) =>
        r.organizations.length ? (
          <span className="flex min-w-0 flex-wrap gap-x-3 gap-y-1">
            {r.organizations.map((o) => (
              <Link
                key={o.id}
                href={`/admin/organisations/${o.id}`}
                className={`font-medium ${textLink}`}
              >
                {o.name}
              </Link>
            ))}
          </span>
        ) : (
          <Badge dot>Aucune</Badge>
        ),
    },
    {
      key: "method",
      header: "Inscription",
      sortable: true,
      cell: (r) => <span className="whitespace-nowrap">{r.method}</span>,
    },
    {
      key: "verified",
      header: "Adresse",
      sortValue: (r) => (r.verified ? 1 : 0),
      // seule l'exception prend un badge
      cell: (r) =>
        r.verified ? (
          <span className="text-ink-soft">Vérifiée</span>
        ) : (
          <Badge tone="warning">Non vérifiée</Badge>
        ),
    },
    {
      key: "seen",
      header: "Dernière visite",
      sortable: true,
      align: "right",
      sortValue: (r) => r.seenAt,
      cell: (r) => (
        <span className="whitespace-nowrap text-ink-soft">
          {r.seen ?? "Inconnue"}
        </span>
      ),
    },
    {
      key: "created",
      header: "Inscrit le",
      sortable: true,
      align: "right",
      sortValue: (r) => r.createdAt,
      cell: (r) => <span className="whitespace-nowrap">{r.created}</span>,
    },
  ];
  return (
    <DataTable
      rows={shown}
      columns={columns}
      getRowId={(r) => r.id}
      caption="Comptes"
      defaultSort={{ key: "created", dir: "desc" }}
      search={{
        value: query,
        onChange: setQuery,
        placeholder: "Nom ou e-mail",
      }}
      toolbar={
        <FilterSelect
          variant="select"
          aria-label="Filtrer les comptes"
          valueLabel={FILTERS[filter].label}
          value={filter}
          onChange={(e) => setFilter(e.target.value as Filter)}
        >
          {Object.entries(FILTERS).map(([k, f]) => (
            <option key={k} value={k}>
              {f.label}
            </option>
          ))}
        </FilterSelect>
      }
      emptyState={{
        title:
          q || filter !== "tous"
            ? "Aucun compte ne correspond"
            : "Aucun compte",
      }}
    />
  );
}
