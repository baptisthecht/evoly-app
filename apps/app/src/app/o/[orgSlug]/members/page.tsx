import {
  can,
  canOwnerOnly,
  hasFeature,
  PERMISSION_GROUPS,
  PERMISSIONS,
  type Permission,
} from "@evoly/core";
import { formatShortDate, formatTime, type Locale } from "@evoly/i18n";
import { Fragment } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { SectionTitle, SettingsRow } from "@/components/ui/Controls";
import { BandText, HighlightBand } from "@/components/ui/HighlightBand";
import { requireOrgContext } from "@/server/context";
import { MembersTable } from "./MembersTable";
import { teamOverview } from "@/server/team";
import {
  InvitationActions,
  LeaveOrganization,
  RoleEditor,
  TransferOwnership,
} from "./TeamClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav");
  return { title: t("members") };
}

/** Section 9.3 : onglets Membres et Rôles. */
export default async function MembersPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgSlug: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { orgSlug } = await params;
  const { tab } = await searchParams;
  const ctx = await requireOrgContext(orgSlug);
  const manageMembers = can(ctx.membership, "MEMBERS_MANAGE") && !ctx.readOnly;
  const manageRoles = can(ctx.membership, "ROLES_MANAGE") && !ctx.readOnly;
  if (
    !manageMembers &&
    !manageRoles &&
    !can(ctx.membership, "ORG_SETTINGS_EDIT")
  )
    notFound();
  const { members, invitations, roles } = await teamOverview(ctx);
  const t = await getTranslations("team");
  const tr = await getTranslations("roles");
  const tp = await getTranslations("permissions");
  const locale = (await getLocale()) as Locale;
  const team = hasFeature(ctx.features, "TEAM_MEMBERS");
  const customRoles = hasFeature(ctx.features, "CUSTOM_ROLES");
  const owner = canOwnerOnly(ctx.membership, "OWNERSHIP_TRANSFER");
  const label = (r: { name: string; systemKey: string | null }) =>
    r.systemKey ? tr(`${r.systemKey}.name`) : r.name;
  const assignable = roles
    .filter((r) => r.assignable)
    .map((r) => ({ id: r.id, label: label(r) }));
  const allowed = PERMISSIONS.filter((p) => can(ctx.membership, p));
  const active = tab === "roles" ? "roles" : "members";
  // les cellules des tableaux de la maquette : 14 px, marge 8 px 16 px, un filet sous chaque rangée
  const td = "border-b border-line px-4 py-2 align-middle text-sm tabular-nums";
  // les en-têtes : 14 px, graisse 500, gris, 40 px de haut
  const th =
    "h-10 border-b border-line px-4 text-sm font-medium text-ink-muted";
  // les invitations sur téléphone : une rangée par invitation, l'adresse sur toute la largeur, le reste à la suite
  const tdInvite = cn(td, "max-md:border-0 max-md:p-0");
  // l'ordre des domaines de la maquette : événements, ventes, marketing, entrées, organisation
  // nouveau modèle (maquette, point 4) : plus de permission « Gérer l'abonnement », l'abonnement n'est plus proposé
  const groups = ["events", "sales", "marketing", "entries", "organization"]
    .map((k) => PERMISSION_GROUPS.find((g) => g.key === k)!)
    .filter(Boolean)
    .map((g) => ({
      ...g,
      permissions: g.permissions.filter((p) => p !== "BILLING_MANAGE"),
    }));
  const invitedFor = (roleId: string) =>
    invitations.filter((i) => i.role.id === roleId).length;
  return (
    <div className="grid gap-12">
      {!team ? (
        <HighlightBand className="md:grid-cols-[minmax(0,1fr)_auto]">
          <BandText>{t("upsell")}</BandText>
          <Link
            href={`/o/${orgSlug}/billing`}
            className={buttonClass("secondary")}
          >
            {t("upgrade")}
          </Link>
        </HighlightBand>
      ) : null}

      {active === "members" ? (
        <>
          {/* nouvelle charte (maquette, écran Équipe) : « 3 membres » en gris, puis le tableau ; « Inviter un membre » est
              dans la bande du titre */}
          <section aria-labelledby="members-title" className="grid gap-3">
            <h2 id="members-title" className="text-sm text-ink-muted">
              {t("membersTitle", { count: members.length })}
            </h2>
            <MembersTable
              orgSlug={orgSlug}
              roles={assignable}
              rows={members.map((m) => {
                const isSelf = m.userId === ctx.user.id;
                const isOwnerRow = m.role.systemKey === "OWNER";
                return {
                  id: m.id,
                  name: m.user.name,
                  email: m.user.email,
                  // comme la maquette : « 12 sept. 2026 »
                  joined: new Intl.DateTimeFormat(locale, {
                    timeZone: ctx.organization.timezone,
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  }).format(m.joinedAt),
                  joinedAt: m.joinedAt.getTime(),
                  self: isSelf,
                  owner: isOwnerRow,
                  suspended: !team && !isOwnerRow,
                  roleId: m.role.id,
                  roleLabel: label(m.role),
                  editable:
                    manageMembers &&
                    !isOwnerRow &&
                    !isSelf &&
                    !!roles.find((r) => r.id === m.role.id)?.assignable,
                };
              })}
            />
          </section>
          {invitations.length > 0 ? (
            <section aria-labelledby="pending-title" className="grid gap-3">
              <SectionTitle id="pending-title" title={t("pendingTitle")} />
              <table className="w-full border-collapse border-t border-line max-md:block">
                <tbody className="max-md:block">
                  {invitations.map((i) => (
                    <tr
                      key={i.id}
                      className="max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-x-3 max-md:gap-y-1 max-md:border-b max-md:border-line max-md:py-3"
                    >
                      <td className={cn(tdInvite, "max-md:basis-full")}>
                        <span className="flex min-w-0 items-center gap-3">
                          {/* la place des initiales, en pointillés : la forme des initiales (carré très arrondi) */}
                          <span
                            aria-hidden="true"
                            className="evoly-corner size-8 shrink-0 rounded-[calc(2rem*0.36)] border-[1.5px] border-dashed border-line-strong"
                          />
                          <span className="min-w-0">
                            <b className="block font-medium">{i.email}</b>
                            {i.invitedBy ? (
                              <span className="block text-ink-muted">
                                {t("invitedBy", { name: i.invitedBy.name })}
                              </span>
                            ) : null}
                          </span>
                        </span>
                      </td>
                      <td className={cn(tdInvite, "max-md:pl-11")}>
                        {label(i.role)}
                      </td>
                      <td className={tdInvite}>
                        <span className="text-ink-muted">
                          {t("expiresAt", {
                            date: formatShortDate(
                              i.expiresAt,
                              ctx.organization.timezone,
                              locale,
                            ),
                            time: formatTime(
                              i.expiresAt,
                              ctx.organization.timezone,
                              locale,
                            ),
                          })}
                        </span>
                      </td>
                      <td
                        className={cn(tdInvite, "text-right max-md:basis-full")}
                      >
                        {manageMembers ? (
                          <InvitationActions
                            orgSlug={orgSlug}
                            invitationId={i.id}
                          />
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ) : null}
          <SettingsRow
            title={owner ? t("transferTitle") : t("leaveTitle")}
            description={owner ? t("transferDesc") : undefined}
            className="border-t border-b-0"
          >
            {owner ? (
              <>
                <p className="text-ink-muted">{t("transferText")}</p>
                <TransferOwnership
                  orgSlug={orgSlug}
                  members={members
                    .filter((m) => m.userId !== ctx.user.id)
                    .map((m) => ({
                      id: m.id,
                      label: `${m.user.name} (${m.user.email})`,
                    }))}
                />
              </>
            ) : (
              <LeaveOrganization orgSlug={orgSlug} />
            )}
          </SettingsRow>
        </>
      ) : (
        <>
          {/* refonte A3 (maquette Équipe, rôles) : la matrice des droits groupée par domaine ; les rôles créés s'ouvrent
              dans une fenêtre en cliquant sur leur nom, « Créer un rôle » est dans la bande du titre */}
          <div className="overflow-x-auto">
            <table
              className="w-full border-collapse"
              aria-label={t("matrixTitle")}
            >
              <thead>
                <tr>
                  <th scope="col" className={cn(th, "w-[300px] text-left")}>
                    <span className="sr-only">{t("matrixPermission")}</span>
                  </th>
                  {roles.map((r) => (
                    <th
                      key={r.id}
                      scope="col"
                      className={cn(th, "py-2 text-center")}
                    >
                      <span className="font-medium text-ink">
                        {!r.systemKey && manageRoles && customRoles ? (
                          <RoleEditor
                            orgSlug={orgSlug}
                            role={{
                              id: r.id,
                              name: r.name,
                              description: r.description ?? "",
                              permissions: r.permissions as Permission[],
                            }}
                            allowed={allowed}
                            trigger={label(r)}
                          />
                        ) : (
                          label(r)
                        )}
                        <small className="block text-[0.8125rem] font-normal text-ink-muted">
                          {t("roleUsage", {
                            members: r._count.members,
                            invited: invitedFor(r.id),
                          })}
                        </small>
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <Fragment key={g.key}>
                    <tr>
                      <td
                        colSpan={roles.length + 1}
                        className="border-b border-line bg-surface-sunken px-4 py-1.5 text-[0.8125rem] font-medium text-ink-muted"
                      >
                        {t(`group_${g.key}`)}
                      </td>
                    </tr>
                    {g.permissions.map((p) => (
                      <tr key={p}>
                        <th
                          scope="row"
                          className={cn(td, "text-left font-normal")}
                        >
                          {tp(p)}
                        </th>
                        {roles.map((r) => {
                          const on = (r.permissions as Permission[]).includes(
                            p,
                          );
                          return (
                            <td key={r.id} className={cn(td, "text-center")}>
                              {on ? (
                                <svg
                                  role="img"
                                  aria-label={t("matrixYes")}
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth={2.4}
                                  className="inline-block size-[18px] align-middle text-ink"
                                >
                                  <path d="m5 12 5 5 9-10" />
                                </svg>
                              ) : (
                                <span
                                  role="img"
                                  aria-label={t("matrixNo")}
                                  className="inline-block h-[1.5px] w-2.5 bg-line-strong align-middle"
                                />
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          {!customRoles ? (
            <p className="text-sm text-ink-muted">{t("customRolesUpsell")}</p>
          ) : null}
        </>
      )}
    </div>
  );
}
