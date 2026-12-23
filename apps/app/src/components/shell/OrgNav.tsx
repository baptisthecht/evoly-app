import { can, hasFeature } from "@evoly/core";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { requireOrgContext } from "@/server/context";
import { NAV } from "./nav";
import { SideNav, type NavSection } from "./SideNav";

/**
 * Barre de l'organisation (nouvelle charte, UIUX/appli-charte) : trois groupes titrés, Piloter, Développer et
 * Organisation, dans l'ordre de NAV ; « Événements » porte le nombre d'événements à venir (comme l'onglet « À venir »).
 */
export async function OrgNav({ orgSlug }: { orgSlug: string }) {
  const ctx = await requireOrgContext(orgSlug);
  const [t, tp] = await Promise.all([
    getTranslations("nav"),
    getTranslations("plans"),
  ]);
  const base = `/o/${ctx.organization.slug}`;
  const visible = NAV.filter(
    (i) => i.anyOf.length === 0 || i.anyOf.some((p) => can(ctx.membership, p)),
  );
  // le nombre de l'onglet « À venir » de la page Événements (maquette UIUX/appli-charte : 5 et 5), brouillons compris,
  // comme la liste (components/events/eventGroups.ts)
  const upcoming = await db.event.count({
    where: {
      organizationId: ctx.organization.id,
      deletedAt: null,
      OR: [
        {
          status: { in: ["PUBLISHED", "SALES_PAUSED"] },
          startsAt: { gte: new Date() },
        },
        { status: "DRAFT" },
      ],
    },
  });
  const item = (i: (typeof visible)[number]) => ({
    label: t(i.key),
    href: `${base}${i.href}`,
    exact: i.href === "",
    icon: i.icon,
    count: i.key === "events" ? upcoming : undefined,
    pro:
      i.feature && !hasFeature(ctx.features, i.feature) ? tp("pro") : undefined,
  });
  const groups = [
    ["pilot", "groupPilot", "pilot"],
    ["grow", "groupGrow", "grow"],
    ["org", "groupOrg", "org"],
  ] as const;
  const sections: NavSection[] = groups
    .map(([group, key, icon]) => ({
      label: t(key),
      icon,
      items: visible.filter((i) => i.group === group).map(item),
    }))
    .filter((s) => s.items.length > 0);
  return <SideNav label={t("main")} sections={sections} />;
}
