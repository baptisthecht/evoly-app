import "server-only";
import {
  CoreError,
  serviceFeeVatReport,
  validServiceFeeGrid,
  zonedLocalToUtc,
} from "@evoly/core";
import { db } from "@/lib/db";
import { csvSafe } from "@/lib/csv";
import { audit } from "./audit";
import { resetPlansCache } from "./plans";
import type { Staff } from "./platform";

/** Offres qui portent la grille commune des frais de service ; l'offre Partenaire reste sans frais (RG-FEE-22). */
const GRID_PLANS = ["free", "pro"];
/** Fuseau des trimestres de la déclaration : celui du siège d'Evoly. */
const TZ = "Europe/Brussels";
const COUNTED = ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] as const;

/** Grille des frais de service en vigueur (section 9.24, RG-FEE-04) : taux commun, part fixe et plafond par devise. */
export async function serviceFeeGrid() {
  const plan = await db.plan.findUnique({
    where: { id: "free" },
    select: {
      serviceFeeRateBps: true,
      currencyTerms: {
        select: {
          currency: true,
          serviceFeeFixedMinor: true,
          serviceFeeCapMinor: true,
        },
        orderBy: { currency: "asc" },
      },
    },
  });
  return {
    rateBps: plan?.serviceFeeRateBps ?? 0,
    currencies: (plan?.currencyTerms ?? []).map((t) => ({
      currency: t.currency,
      fixedMinor: t.serviceFeeFixedMinor,
      capMinor: t.serviceFeeCapMinor,
    })),
  };
}

export interface ServiceFeeGridInput {
  rateBps: number;
  currencies: { currency: string; fixedMinor: number; capMinor: number }[];
}

/**
 * Nouvelle grille, pour les commandes à venir : une commande déjà réservée garde la sienne (RG-FEE-04). L'offre
 * Partenaire n'est pas touchée. Journalisé.
 */
export async function saveServiceFeeGrid(
  st: Staff,
  input: ServiceFeeGridInput,
) {
  const known = new Set(
    (await serviceFeeGrid()).currencies.map((c) => c.currency),
  );
  if (
    !input.currencies.length ||
    input.currencies.some(
      (c) =>
        !known.has(c.currency) ||
        !validServiceFeeGrid({
          rateBps: input.rateBps,
          fixedMinor: c.fixedMinor,
          capMinor: c.capMinor,
        }),
    )
  )
    throw new CoreError("SERVICE_FEE_GRID_INVALID");
  await db.$transaction([
    db.plan.updateMany({
      where: { id: { in: GRID_PLANS } },
      data: { serviceFeeRateBps: input.rateBps },
    }),
    ...input.currencies.map((c) =>
      db.planCurrencyTerms.updateMany({
        where: { planId: { in: GRID_PLANS }, currency: c.currency },
        data: {
          serviceFeeFixedMinor: c.fixedMinor,
          serviceFeeCapMinor: c.capMinor,
        },
      }),
    ),
  ]);
  resetPlansCache();
  await audit({
    action: "platform.service_fee_grid_saved",
    actorType: "ADMIN",
    actorUserId: st.user.id,
    targetType: "Plan",
    targetId: "free",
    metadata: {
      rateBps: input.rateBps,
      grid: input.currencies
        .map((c) => `${c.currency}:${c.fixedMinor}/${c.capMinor}`)
        .join(" "),
    },
  });
}

/** « 2026-T4 » : bornes du trimestre, à l'heure de Bruxelles. Null si le texte n'est pas un trimestre. */
export function quarterRange(quarter: string) {
  const m = /^(\d{4})-T([1-4])$/.exec(quarter);
  if (!m) return null;
  const year = Number(m[1]);
  const first = (Number(m[2]) - 1) * 3 + 1;
  const start = (y: number, month: number) =>
    zonedLocalToUtc(`${y}-${String(month).padStart(2, "0")}-01T00:00`, TZ);
  return {
    from: start(year, first),
    to: first === 10 ? start(year + 1, 1) : start(year, first + 3),
  };
}

