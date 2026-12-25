"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Card";
import { cn } from "@/components/ui/cn";
import { DataTable, type TableColumn } from "@/components/ui/DataTable";
import { FilterSelect } from "@/components/ui/FilterSelect";
import { Picto } from "@/components/ui/Picto";
import { useHydrated } from "@/components/useHydrated";
import { testAccountAction } from "../actions";

export interface AccountRow {
  id: string;
  name: string;
  email: string;
  verified: boolean;
  /** Membre de l'équipe Evoly. */
  staff: boolean;
  /** Compte de test, hors des statistiques (RG-RGPD-07) ; ceux de l'équipe le sont toujours. */
  test: boolean;
  method: string;
  created: string;
  createdAt: number;
  seen: string | null;
  seenAt: number | null;
  organizations: { id: string; name: string }[];
}

const FILTERS = {
  tous: { label: "Tous les comptes", keep: () => true },
  reels: {
    label: "Sans les comptes de test",
    keep: (r: AccountRow) => !r.test,
  },
  test: { label: "Comptes de test", keep: (r: AccountRow) => r.test },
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

/**
 * L'étiquette « Test » et, pour un administrateur, le bouton qui l'ajoute ou l'enlève ; les marges du bouton débordent,
 * pour qu'il tienne sur la ligne du texte.
 */
function TestLabel({
  row,
  canEdit,
  onChange,
}: {
  row: AccountRow;
  canEdit: boolean;
  onChange: () => void;
}) {
  const [pending, start] = useTransition();
  const hydrated = useHydrated();
  const who = row.name || row.email;
  return (
    <span className="flex min-h-[1.5em] items-center gap-0.5">
      {row.test ? (
        <Badge>Test</Badge>
      ) : canEdit ? null : (
        <span className="text-ink-soft">Aucune</span>
      )}
      {canEdit && !row.staff ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          // l'interligne de la ligne, pour que le mot s'aligne sur ses voisins ; l'anneau dans le bouton, loin du badge et,
          // au téléphone, sous l'intitulé
          className={cn(
            "-my-2 leading-[inherit]! focus-visible:-outline-offset-2! aria-disabled:text-ink-mute",
            row.test
              ? "w-[var(--btn-h-sm)] px-0!"
              : "-ml-[var(--btn-px-sm)] max-md:focus-visible:-outline-offset-8!",
          )}
          aria-label={
            row.test
              ? `Enlever l’étiquette « Test » de ${who}`
              : `Ajouter l’étiquette « Test » à ${who}`
          }
          disabled={!hydrated}
          data-attente={!hydrated || undefined}
          // sans « disabled » : au clavier, le focus reste sur le bouton
          aria-disabled={pending || undefined}
          onClick={() => {
            if (pending) return;
            onChange();
            start(() => testAccountAction(row.id, !row.test));
          }}
        >
          {row.test ? <Picto name="i-close" /> : "Ajouter"}
        </Button>
      ) : null}
    </span>
  );
}

/** Back-office : les personnes inscrites ; l'adresse ouvre un message, l'organisation sa fiche (RG-ADM-04). */
export function AccountsTable({
  rows,
  canEdit = false,
}: {
  rows: AccountRow[];
  canEdit?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("tous");
  // une étiquette changée ici garde sa ligne jusqu'au filtre suivant, même si celui-ci ne la montre plus : un appui de
  // trop se défait au même endroit
  const [changed, setChanged] = useState<string[]>([]);
  const q = query.trim().toLocaleLowerCase("fr");
  const shown = rows.filter(
    (r) =>
      (FILTERS[filter].keep(r) || changed.includes(r.id)) &&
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
      className: "md:min-w-44", // le nom reste lisible sur une petite fenêtre : le tableau défile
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
      key: "test",
      header: "Étiquette",
      cell: (r) => (
        <TestLabel
          row={r}
          canEdit={canEdit}
          onChange={() => setChanged((ids) => [...ids, r.id])}
        />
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
          onChange={(e) => {
            setFilter(e.target.value as Filter);
            setChanged([]);
          }}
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
