import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { getPlans } from "@/server/plans";
import type { Staff } from "@/server/platform";
import {
  feesOwedToOrganizations,
  quarterOf,
  quarterRange,
  saveServiceFeeGrid,
  serviceFeeGrid,
  serviceFeeVatCsv,
  serviceFeeVatQuarter,
} from "@/server/serviceFeeAdmin";

const rid = () => Math.random().toString(36).slice(2, 10);

async function staff() {
  const id = rid();
  const admin = await db.user.create({
    data: {
      name: `Admin ${id}`,
      email: `adm.${id}@exemple.be`,
      emailVerified: true,
      platformRole: "ADMIN",
      twoFactorEnabled: true,
    },
  });
  return {
    user: { id: admin.id, email: admin.email, name: admin.name },
    sessionId: "s",
    verified: true,
  } as unknown as Staff;
}

describe("administration des frais de service (section 9.24)", () => {
  it("grille réglable : lue par devise, enregistrée pour les offres Free et Pro, journalisée ; saisie incohérente refusée (RG-FEE-04)", async () => {
    const st = await staff();
    const grid = await serviceFeeGrid();
    expect(grid.rateBps).toBe(300);
    expect(grid.currencies.find((c) => c.currency === "EUR")).toEqual({
      currency: "EUR",
      fixedMinor: 49,
      capMinor: 149,
    });
    // les autres fichiers de test partagent la base : la grille est réenregistrée à l'identique
    await saveServiceFeeGrid(st, grid);
    expect(await serviceFeeGrid()).toEqual(grid);
    const plans = await getPlans();
    expect(plans.pro.serviceTerms.EUR).toMatchObject({
      fixedMinor: 49,
      rateBps: 300,
      capMinor: 149,
    });
    expect(plans.partner.serviceTerms.EUR).toMatchObject({
      fixedMinor: 0,
      rateBps: 0,
      capMinor: 0,
    }); // l'offre Partenaire n'est pas touchée (RG-FEE-22)
    expect(
      await db.auditLog.count({
        where: {
          action: "platform.service_fee_grid_saved",
          actorUserId: st.user.id,
        },
      }),
    ).toBe(1);
    const eur = grid.currencies.filter((c) => c.currency === "EUR");
    for (const bad of [
      { rateBps: 300, currencies: [] },
      { rateBps: 1001, currencies: eur },
      { rateBps: 300, currencies: [{ ...eur[0]!, capMinor: 10 }] },
      { rateBps: 300, currencies: [{ ...eur[0]!, fixedMinor: -1 }] },
      { rateBps: 300, currencies: [{ ...eur[0]!, currency: "XXX" }] },
    ])
      await expect(saveServiceFeeGrid(st, bad)).rejects.toMatchObject({
        code: "SERVICE_FEE_GRID_INVALID",
      });
    expect(await serviceFeeGrid()).toEqual(grid);
  });

  it("trimestres à l'heure de Bruxelles", () => {
    expect(quarterRange("2026-T4")).toEqual({
      from: new Date("2026-09-30T22:00:00Z"),
      to: new Date("2026-12-31T23:00:00Z"),
    });
    expect(quarterRange("2027-T1")!.to).toEqual(
      new Date("2027-03-31T22:00:00Z"),
    );
    expect(quarterRange("2026-T5")).toBeNull();
    expect(quarterRange("décembre")).toBeNull();
    expect(quarterOf(new Date("2026-12-31T23:30:00Z"))).toBe("2027-T1"); // déjà le 1er janvier à Bruxelles
    expect(quarterOf(new Date("2026-12-13T10:00:00Z"))).toBe("2026-T4");
  });

  it("TVA des frais par trimestre et par pays d'événement ; commandes remboursées comptées, non payées exclues ; export CSV (RG-FEE-34)", async () => {
    const id = rid();
    // un trimestre ancien, tiré au hasard : aucune autre commande de la base partagée n'y tombe
    const year = 1950 + Math.floor(Math.random() * 50);
    const quarter = `${year}-T2`;
    const org = await db.organization.create({
      data: {
        name: `Club ${id}`,
        slug: `club-${id}`,
        subdomain: `club-${id}`,
        country: "BE",
        currency: "EUR",
        timezone: "Europe/Brussels",
        locale: "fr",
      },
    });
    const event = await db.event.create({
      data: {
        organizationId: org.id,
        slug: `gala-${id}`,
        publicCode: id.toUpperCase().slice(0, 8),
        title: `Gala ${id}`,
        currency: "EUR",
        timezone: "Europe/Brussels",
        startsAt: new Date(Date.now() + 5 * 86_400_000),
        status: "PUBLISHED",
      },
    });
    const order = (data: {
      status: "PAID" | "PARTIALLY_REFUNDED" | "REFUNDED" | "PENDING";
      paidAt: Date | null;
      country: string;
      vatBps: number;
      refundedMinor?: number;
    }) =>
      db.order.create({
        data: {
          reference: `EVO-${rid()}`,
          organizationId: org.id,
          eventId: event.id,
          buyerEmail: "lea@exemple.be",
          buyerFirstName: "Léa",
          buyerLastName: "Martin",
          currency: "EUR",
          subtotalMinor: 1000,
          totalMinor: 1000,
          refundedMinor: data.refundedMinor ?? 0,
          status: data.status,
          paidAt: data.paidAt,
          feeSnapshot: {},
          accessTokenHash: rid() + rid(),
          serviceFeeMinor: 79,
          serviceFeeVatBps: data.vatBps,
          serviceFeeVatCountry: data.country,
        },
      });
    const inQuarter = new Date(Date.UTC(year, 4, 15, 12));
    const created = await Promise.all([
      order({ status: "PAID", paidAt: inQuarter, country: "BE", vatBps: 2100 }),
      order({
        status: "REFUNDED",
        paidAt: inQuarter,
        country: "BE",
        vatBps: 2100,
        refundedMinor: 1000,
      }),
      order({ status: "PAID", paidAt: inQuarter, country: "FR", vatBps: 2000 }),
      // hors du trimestre, ou jamais payée : exclues
      order({
        status: "PAID",
        paidAt: new Date(Date.UTC(year, 7, 1, 12)),
        country: "BE",
        vatBps: 2100,
      }),
      order({ status: "PENDING", paidAt: null, country: "BE", vatBps: 2100 }),
    ]);
    try {
      const report = await serviceFeeVatQuarter(quarter);
      expect(report.rows).toEqual([
        {
          country: "BE",
          currency: "EUR",
          vatRateBps: 2100,
          orders: 2,
          inclVatMinor: 158,
          vatMinor: 28,
          exclVatMinor: 130,
          keptOnRefundsMinor: 79,
        },
        {
          country: "FR",
          currency: "EUR",
          vatRateBps: 2000,
          orders: 1,
          inclVatMinor: 79,
          vatMinor: 13,
          exclVatMinor: 66,
          keptOnRefundsMinor: 0,
        },
      ]);
      const csv = await serviceFeeVatCsv(quarter);
      expect(csv.startsWith("﻿Trimestre;Pays de l'événement;Devise")).toBe(
        true,
      );
      expect(csv).toContain(`${quarter};BE;EUR;21,00;2;1,58;0,28;1,30;0,79`);
      expect(csv).toContain(`${quarter};FR;EUR;20,00;1;0,79;0,13;0,66;0,00`);
      await expect(serviceFeeVatQuarter("2026")).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    } finally {
      await db.order.deleteMany({
        where: { id: { in: created.map((o) => o.id) } },
      });
    }
  });

  it("frais à rendre aux organisateurs : le reste dû par organisation et par devise, le plus ancien d'abord (RG-FEE-42)", async () => {
    const club = async (name: string) => {
      const id = rid();
      const org = await db.organization.create({
        data: {
          name: `${name} ${id}`,
          slug: `club-${id}`,
          subdomain: `club-${id}`,
          country: "BE",
          currency: "EUR",
          timezone: "Europe/Brussels",
          locale: "fr",
        },
      });
      const event = await db.event.create({
        data: {
          organizationId: org.id,
          slug: `gala-${id}`,
          publicCode: id.toUpperCase().slice(0, 8),
          title: `Gala ${id}`,
          currency: "EUR",
          timezone: "Europe/Brussels",
          startsAt: new Date(Date.now() + 5 * 86_400_000),
          status: "PUBLISHED",
        },
      });
      const order = (data: {
        status: "PAID" | "REFUNDED" | "PENDING" | "EXPIRED";
        owed?: number;
        returned?: number;
        createdAt?: Date;
      }) =>
        db.order.create({
          data: {
            reference: `EVO-${rid()}`,
            organizationId: org.id,
            eventId: event.id,
            buyerEmail: "lea@exemple.be",
            buyerFirstName: "Léa",
            buyerLastName: "Martin",
            currency: "EUR",
            subtotalMinor: 1000,
            totalMinor: 1000,
            status: data.status,
            feeSnapshot: {},
            accessTokenHash: rid() + rid(),
            serviceFeeMinor: 79,
            feeOwedMinor: data.owed ?? 0,
            feeReturnedMinor: data.returned ?? 0,
            ...(data.createdAt ? { createdAt: data.createdAt } : {}),
          },
        });
      return { org, order };
    };
    const recent = await club("Club récent");
    const old = await club("Club ancien");
    const settled = await club("Club remboursé");
    const since = new Date("2001-03-04T10:00:00Z"); // avant toute autre commande de la base partagée
    await recent.order({ status: "REFUNDED", owed: 109 });
    await old.order({ status: "REFUNDED", owed: 79, createdAt: since });
    await old.order({ status: "REFUNDED", owed: 79 });
    await old.order({ status: "PAID", returned: 50 });
    // pas encore payées : elles n'ont rien rendu
    await old.order({ status: "PENDING", returned: 20 });
    await old.order({ status: "EXPIRED", returned: 20 });
    await settled.order({ status: "REFUNDED", owed: 79 });
    // elle rendait 30, puis a été rendue en entier à son tour : 79 + 79 - 30, réglés par la vente suivante
    await settled.order({ status: "REFUNDED", owed: 79, returned: 30 });
    await settled.order({ status: "PAID", returned: 128 });

    const owed = await feesOwedToOrganizations();
    const mine = owed.filter((o) =>
      [recent, old, settled].some((c) => c.org.id === o.organizationId),
    );
    expect(mine).toEqual([
      {
        organizationId: old.org.id,
        name: old.org.name,
        currency: "EUR",
        owedMinor: 108,
        since,
      },
      {
        organizationId: recent.org.id,
        name: recent.org.name,
        currency: "EUR",
        owedMinor: 109,
        since: expect.any(Date) as Date,
      },
    ]);
  });
});
