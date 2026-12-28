import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  acquisitionFunnel,
  offlineConversions,
} from "@/server/acquisitionReport";
import { createOrganization } from "@/server/onboarding";

const rid = () => Math.random().toString(36).slice(2, 8);
async function org(
  acquisition: Record<string, string> | null,
  creator: { isTest?: boolean; platformRole?: "SUPPORT" } = {},
) {
  const u = await db.user.create({
    data: {
      name: "Nora",
      email: `acq.${rid()}@exemple.be`,
      emailVerified: true,
      ...creator,
    },
  });
  const o = await createOrganization(u.id, {
    name: `Club ${rid()}`,
    subdomain: `club-${rid()}`,
    country: "BE",
    type: "ASSOCIATION",
  } as never);
  if (acquisition)
    await db.organization.update({
      where: { id: o.id },
      data: { acquisition },
    });
  return o;
}

describe("rapport d'acquisition de l'administration", () => {
  it("entonnoir par source : organisations, publication, première vente ; conversions Google Ads : celles avec un identifiant de clic", async () => {
    await db.promotion.updateMany({ data: { active: false } }); // les organisations naissent en Free
    const since = new Date(Date.now() - 1000);
    const campaign = `lancement-${rid()}`;
    const gclid = `Cj0K-${rid()}`;
    const visit = {
      source: "google",
      medium: "cpc",
      campaign,
      landing: "/start",
      firstAt: new Date().toISOString(),
    };
    const a = await org({ ...visit, gclid });
    const b = await org(visit);
    const c = await org(null);
    const e = await db.event.create({
      data: {
        organizationId: a.id,
        slug: `e-${rid()}`,
        publicCode: rid().toUpperCase(),
        title: "Gala",
        currency: "EUR",
        timezone: "Europe/Brussels",
        startsAt: new Date(Date.now() + 30 * 86_400_000),
        status: "PUBLISHED",
      },
    });
    const tt = await db.ticketType.create({
      data: {
        eventId: e.id,
        name: "Normal",
        priceMinor: 1000,
        currency: "EUR",
      },
    });
    await db.order.create({
      data: {
        reference: `EVO-${rid()}`,
        organizationId: a.id,
        eventId: e.id,
        buyerEmail: "lea@exemple.be",
        buyerFirstName: "Léa",
        buyerLastName: "Martin",
        currency: "EUR",
        subtotalMinor: 1000,
        totalMinor: 1000,
        status: "PAID",
        paidAt: new Date(),
        feeSnapshot: {},
        accessTokenHash: rid(),
        items: {
          create: [{ ticketTypeId: tt.id, quantity: 1, unitPriceMinor: 1000 }],
        },
      },
    });
    const { rows, detail } = await acquisitionFunnel(since);
    expect(rows.find((r) => r.campaign === campaign)).toEqual({
      source: "google",
      medium: "cpc",
      campaign,
      organizations: 2,
      published: 1,
      firstSale: 1,
    });
    const mine = detail.filter((d) => [a.id, b.id, c.id].includes(d.id));
    expect(mine.find((d) => d.id === c.id)).toMatchObject({
      source: "inconnue",
      medium: "-",
      campaign: "-",
      published: false,
      firstSaleAt: null,
      gclid: null,
    });
    expect(mine.find((d) => d.id === a.id)).toMatchObject({
      published: true,
      gclid,
    });

    const conversions = (await offlineConversions(since)).filter(
      (x) => x.gclid === gclid,
    );
    expect(conversions.map((x) => x.name)).toEqual([
      "Organisation créée",
      "Premier billet vendu",
    ]);
  });

  it("l'organisation créée par un compte de test ou de l'équipe Evoly n'y est pas, ni dans l'export ; celle d'un organisateur qui invite l'équipe, si (RG-RGPD-07)", async () => {
    const since = new Date(Date.now() - 1000);
    const campaign = `essais-${rid()}`;
    const visit = {
      source: "google",
      medium: "cpc",
      campaign,
      landing: "/start",
      firstAt: new Date().toISOString(),
      gclid: `Cj0K-${rid()}`,
    };
    const test = await org(visit, { isTest: true });
    const team = await org(visit, { platformRole: "SUPPORT" });
    const real = await org(visit);
    const invited = await db.organizationMember.findFirstOrThrow({
      where: { organizationId: team.id },
      select: { userId: true, roleId: true },
    });
    await db.organizationMember.create({
      data: { ...invited, organizationId: real.id },
    });

    const { rows, detail } = await acquisitionFunnel(since);
    expect(rows.find((r) => r.campaign === campaign)?.organizations).toBe(1);
    const mine = [test.id, team.id, real.id];
    expect(detail.map((d) => d.id).filter((id) => mine.includes(id))).toEqual([
      real.id,
    ]);
    expect(
      (await offlineConversions(since))
        .filter((x) => x.gclid === visit.gclid)
        .map((x) => x.name),
    ).toEqual(["Organisation créée"]);
  });

  it("acheteurs devenus organisateurs : les organisations venues de leurs liens, sur les commandes en ligne où ces liens étaient montrés (RG-BRD-08)", async () => {
    const since = new Date(Date.now() - 60_000);
    const before = (await acquisitionFunnel(since)).buyers;
    await org({
      source: "billets",
      medium: "referral",
      campaign: "confirmation",
      landing: "/start/",
      firstAt: new Date().toISOString(),
    });
    await org(null);
    const seller = await org(null);
    const discreet = await org(null); // a retiré la mention d'Evoly : rien n'est proposé à ses acheteurs
    await db.organizationBrand.upsert({
      where: { organizationId: discreet.id },
      create: { organizationId: discreet.id, hideEvolyBranding: true },
      update: { hideEvolyBranding: true },
    });
    const essai = await org(null, { isTest: true });
    const sell = async (
      organizationId: string,
      source: "ONLINE" | "RESALE" | "COMPLIMENTARY" | "BOX_OFFICE",
      over: { status?: "PAID" | "PENDING"; paidAt?: Date } = {},
    ) => {
      const event = await db.event.create({
        data: {
          organizationId,
          slug: `e-${rid()}`,
          publicCode: rid().toUpperCase(),
          title: "Trail",
          currency: "EUR",
          timezone: "Europe/Paris",
          startsAt: new Date(Date.now() + 30 * 86_400_000),
        },
      });
      await db.order.create({
        data: {
          reference: `EVO-${rid()}`,
          organizationId,
          eventId: event.id,
          buyerEmail: "lea@exemple.fr",
          buyerFirstName: "Léa",
          buyerLastName: "Martin",
          currency: "EUR",
          subtotalMinor: 0,
          totalMinor: 0,
          source,
          status: "PAID",
          paidAt: new Date(),
          feeSnapshot: {},
          accessTokenHash: `${rid()}${rid()}`,
          ...over,
        },
      });
    };
    await sell(seller.id, "ONLINE");
    await sell(seller.id, "ONLINE");
    await sell(seller.id, "RESALE");
    await sell(seller.id, "COMPLIMENTARY"); // offert par l'organisateur : pas une commande d'acheteur
    await sell(seller.id, "BOX_OFFICE");
    await sell(seller.id, "ONLINE", { status: "PENDING" });
    await sell(seller.id, "ONLINE", {
      paidAt: new Date(Date.now() - 3_600_000),
    }); // avant la période
    await sell(discreet.id, "ONLINE");
    await sell(essai.id, "ONLINE");

    const after = (await acquisitionFunnel(since)).buyers;
    expect({
      organizations: after.organizations - before.organizations,
      orders: after.orders - before.orders,
    }).toEqual({ organizations: 1, orders: 3 });
  });
});
