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
  const logo =
    (
      await db.organizationBrand.findUnique({
        where: { organizationId: ctx.organization.id },
        select: { logoUrl: true },
      })
    )?.logoUrl ?? null;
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
          className="flex min-h-11 items-center justify-between gap-3 rounded-[10px] bg-surface-raised px-3 text-sm font-medium shadow-[inset_0_0_0_1px_var(--line)]"
        >
          {(await getTranslations("notifications"))("title")}
          {unread > 0 ? (
            <span
              className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose px-1.5 text-[11px] font-semibold text-charbon"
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
          account={{ name: ctx.user.name, email: ctx.user.email, unread }}
        />
      }
      orgSwitcherPhone={
        <OrgSwitcher
          userId={ctx.user.id}
          currentSlug={ctx.organization.slug}
          currentName={ctx.organization.name}
          plan={plan}
          logoUrl={logo}
        />
      }
      header={header}
      tabBar={tabbar}
      account={
        <>
          <AccountMenu name={ctx.user.name} email={ctx.user.email} />
          <Link
            href="/compte/securite"
            className="block rounded-lg px-2.5 py-1.5 text-[0.8rem] text-ink-muted hover:bg-surface-sunken hover:text-ink"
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
