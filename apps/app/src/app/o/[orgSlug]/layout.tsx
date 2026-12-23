import type { ReactNode } from "react";
import { AccountMenu } from "@/components/shell/AccountMenu";
import { OrgSwitcher } from "@/components/shell/OrgSwitcher";
import { Shell } from "@/components/shell/Sidebar";
import { getTranslations } from "next-intl/server";
import { daysBeforeDowngrade } from "@evoly/core";
import Link from "next/link";
import { unreadCount } from "@/server/notifications";
import { db } from "@/lib/db";
import { requireOrgContext } from "@/server/context";
import { IdentifyVisitor } from "@/components/tracking/IdentifyVisitor";
import { ThemePro } from "@/components/theme/ThemePro";
import { effectivePlan } from "@evoly/core";
import { PLAN_SUBSCRIPTION_SELECT } from "@/server/planSelect";
import { ArrowRightIcon } from "@/components/ui/icons";
import { Avatar } from "@/components/ui/Avatar";

export default async function OrgLayout({
  children,
  sidebar,
  tabbar,
  header,
  params,
}: {
  children: ReactNode;
  sidebar: ReactNode;
  tabbar: ReactNode;
  header: ReactNode;
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const ctx = await requireOrgContext(orgSlug);
  // RG-AUTH-07 : mémorise la dernière organisation ouverte
  await db.session.updateMany({
    where: {
      userId: ctx.user.id,
      activeOrganizationId: { not: ctx.organization.id },
    },
    data: { activeOrganizationId: ctx.organization.id },
  });
  // RG-SUB-06 : bandeau d'impayé dans tout le tableau de bord
  const sub = await db.subscription.findUnique({
    where: { organizationId: ctx.organization.id },
    select: { ...PLAN_SUBSCRIPTION_SELECT, pastDueSince: true },
  });
  // carte de l'organisation : son offre ; Pro attribué par Evoly (offre, parrainage) : jusqu'à quand, en vert
  const nav = await getTranslations("nav");
  const current = sub ? effectivePlan(sub, new Date()) : "free";
  // carte de l'organisation : formule unique (docs/FRAIS_DE_SERVICE.md), plus de « Offre Free » ni « Offre Pro » sous le
  // nom ; seule l'offre Partenaire, attribuée par Evoly, reste nommée
  const plan =
    current === "partner"
      ? { text: nav("planPartner"), offered: false }
      : undefined;
  const brand =
    (await db.organizationBrand.findUnique({
      where: { organizationId: ctx.organization.id },
      select: { logoUrl: true, primaryColor: true },
    })) ?? null;
  const logo = brand?.logoUrl ?? null;
  const role = ctx.membership.systemRole
    ? (await getTranslations("roles"))(`${ctx.membership.systemRole}.name`)
    : ctx.membership.roleName;
  const days = sub ? daysBeforeDowngrade(sub, new Date()) : null;
  const pastDue =
    days != null
      ? (await getTranslations("billing"))("pastDueBanner", { count: days })
      : null;
  const unread = await unreadCount(ctx.organization.id, ctx.user.id); // section 9.20
  return (
    <Shell
      bell={
        // dans la feuille « Plus » du téléphone : une rangée « Notifications », le nombre de non lues à droite
        <Link
          href={`/o/${ctx.organization.slug}/notifications`}
          aria-label={(await getTranslations("notifications"))("bell", {
            count: unread,
          })}
          className="evoly-corner flex min-h-12 items-center justify-between gap-3 rounded-[var(--r-lg)] bg-surface-sunken px-3 text-base font-medium"
        >
          {(await getTranslations("notifications"))("title")}
          {unread > 0 ? (
            <span
              className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-vif px-1.5 text-[0.75rem] font-semibold text-encre"
              data-testid="unread-count"
            >
              {unread > 99 ? "99+" : unread}
            </span>
          ) : null}
        </Link>
      }
      nav={sidebar}
      orgSwitcher={
        <OrgSwitcher
          userId={ctx.user.id}
          currentSlug={ctx.organization.slug}
          currentName={ctx.organization.name}
          plan={plan}
          logoUrl={logo}
          color={brand?.primaryColor}
          account={{ name: ctx.user.name, email: ctx.user.email, unread }}
        />
      }
      footer={
        // nouvelle charte (« .side-foot ») : la personne connectée et son rôle, au pied de la barre
        <div className="flex items-center gap-3 border-t border-line px-3 pt-3 text-[0.875rem]">
          <Avatar name={ctx.user.name} />
          <span className="min-w-0">
            <b className="block truncate leading-[1.3] font-medium">
              {ctx.user.name}
            </b>
            <small className="block truncate text-[0.8125rem] leading-[1.3] text-ink-soft">
              {role}
            </small>
          </span>
        </div>
      }
      orgSwitcherPhone={
        <OrgSwitcher
          userId={ctx.user.id}
          currentSlug={ctx.organization.slug}
          currentName={ctx.organization.name}
          plan={plan}
          logoUrl={logo}
          color={brand?.primaryColor}
        />
      }
      header={header}
      tabBar={tabbar}
      account={
        <>
          <AccountMenu name={ctx.user.name} email={ctx.user.email} />
          <Link
            href="/compte/securite"
            className="evoly-corner block rounded-[0.375rem] px-2.5 py-1.5 text-[0.875rem] text-ink hover:bg-surface-2"
          >
            {(await getTranslations("twoFactor"))("accountLink")}
          </Link>
        </>
      }
    >
      {ctx.supportView ? null : (
        <IdentifyVisitor
          id={ctx.user.id}
          organizationId={ctx.organization.id}
          organizationSlug={ctx.organization.slug}
        />
      )}
      {pastDue ? (
        <a
          href={`/o/${orgSlug}/billing`}
          className="mb-6 flex items-center justify-between gap-3 rounded-lg bg-danger-soft px-5 py-4 font-semibold text-danger"
          role="alert"
        >
          <span>{pastDue}</span>
          <ArrowRightIcon className="size-4 shrink-0" />
        </a>
      ) : null}
      {ctx.supportView ? (
        <div
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-info-soft px-5 py-4 font-semibold text-ink"
          role="status"
        >
          <span>
            Consultation support Evoly en lecture seule : aucune modification
            possible, accès journalisé.
          </span>
          <a href="/admin/quitter" className="underline underline-offset-4">
            Quitter la consultation
          </a>
        </div>
      ) : null}
      {ctx.suspended && !ctx.supportView ? (
        <p
          className="mb-6 rounded-lg bg-danger-soft px-5 py-4 font-semibold text-danger"
          role="alert"
        >
          {(await getTranslations("platform"))("suspendedBanner")}
        </p>
      ) : null}
      <ThemePro />
      {children}
    </Shell>
  );
}
