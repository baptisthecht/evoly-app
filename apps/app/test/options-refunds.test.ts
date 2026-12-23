import { readdir, readFile } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { finalizeOrder, reserveOrder } from "@/server/checkout";
import { findOrgContext } from "@/server/context";
import { saveMollieAuthorization } from "@/server/mollieAccounts";
import {
  createOption,
  redeemOption,
  setOptionsRefundAfterStart,
} from "@/server/options";
import {
  approveRefund,
  cancelEvent,
  refundOptions,
  refundTickets,
} from "@/server/refunds";

const rid = () => Math.random().toString(36).slice(2, 10);
const DAY = 86_400_000;

// Mollie simulé : chaque remboursement demandé est capturé, pour vérifier le montant exact rendu à l'acheteur, et
// effectué aussitôt
const appels: { paiement: string; montant: number; corps: unknown }[] = [];
beforeEach(() => {
  appels.length = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL, init: RequestInit = {}) => {
      const url = new URL(String(input));
      const m = /^\/v2\/payments\/([^/]+)\/refunds$/.exec(url.pathname);
      if (init.method !== "POST" || !m)
        return new Response(
          JSON.stringify({
            status: 404,
            title: "Not Found",
            detail: url.pathname,
          }),
          { status: 404 },
        );
      const corps = JSON.parse(String(init.body)) as {
        amount: { currency: string; value: string };
      };
      appels.push({
        paiement: m[1]!,
        montant: Math.round(Number(corps.amount.value) * 100),
        corps,
      });
      return new Response(
        JSON.stringify({
          id: `re_${rid()}`,
          status: "refunded",
          amount: corps.amount,
        }),
        { status: 201 },
      );
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function setup() {
  const id = rid();
  const owner = await db.user.create({
    data: {
      name: "Camille Dupont",
      email: `own.${id}@exemple.be`,
      emailVerified: true,
    },
  });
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
  const ownerRole = await db.role.findFirstOrThrow({
    where: { systemKey: "OWNER" },
  });
  await db.organizationMember.create({
    data: {
      organizationId: org.id,
      userId: owner.id,
      roleId: ownerRole.id,
      status: "ACTIVE",
    },
  });
  await db.subscription.create({
    data: { organizationId: org.id, planId: "pro", status: "ACTIVE" },
  });
  const compte = await saveMollieAuthorization({
    organizationId: org.id,
    mollieOrganizationId: `org_${id}`,
    tokens: {
      access_token: "access_mollie",
      refresh_token: "refresh_mollie",
      expires_in: 3600,
      token_type: "bearer",
      scope: "payments.read payments.write refunds.read refunds.write",
    },
    testmode: false,
  });
  await db.mollieAccount.update({
    where: { id: compte.id },
    data: {
      profileId: `pfl_${id}`,
      profileStatus: "verified",
      methods: ["bancontact", "creditcard"],
      onboardingStatus: "COMPLETED",
      canReceivePayments: true,
    },
  });
  const event = await db.event.create({
    data: {
      organizationId: org.id,
      slug: `soiree-${id}`,
      publicCode: id.toUpperCase().slice(0, 8),
      title: `Soirée ${id}`,
      currency: "EUR",
      timezone: "Europe/Brussels",
      startsAt: new Date(Date.now() + 20 * DAY),
      status: "PUBLISHED",
      ticketTypes: {
        create: {
          name: "Entrée",
          priceMinor: 1000,
          currency: "EUR",
          quantity: 100,
        },
      },
    },
    include: { ticketTypes: true },
  });
  const ctx = {
    ...(await findOrgContext(owner.id, org.slug))!,
    user: { id: owner.id, name: owner.name ?? "", email: owner.email },
  };
  const jeton = await createOption(ctx, event.id, {
    name: "Jeton boisson",
    price: "3",
  });
  const vestiaire = await createOption(ctx, event.id, {
    name: "Vestiaire",
    price: "2",
  });
  return { ctx, event, type: event.ticketTypes[0]!, jeton, vestiaire };
}
type S = Awaited<ReturnType<typeof setup>>;
/**
 * Achat réel payé par carte chez Mollie : 2 billets à 10 €, 3 jetons à 3 €, 1 vestiaire à 2 € (total 31 €), plus les
 * frais de service payés par l'acheteur (0,79 € par billet, 0,09 € par jeton, 0,06 € pour le vestiaire).
 */
async function acheter(s: S, billets = 2) {
  const r = await reserveOrder({
    eventId: s.event.id,
    lines: billets ? [{ ticketTypeId: s.type.id, quantity: billets }] : [],
    options: [
      { optionId: s.jeton.id, quantity: 3 },
      { optionId: s.vestiaire.id, quantity: 1 },
    ],
    locale: "fr",
  });
  await db.order.update({
    where: { id: r.orderId },
    data: {
      buyerEmail: `a.${rid()}@exemple.be`,
      buyerFirstName: "Alex",
      buyerLastName: "Martin",
    },
  });
  expect(
    await finalizeOrder(r.orderId, {
      molliePaymentId: `tr_${rid()}`,
      amountMinor: r.totalMinor + r.serviceFeeMinor, // le paiement Mollie : prix et frais de service
      currency: "EUR",
      paymentMethodType: "creditcard",
    }),
  ).toBe("PAID");
  const { priceMinor } = await db.ticketType.findUniqueOrThrow({
    where: { id: s.type.id },
  });
  expect(r.serviceFeeMinor).toBe((priceMinor ? billets * 79 : 0) + 3 * 9 + 6);
  const order = await db.order.findUniqueOrThrow({
    where: { id: r.orderId },
    include: { tickets: true, options: true },
  });
  const ligne = (optionId: string) =>
    order.options.find((o) => o.optionId === optionId)!;
  return { order, jeton: ligne(s.jeton.id), vestiaire: ligne(s.vestiaire.id) };
}
const etat = (id: string) =>
  db.orderOption.findUniqueOrThrow({
    where: { id },
    select: { quantity: true, redeemed: true, refunded: true },
  });

describe("remboursement des options (RG-OPT-07)", () => {
  it("tous les billets remboursés : les options non retirées le sont avec eux, jamais celles servies au bar ; montant exact rendu ; frais de service non rendus", async () => {
    const s = await setup();
    const a = await acheter(s);
    expect([
      a.order.totalMinor,
      a.order.serviceFeeMinor,
      a.order.applicationFeeMinor,
    ]).toEqual([3100, 2 * 79 + 3 * 9 + 6, 0]);
    expect([
      a.jeton.unitServiceFeeMinor,
      a.vestiaire.unitServiceFeeMinor,
      a.jeton.unitFeeMinor,
    ]).toEqual([9, 6, 0]);
    expect(
      await redeemOption(s.event.id, a.jeton.id, 1, { staffName: "Bar" }),
    ).toEqual({ left: 2 });
    expect(
      await refundTickets(
        s.ctx,
        a.order.id,
        a.order.tickets.map((t) => t.id),
        "OTHER",
        null,
      ),
    ).toBe("SUCCEEDED");
    // le jeton servi n'est pas rendu ; rien d'autre n'est demandé à Mollie : les frais de service ne sont jamais rendus
    expect(appels).toEqual([
      {
        paiement: a.order.molliePaymentId,
        montant: 2000 + 2 * 300 + 200,
        corps: {
          amount: { currency: "EUR", value: "28.00" },
          description: expect.any(String),
          metadata: expect.objectContaining({ orderId: a.order.id }),
        },
      },
    ]);
    expect(await etat(a.jeton.id)).toEqual({
      quantity: 3,
      redeemed: 1,
      refunded: 2,
    });
    expect(await etat(a.vestiaire.id)).toEqual({
      quantity: 1,
      redeemed: 0,
      refunded: 1,
    });
    expect(
      await db.order.findUniqueOrThrow({ where: { id: a.order.id } }),
    ).toMatchObject({
      refundedMinor: 2800,
      serviceFeeMinor: 191, // gardés par Evoly
      status: "REFUNDED",
    });
    const refund = await db.refund.findFirstOrThrow({
      where: { orderId: a.order.id },
      include: { optionItems: true },
    });
    expect([refund.amountMinor, refund.optionItems.length]).toEqual([2800, 2]);
    await expect(
      redeemOption(s.event.id, a.jeton.id, 1, { staffName: "Bar" }),
    ).rejects.toMatchObject({ code: "OPTION_NOT_REDEEMABLE" }); // remboursée : plus retirable
  });

  it("une partie des billets remboursée : les options restent intactes", async () => {
    const s = await setup();
    const a = await acheter(s);
    await refundTickets(
      s.ctx,
      a.order.id,
      [a.order.tickets[0]!.id],
      "OTHER",
      null,
    );
    expect(appels.map((c) => c.montant)).toEqual([1000]);
    expect([
      (await etat(a.jeton.id)).refunded,
      (await etat(a.vestiaire.id)).refunded,
    ]).toEqual([0, 0]);
    expect(
      (await db.order.findUniqueOrThrow({ where: { id: a.order.id } })).status,
    ).toBe("PARTIALLY_REFUNDED");
  });

  it("options seules : avant le début, à la quantité près ; après le début, refusé sauf réglage de l'organisateur", async () => {
    const s = await setup();
    const a = await acheter(s);
    await redeemOption(s.event.id, a.jeton.id, 1, { staffName: "Bar" });
    expect(
      await refundOptions(
        s.ctx,
        a.order.id,
        [{ orderOptionId: a.jeton.id, quantity: 2 }],
        null,
      ),
    ).toBe("SUCCEEDED");
    expect(appels.map((c) => c.montant)).toEqual([600]);
    expect(await etat(a.jeton.id)).toEqual({
      quantity: 3,
      redeemed: 1,
      refunded: 2,
    });
    expect(
      await db.order.findUniqueOrThrow({ where: { id: a.order.id } }),
    ).toMatchObject({ refundedMinor: 600, status: "PARTIALLY_REFUNDED" });
    // plus aucun jeton à rembourser ; quantités impossibles et options inconnues refusées
    for (const lines of [
      [{ orderOptionId: a.jeton.id, quantity: 1 }],
      [{ orderOptionId: a.vestiaire.id, quantity: 2 }],
      [{ orderOptionId: "inconnue", quantity: 1 }],
      [{ orderOptionId: a.vestiaire.id, quantity: -1 }],
      [],
    ])
      await expect(
        refundOptions(s.ctx, a.order.id, lines, null),
      ).rejects.toMatchObject({ code: "OPTION_NOT_REFUNDABLE" });
    // l'événement a commencé : refusé, puis permis par le réglage
    await db.event.update({
      where: { id: s.event.id },
      data: { startsAt: new Date(Date.now() - DAY) },
    });
    await expect(
      refundOptions(
        s.ctx,
        a.order.id,
        [{ orderOptionId: a.vestiaire.id, quantity: 1 }],
        null,
      ),
    ).rejects.toMatchObject({
      code: "OPTIONS_REFUND_CLOSED",
    });
    await setOptionsRefundAfterStart(s.ctx, s.event.id, true);
    expect(
      await refundOptions(
        s.ctx,
        a.order.id,
        [{ orderOptionId: a.vestiaire.id, quantity: 1 }],
        null,
      ),
    ).toBe("SUCCEEDED");
    expect(appels.map((c) => c.montant)).toEqual([600, 200]);
    expect(
      (await db.order.findUniqueOrThrow({ where: { id: a.order.id } }))
        .refundedMinor,
    ).toBe(800);
  });

  it("annulation de l'événement : remboursement intégral, options comprises, sans les frais de service", async () => {
    const s = await setup();
    const a = await acheter(s);
    const b = await acheter(s, 1);
    await cancelEvent(s.ctx, s.event.id, "Salle indisponible", s.event.title);
    expect(appels.map((c) => c.montant).sort((x, y) => x - y)).toEqual([
      2100, 3100,
    ]); // 1 billet + 11 € d'options ; 2 billets + 11 € d'options ; jamais les frais de service (1,12 € et 1,91 €)
    for (const o of [a, b]) {
      const apres = await db.order.findUniqueOrThrow({
        where: { id: o.order.id },
      });
      expect(apres.refundedMinor).toBe(apres.totalMinor);
      expect(apres.serviceFeeMinor).toBe(o.order.serviceFeeMinor);
      expect((await etat(o.jeton.id)).refunded).toBe(3);
      expect((await etat(o.vestiaire.id)).refunded).toBe(1);
      expect(
        (await db.order.findUniqueOrThrow({ where: { id: o.order.id } }))
          .status,
      ).toBe("REFUNDED");
    }
    // l'e-mail d'annulation donne le montant rendu, options comprises (31 €), jamais « intégralement » (RG-FEE-40)
    const { id } = await db.emailMessage.findFirstOrThrow({
      where: { orderId: a.order.id, template: "refund.cancelled" },
    });
    const dir = process.env.EMAIL_OUTBOX_DIR!;
    const file = (await readdir(dir)).find(
      (f) => f.includes(id) && f.endsWith(".json"),
    )!;
    const { text } = JSON.parse(await readFile(`${dir}/${file}`, "utf8")) as {
      text: string;
    };
    expect(text).toContain("Le prix de vos billets vous est remboursé");
    expect(text).toMatch(/31,00\s€/);
    expect(text).not.toMatch(/intégralement/);
  });

  it("annulation : une option payée est rendue aussi avec un billet gratuit, et sans billet du tout, jamais celle servie au bar", async () => {
    const s = await setup();
    await db.ticketType.update({
      where: { id: s.type.id },
      data: { priceMinor: 0 },
    });
    await db.eventOption.updateMany({
      where: { eventId: s.event.id },
      data: { standalone: true }, // vendables sans billet (RG-OPT-03)
    });
    const gratuit = await acheter(s, 1);
    const seules = await acheter(s, 0);
    await redeemOption(s.event.id, seules.jeton.id, 1, { staffName: "Bar" });
    await cancelEvent(s.ctx, s.event.id, "Salle indisponible", s.event.title);
    expect(appels.map((c) => c.montant).sort((x, y) => x - y)).toEqual([
      800, 1100,
    ]);
    for (const [o, rendu, jetons] of [
      [gratuit, 1100, 3],
      [seules, 800, 2],
    ] as const) {
      expect(
        await db.order.findUniqueOrThrow({ where: { id: o.order.id } }),
      ).toMatchObject({ refundedMinor: rendu });
      expect((await etat(o.jeton.id)).refunded).toBe(jetons);
      expect((await etat(o.vestiaire.id)).refunded).toBe(1);
      const { id } = await db.emailMessage.findFirstOrThrow({
        where: { orderId: o.order.id, template: "refund.cancelled" },
      });
      const dir = process.env.EMAIL_OUTBOX_DIR!;
      const file = (await readdir(dir)).find(
        (f) => f.includes(id) && f.endsWith(".json"),
      )!;
      const { text } = JSON.parse(await readFile(`${dir}/${file}`, "utf8")) as {
        text: string;
      };
      expect(text).toContain("Le prix de vos options vous est remboursé");
    }
    expect(
      await db.ticket.count({
        where: { orderId: gratuit.order.id, status: "VALID" },
      }),
    ).toBe(0);
  });

  it("demande de l'acheteur pour tous ses billets, approuvée : les options non retirées sont comptées au moment du remboursement", async () => {
    const s = await setup();
    const a = await acheter(s);
    const demande = await db.refund.create({
      data: {
        orderId: a.order.id,
        status: "REQUESTED",
        initiator: "BUYER",
        reason: "BUYER_REQUEST",
        amountMinor: 2000,
        items: {
          create: a.order.tickets.map((t) => ({
            ticketId: t.id,
            amountMinor: t.faceValueMinor,
          })),
        },
      },
    });
    await redeemOption(s.event.id, a.vestiaire.id, 1, {
      staffName: "Vestiaire",
    }); // servi entre la demande et l'approbation
    await approveRefund(s.ctx, demande.id, null);
    expect(appels.map((c) => c.montant)).toEqual([2000 + 3 * 300]); // le vestiaire servi n'est pas rendu
    expect(await etat(a.vestiaire.id)).toEqual({
      quantity: 1,
      redeemed: 1,
      refunded: 0,
    });
  });
});
