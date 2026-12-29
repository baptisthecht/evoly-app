import { parseAcquisition } from "@evoly/core";
import type { Prisma } from "@evoly/db";
import { db } from "@/lib/db";
import { BUYER_SOURCE } from "@/lib/siteLinks";
import { isTestAccount, TEST_ACCOUNT } from "./productAnalytics";

export interface AcquisitionRow {
  source: string;
  medium: string;
  campaign: string;
  organizations: number;
  published: number;
  firstSale: number;
}

/** L'origine gardée avec une organisation (RG-RGPD-08), relue champ par champ ; aucune quand elle n'est pas connue. */
export const storedAcquisition = (value: Prisma.JsonValue) =>
  parseAcquisition(value ? encodeURIComponent(JSON.stringify(value)) : null);

/** Le créateur d'une organisation : son premier membre (organizationCreator). */
const CREATOR = {
  orderBy: [{ joinedAt: "asc" }, { id: "asc" }],
  select: { user: { select: TEST_ACCOUNT } },
  take: 1,
} satisfies Prisma.Organization$membersArgs;
const createdForReal = (o: {
  members: Array<{ user: Parameters<typeof isTestAccount>[0] }>;
}) => !o.members.some((m) => isTestAccount(m.user));

/**
 * Organisations par source de leur première visite, et jusqu'où elles sont allées : publication, première vente. Sans
 * celles créées par un compte de test (RG-RGPD-07).
 */
export async function acquisitionFunnel(since: Date) {
  const all = await db.organization.findMany({
    where: { deletedAt: null, createdAt: { gte: since } },
    select: {
      id: true,
      name: true,
      slug: true,
      createdAt: true,
      acquisition: true,
      events: {
        where: { status: { not: "DRAFT" } },
        select: { id: true },
        take: 1,
      },
      members: CREATOR,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  const orgs = all.filter(createdForReal);
  const sales = await db.order.groupBy({
    by: ["organizationId"],
    where: {
      status: { in: ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] },
      organizationId: { in: orgs.map((o) => o.id) },
    },
    _min: { paidAt: true, createdAt: true },
  });
  const firstSale = new Map(
    sales.map((s) => [s.organizationId, s._min.paidAt ?? s._min.createdAt]),
  );
  const rows = new Map<string, AcquisitionRow>();
  const detail = orgs.map((o) => {
    const a = storedAcquisition(o.acquisition);
    const source = a?.source ?? "inconnue",
      medium = a?.medium ?? "-",
      campaign = a?.campaign ?? "-";
    const key = `${source}|${medium}|${campaign}`;
    const r = rows.get(key) ?? {
      source,
      medium,
      campaign,
      organizations: 0,
      published: 0,
      firstSale: 0,
    };
    r.organizations += 1;
    r.published += o.events.length ? 1 : 0;
    r.firstSale += firstSale.has(o.id) ? 1 : 0;
    rows.set(key, r);
    return {
      id: o.id,
      name: o.name,
      slug: o.slug,
      createdAt: o.createdAt,
      source,
      medium,
      campaign,
      published: o.events.length > 0,
      firstSaleAt: firstSale.get(o.id) ?? null,
      gclid: a?.gclid ?? null,
    };
  });
  return {
    rows: [...rows.values()].sort(
      (x, y) =>
        y.organizations - x.organizations || x.source.localeCompare(y.source),
    ),
    detail,
    // les acheteurs devenus organisateurs (RG-BRD-08) : les organisations venues de leurs liens, et les commandes où ils
    // les ont vus
    buyers: {
      organizations: detail.filter((d) => d.source === BUYER_SOURCE).length,
      orders: await ordersOfferedToSell(since),
    },
  };
}

/**
 * Commandes en ligne des acheteurs à qui Evoly a proposé de vendre leurs propres billets (RG-BRD-08) : à comparer aux
 * organisations venues de ces liens. Sans les organisations qui ont retiré la mention d'Evoly, où rien n'est proposé, ni
 * celles créées par un compte de test (RG-RGPD-07).
 */
async function ordersOfferedToSell(since: Date): Promise<number> {
  const orders = await db.order.groupBy({
    by: ["organizationId"],
    where: {
      source: { in: ["ONLINE", "RESALE"] },
      status: { in: ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] },
      paidAt: { gte: since },
      organization: { NOT: { brand: { is: { hideEvolyBranding: true } } } },
    },
    _count: { _all: true },
  });
  const orgs = await db.organization.findMany({
    where: { id: { in: orders.map((o) => o.organizationId) } },
    select: { id: true, members: CREATOR },
  });
  const real = new Set(orgs.filter(createdForReal).map((o) => o.id));
  return orders.reduce(
    (n, o) => n + (real.has(o.organizationId) ? o._count._all : 0),
    0,
  );
}

/** Conversions hors ligne pour Google Ads (Outils › Conversions › Importer) : organisation créée, premier billet vendu. */
export async function offlineConversions(since: Date) {
  const { detail } = await acquisitionFunnel(since);
  const out: Array<{ gclid: string; name: string; at: Date }> = [];
  for (const d of detail) {
    if (!d.gclid) continue;
    out.push({ gclid: d.gclid, name: "Organisation créée", at: d.createdAt });
    if (d.firstSaleAt)
      out.push({
        gclid: d.gclid,
        name: "Premier billet vendu",
        at: d.firstSaleAt,
      });
  }
  return out;
}
