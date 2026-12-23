"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Card";
import { DataTable, type TableColumn } from "@/components/ui/DataTable";
import { Dialog } from "@/components/ui/Dialog";
import { InviteForm, MemberRole, RemoveMember } from "./TeamClient";
import { PlusIcon } from "@/components/ui/icons";

export interface MemberRow {
  id: string;
  name: string;
  email: string;
  joined: string;
  joinedAt: number;
  self: boolean;
  owner: boolean;
  suspended: boolean;
  roleId: string;
  roleLabel: string;
  editable: boolean;
}

/**
 * Équipe, membres (nouvelle charte, maquette « L'espace organisateur », écran Équipe) : les initiales en carré très
 * arrondi, le nom (« (vous) » en gris) et l'adresse en gris, le rôle modifiable sur place, les événements, l'arrivée en
 * gris, « Retirer » en bouton discret qui nomme le membre.
 */
export function MembersTable({
  rows,
  roles,
  orgSlug,
}: {
  rows: MemberRow[];
  roles: { id: string; label: string }[];
  orgSlug: string;
}) {
  const t = useTranslations("team");
  const columns: TableColumn<MemberRow>[] = [
    {
      key: "name",
      header: t("tableMember"),
      sortable: true,
      mobile: "title",
      cell: (m) => (
        <span className="flex min-w-0 items-center gap-3">
          <Avatar name={m.name} />
          <span className="min-w-0">
            <b className="block font-medium">
              {m.name}
              {m.self ? (
                <span className="font-normal text-ink-muted">
                  {" "}
                  {t("youSuffix")}
                </span>
              ) : null}
              {m.suspended ? (
                <span className="ml-1.5">
                  <Badge tone="warning" dot>
                    {t("suspended")}
                  </Badge>
                </span>
              ) : null}
            </b>
            {/* sur téléphone, la cellule du titre passe en gras : l'adresse reste en graisse normale */}
            <span className="block font-normal text-ink-muted">{m.email}</span>
          </span>
        </span>
      ),
    },
    {
      key: "roleLabel",
      header: t("tableRole"),
      sortable: true,
      mobile: "badge",
      cell: (m) =>
        m.editable ? (
          <MemberRole
            orgSlug={orgSlug}
            memberId={m.id}
            roleId={m.roleId}
            roles={roles}
          />
        ) : (
          <span>{m.roleLabel}</span>
        ),
    },
    {
      key: "events",
      header: t("tableEvents"),
      cell: () => t("allEvents"),
    },
    {
      key: "joined",
      header: t("tableJoined"),
      sortable: true,
      sortValue: (m) => m.joinedAt,
      cell: (m) => (
        <span className="whitespace-nowrap text-ink-muted">{m.joined}</span>
      ),
    },
    {
      key: "actions",
      header: <span className="sr-only">{t("tableActions")}</span>,
      align: "right",
      // sur téléphone, « Retirer » à côté du rôle plutôt que seul sur sa ligne
      mobile: "badge",
      cell: (m) =>
        m.editable ? (
          <RemoveMember orgSlug={orgSlug} memberId={m.id} name={m.name} />
        ) : null,
    },
  ];
  return (
    <DataTable
      rows={rows}
      columns={columns}
      getRowId={(m) => m.id}
      caption={t("tableCaption")}
    />
  );
}

/** Équipe : « Inviter un membre », dans la bande du titre ; le formulaire dans une fenêtre. */
export function InviteDialog({
  orgSlug,
  roles,
}: {
  orgSlug: string;
  roles: { id: string; label: string }[];
}) {
  const t = useTranslations("team");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        <PlusIcon />
        {t("inviteTitle")}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t("inviteTitle")}
      >
        <InviteForm
          orgSlug={orgSlug}
          roles={roles}
          onDone={() => setOpen(false)}
        />
      </Dialog>
    </>
  );
}