/** Trimestre d'une date, à l'heure de Bruxelles. */
export function quarterOf(date: Date): string {
  const [year, month] = new Intl.DateTimeFormat("sv-SE", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
  })
    .format(date)
    .split("-")
    .map(Number) as [number, number];
  return `${year}-T${Math.ceil(month / 3)}`;
}

/**
 * RG-FEE-34 : frais de service des commandes payées pendant le trimestre, par pays d'événement, devise et taux de TVA.
 * Les frais ne sont pas remboursés : une commande remboursée reste comptée, et la part de ses frais est donnée à part.
 */
export async function serviceFeeVatQuarter(quarter: string) {
  const range = quarterRange(quarter);
  if (!range) throw new CoreError("NOT_FOUND");
  const orders = await db.order.findMany({
    where: {
      status: { in: [...COUNTED] },
      serviceFeeMinor: { gt: 0 },
      paidAt: { gte: range.from, lt: range.to },
    },
    select: {
      currency: true,
      totalMinor: true,
      refundedMinor: true,
      serviceFeeMinor: true,
      serviceFeeVatBps: true,
      serviceFeeVatCountry: true,
    },
  });
  return { quarter, ...range, rows: serviceFeeVatReport(orders) };
}

/**
 * RG-FEE-42 : ce qu'Evoly doit encore à chaque organisation, par devise, avec la date du plus ancien remboursement. Une
 * vente en cours de paiement n'a encore rien rendu.
 */
export async function feesOwedToOrganizations() {
  const by = ["organizationId", "currency"] as const;
  const [owed, returned] = await Promise.all([
    db.order.groupBy({
      by: [...by],
      where: { feeOwedMinor: { gt: 0 } },
      _sum: { feeOwedMinor: true },
      _min: { createdAt: true },
    }),
    db.order.groupBy({
      by: [...by],
      where: {
        feeReturnedMinor: { gt: 0 },
        OR: [
          { status: { in: [...COUNTED] } },
          { feeOwedMinor: { gt: 0 } }, // rendue en entier : sa dette compte ce qu'elle rendait
        ],
      },
      _sum: { feeReturnedMinor: true },
    }),
  ]);
  const back = new Map(
    returned.map((r) => [
      `${r.organizationId} ${r.currency}`,
      r._sum.feeReturnedMinor ?? 0,
    ]),
  );
  const names = new Map(
    (
      await db.organization.findMany({
        where: { id: { in: owed.map((o) => o.organizationId) } },
        select: { id: true, name: true },
      })
    ).map((o) => [o.id, o.name]),
  );
  return owed
    .map((o) => ({
      organizationId: o.organizationId,
      name: names.get(o.organizationId) ?? "",
      currency: o.currency,
      owedMinor:
        (o._sum.feeOwedMinor ?? 0) -
        (back.get(`${o.organizationId} ${o.currency}`) ?? 0),
      since: o._min.createdAt!,
    }))
    .filter((o) => o.owedMinor > 0)
    .sort((a, b) => a.since.getTime() - b.since.getTime());
}

const amount = (minor: number) => (minor / 100).toFixed(2).replace(".", ",");
const cell = (v: string | number | null) => {
  const s = csvSafe(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Export du trimestre pour la déclaration de TVA (guichet unique et déclaration belge) : séparateur « ; », BOM. */
export async function serviceFeeVatCsv(quarter: string): Promise<string> {
  const { rows } = await serviceFeeVatQuarter(quarter);
  const lines = [
    [
      "Trimestre",
      "Pays de l'événement",
      "Devise",
      "Taux de TVA (%)",
      "Commandes",
      "Frais de service TTC",
      "TVA",
      "Frais de service hors TVA",
      "Dont frais sur billets remboursés (TTC)",
    ],
    ...rows.map((r) => [
      quarter,
      r.country ?? "",
      r.currency,
      amount(r.vatRateBps),
      r.orders,
      amount(r.inclVatMinor),
      amount(r.vatMinor),
      amount(r.exclVatMinor),
      amount(r.keptOnRefundsMinor),
    ]),
  ];
  return `﻿${lines.map((l) => l.map(cell).join(";")).join("\r\n")}\r\n`;
}
