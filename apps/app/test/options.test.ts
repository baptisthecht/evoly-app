import { readdir, readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  noCommissionTerms,
  optionCommission,
  optionServiceFee,
} from "@evoly/core";
import { db } from "@/lib/db";
import { finalizeOrder, reserveOrder } from "@/server/checkout";
import { findOrgContext } from "@/server/context";
import { afterOrderPaid, getBuyerOrder } from "@/server/orders";
import {
  createOption,
  listOptions,
  optionsForScan,
  optionsForTicket,
  publicOptions,
  redeemOption,
  setOptionActive,
} from "@/server/options";

const DAY = 86_400_000;
const rid = () => Math.random().toString(36).slice(2, 10);

async function setup(plan: "pro" | "free") {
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
  if (plan === "pro")
    await db.subscription.create({
      data: { organizationId: org.id, planId: "pro", status: "ACTIVE" },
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
  return { event, type: event.ticketTypes[0]!, ctx };
}
const payer = async (orderId: string) => {
  await db.order.update({
    where: { id: orderId },
    data: {
      buyerEmail: `a.${rid()}@exemple.be`,
      buyerFirstName: "Alex",
      buyerLastName: "Martin",
    },
  });
  return finalizeOrder(orderId);
};

describe("options et consommations prépayées (section 9.29)", () => {
  it("frais de service des options : le pourcentage des billets, sans part fixe, avec le plafond ; plus aucune commission (RG-OPT-06)", () => {
    const terms = {
      planId: "pro",
      currency: "EUR",
      fixedMinor: 49,
      rateBps: 300,
      capMinor: 149,
    };
    expect(optionServiceFee(200, terms)).toBe(6); // 3 % de 2 €, sans les 0,49 € des billets
    expect(optionServiceFee(500, terms)).toBe(15);
    expect(optionServiceFee(0, terms)).toBe(0); // option comprise dans un tarif
    expect(optionServiceFee(10_000, terms)).toBe(149); // plafond des billets
    // l'organisateur ne paie plus de commission sur ses options
    const sansCommission = noCommissionTerms("pro", "EUR");
    expect(optionCommission(200, sansCommission)).toBe(0);
    expect(optionCommission(10_000, sansCommission)).toBe(0);
  });

  it("ouvert à toutes les organisations depuis la formule unique (RG-OPT-09 levée) : en Free, création acceptée, option à la vente, réservation avec ses frais de service", async () => {
    const s = await setup("free");
    expect(s.ctx.features).toContain("PREPAID_OPTIONS");
    const opt = await createOption(s.ctx, s.event.id, {
      name: "Jeton",
      price: "2",
    });
    expect(
      (await publicOptions(s.event.id, s.ctx.features)).map((o) => [
        o.name,
        o.priceMinor,
      ]),
    ).toEqual([["Jeton", 200]]);
    const r = await reserveOrder({
      eventId: s.event.id,
      lines: [{ ticketTypeId: s.type.id, quantity: 1 }],
      locale: "fr",
      options: [{ optionId: opt.id, quantity: 1 }],
    });
    // mêmes frais de service qu'ailleurs : 0,79 € pour le billet à 10 €, 0,06 € pour le jeton à 2 €
    expect([r.totalMinor, r.serviceFeeMinor, r.payableMinor]).toEqual([
      1200, 85, 1285,
    ]);
    expect(
      (await db.order.findUniqueOrThrow({ where: { id: r.orderId } }))
        .applicationFeeMinor,
    ).toBe(0);
  });

  it("achat avec options : total, frais de service payés en plus et commission nulle, stock et maximum respectés, réservation expirée qui libère, retrait atomique au bar (RG-OPT-01, RG-OPT-04)", async () => {
    const s = await setup("pro");
    const jeton = await createOption(s.ctx, s.event.id, {
      name: "Jeton boisson",
      price: "2",
      stock: "5",
      maxPerOrder: "4",
    });
    const panier = (quantity: number) => ({
      eventId: s.event.id,
      lines: [{ ticketTypeId: s.type.id, quantity: 1 }],
      locale: "fr",
      options: [{ optionId: jeton.id, quantity }],
    });
    const r = await reserveOrder(panier(3));
    const order = await db.order.findUniqueOrThrow({
      where: { id: r.orderId },
      include: { items: true, options: true },
    });
    expect(order.totalMinor).toBe(1000 + 3 * 200); // le prix des billets et des options, sans les frais
    expect(order.serviceFeeMinor).toBe(79 + 3 * 6); // billet : 0,49 € + 3 % de 10 € ; jetons : 3 % de 2 €, sans part fixe
    expect(order.applicationFeeMinor).toBe(0); // plus aucune commission
    expect(
      order.items.map((i) => [i.unitFeeMinor, i.unitServiceFeeMinor]),
    ).toEqual([[0, 79]]);
    expect(
      order.options.map((o) => [
        o.quantity,
        o.unitPriceMinor,
        o.unitFeeMinor,
        o.unitServiceFeeMinor,
      ]),
    ).toEqual([[3, 200, 0, 6]]);
    expect([r.totalMinor, r.serviceFeeMinor, r.payableMinor]).toEqual([
      1600, 97, 1697,
    ]); // l'acheteur paie le total et les frais en un seul paiement
    expect(r.options).toEqual([
      {
        optionId: jeton.id,
        name: "Jeton boisson",
        quantity: 3,
        unitPriceMinor: 200,
      },
    ]);
    await expect(reserveOrder(panier(3))).rejects.toMatchObject({
      code: "OPTION_SOLD_OUT",
    });
    await expect(reserveOrder(panier(5))).rejects.toMatchObject({
      code: "OPTION_MAX_EXCEEDED",
    });
    await reserveOrder(panier(2), new Date(Date.now() - 60 * 60_000)); // réservation d'il y a une heure, expirée
    expect((await publicOptions(s.event.id, s.ctx.features))[0]!.left).toBe(2); // elle ne retient plus rien
    expect(await payer(r.orderId)).toBe("PAID");
    const ticket = await db.ticket.findFirstOrThrow({
      where: { orderId: r.orderId },
    });
    const [ligne] = await optionsForTicket(s.event.id, ticket.id);
    expect(ligne).toMatchObject({
      name: "Jeton boisson",
      quantity: 3,
      left: 3,
    });
    expect(
      await redeemOption(s.event.id, ligne!.id, 2, { staffName: "Bar 1" }),
    ).toEqual({ left: 1 });
    const deuxTelephones = await Promise.allSettled([
      redeemOption(s.event.id, ligne!.id, 1),
      redeemOption(s.event.id, ligne!.id, 1),
    ]);
    expect(deuxTelephones.filter((x) => x.status === "fulfilled")).toHaveLength(
      1,
    );
    expect((await optionsForTicket(s.event.id, ticket.id))[0]!.left).toBe(0);
    expect(
      await db.optionRedemption.count({ where: { orderOptionId: ligne!.id } }),
    ).toBe(2);
    expect((await listOptions(s.ctx, s.event.id))[0]).toMatchObject({
      sold: 3,
      redeemed: 3,
    });
    await setOptionActive(s.ctx, s.event.id, jeton.id, false);
    expect(await publicOptions(s.event.id, s.ctx.features)).toEqual([]);
  });

  it("au bar : un billet scanné par son QR code ou son code court montre ses options ; un billet d'un autre événement est refusé (RG-OPT-03, RG-OPT-04)", async () => {
    const s = await setup("pro");
    const autre = await setup("pro");
    const jeton = await createOption(s.ctx, s.event.id, {
      name: "Jeton boisson",
      price: "2",
    });
    const r = await reserveOrder({
      eventId: s.event.id,
      lines: [{ ticketTypeId: s.type.id, quantity: 1 }],
      locale: "fr",
      options: [{ optionId: jeton.id, quantity: 2 }],
    });
    expect(await payer(r.orderId)).toBe("PAID");
    const ticket = await db.ticket.findFirstOrThrow({
      where: { orderId: r.orderId },
    });
    const parCode = await optionsForScan(s.event.id, { code: ticket.code });
    expect(parCode.options).toEqual([
      expect.objectContaining({ name: "Jeton boisson", quantity: 2, left: 2 }),
    ]);
    expect(
      (await optionsForScan(s.event.id, { shortCode: ticket.shortCode }))
        .options[0]!.left,
    ).toBe(2);
    await expect(
      optionsForScan(autre.event.id, { code: ticket.code }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("l'e-mail de confirmation et la page « Mes billets » montrent les options", async () => {
    const s = await setup("pro");
    const jeton = await createOption(s.ctx, s.event.id, {
      name: "Jeton boisson",
      price: "2",
    });
    const r = await reserveOrder({
      eventId: s.event.id,
      lines: [{ ticketTypeId: s.type.id, quantity: 1 }],
      locale: "fr",
      options: [{ optionId: jeton.id, quantity: 3 }],
    });
    const email = `opt.${rid()}@exemple.be`;
    await db.order.update({
      where: { id: r.orderId },
      data: {
        buyerEmail: email,
        buyerFirstName: "Alex",
        buyerLastName: "Martin",
      },
    });
    expect(await finalizeOrder(r.orderId)).toBe("PAID");
    await afterOrderPaid(r.orderId); // comme après la validation d'un paiement Mollie
    const msg = await db.emailMessage.findFirst({
      where: { toEmail: email },
      orderBy: { queuedAt: "desc" },
      select: { id: true },
    });
    expect(msg).not.toBeNull();
    const dir = process.env.EMAIL_OUTBOX_DIR!;
    const file = (await readdir(dir)).find(
      (f) => f.includes(msg!.id) && f.endsWith(".json"),
    );
    const { text } = JSON.parse(await readFile(`${dir}/${file}`, "utf8")) as {
      text: string;
    };
    expect(text).toContain("Jeton boisson");
    const order = await getBuyerOrder(r.orderId);
    expect(order.options).toEqual([
      expect.objectContaining({
        quantity: 3,
        redeemed: 0,
        option: { name: "Jeton boisson" },
      }),
    ]);
  });
});
