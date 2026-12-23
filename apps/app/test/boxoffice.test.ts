import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  cashHandOver,
  cashReport,
  cashReportCsv,
  qrSaleStatus,
  sellCash,
  shortDevice,
  startQrSale,
} from "@/server/boxOffice";
import { waitlistCsv } from "@/server/waitlist";
import {
  finalizeOrder,
  reservationByToken,
  reserveOrder,
} from "@/server/checkout";
import { refundTickets } from "@/server/refunds";
import { findOrgContext } from "@/server/context";
import {
  createScannerLink,
  resolveScannerLink,
  scannerManifest,
  scannerToken,
} from "@/server/scanner";
import { POST as sellRoute } from "@/app/api/scanner/[token]/sell/route";

const DAY = 86_400_000;
const rid = () => Math.random().toString(36).slice(2, 10);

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
          quantity: 5,
        },
      },
    },
    include: { ticketTypes: true },
  });
  const lien = (data: {
    canSell?: boolean;
    checkOnly?: boolean;
    label?: string;
  }) =>
    db.scannerLink.create({
      data: {
        eventId: event.id,
        tokenHash: `h-${rid()}`,
        label: data.label ?? "Entrée principale",
        expiresAt: new Date(Date.now() + 30 * DAY),
        createdById: owner.id,
        canSell: !!data.canSell,
        checkOnly: !!data.checkOnly,
      },
    });
  const ctx = {
    ...(await findOrgContext(owner.id, org.slug))!,
    user: { id: owner.id, name: owner.name ?? "", email: owner.email },
  };
  return { event, type: event.ticketTypes[0]!, lien, ctx };
}

describe("vente sur place en espèces (section 9.27)", () => {
  it("vente enregistrée sans commission ni frais de service, billets entrés, stock partagé, e-mail facultatif, droits du lien, rapport de caisse (RG-POS-01, RG-POS-02, RG-POS-03, RG-POS-04, RG-POS-05, RG-POS-07)", async () => {
    const s = await setup();
    const caisse = await s.lien({ canSell: true, label: "Caisse 1" });
    const r = await sellCash(caisse, {
      lines: [{ ticketTypeId: s.type.id, quantity: 2 }],
      deviceId: "tel-1",
    });
    expect(r.tickets).toBe(2);
    const order = await db.order.findUniqueOrThrow({
      where: { id: r.orderId },
      include: { tickets: true, items: true },
    });
    expect(order).toMatchObject({
      status: "PAID",
      source: "BOX_OFFICE",
      boxOfficeMode: "CASH",
      applicationFeeMinor: 0,
      serviceFeeMinor: 0, // en espèces : aucun frais de service pour le client
      soldByLinkId: caisse.id,
      totalMinor: 2000,
    });
    expect(order.items).toEqual([
      expect.objectContaining({ unitServiceFeeMinor: 0, unitFeeMinor: 0 }),
    ]);
    expect(order.tickets.every((t) => t.status === "CHECKED_IN")).toBe(true);
    expect(
      await db.checkIn.count({
        where: { scannerLinkId: caisse.id, result: "VALID" },
      }),
    ).toBe(2);
    expect(
      (await db.ticketType.findUniqueOrThrow({ where: { id: s.type.id } }))
        .quantitySold,
    ).toBe(2);
    // avec un e-mail : le client reçoit ses billets
    const email = `client.${rid()}@exemple.be`;
    await sellCash(caisse, {
      lines: [{ ticketTypeId: s.type.id, quantity: 1 }],
      email,
    });
    expect(
      await db.emailMessage.count({ where: { toEmail: email } }),
    ).toBeGreaterThanOrEqual(1);
    // droits du lien : pas de vente sans autorisation, ni avec un lien de vérification seule
    await expect(
      sellCash(await s.lien({}), {
        lines: [{ ticketTypeId: s.type.id, quantity: 1 }],
      }),
    ).rejects.toMatchObject({ code: "BOX_OFFICE_FORBIDDEN" });
    await expect(
      sellCash(
        { ...(await s.lien({ canSell: true })), checkOnly: true },
        { lines: [{ ticketTypeId: s.type.id, quantity: 1 }] },
      ),
    ).rejects.toMatchObject({ code: "BOX_OFFICE_FORBIDDEN" });
    // même stock que la vente en ligne : 2 places restent, pas une de plus
    await sellCash(caisse, {
      lines: [{ ticketTypeId: s.type.id, quantity: 2 }],
    });
    await expect(
      sellCash(caisse, { lines: [{ ticketTypeId: s.type.id, quantity: 1 }] }),
    ).rejects.toThrow();
    const rapport = await cashReport(s.ctx, s.event.id);
    expect(rapport.reduce((n, r) => n + r.sales, 0)).toBe(3);
    expect(rapport.reduce((n, r) => n + r.amountMinor, 0)).toBe(5000);
    expect(
      rapport.every((r) => r.label === "Caisse 1" && r.mode === "CASH"),
    ).toBe(true);
    expect(rapport.some((r) => r.device === "TEL1")).toBe(true); // l'appareil de la première vente (RG-POS-07)
  });

  it("paiement par QR code : places réservées, frais de service comme en ligne (RG-FEE-01), page de paiement par le jeton, suivi réservé au lien, billets entrés une fois payé (RG-POS-03, RG-POS-04)", async () => {
    const s = await setup();
    const caisse = await s.lien({ canSell: true, label: "Caisse QR" });
    const q = await startQrSale(caisse, {
      lines: [{ ticketTypeId: s.type.id, quantity: 1 }],
    });
    expect(q.url).toContain("/payer/");
    expect(q.qrSvg.startsWith("<svg")).toBe(true);
    const order = await db.order.findUniqueOrThrow({
      where: { id: q.orderId },
    });
    expect(order).toMatchObject({
      status: "PENDING",
      source: "BOX_OFFICE",
      boxOfficeMode: "QR",
      soldByLinkId: caisse.id,
      applicationFeeMinor: 0, // plus de commission
      serviceFeeMinor: 79, // frais de service habituels : 0,49 € + 3 % de 10 €
    });
    const r = await reservationByToken(q.url.split("/payer/")[1]!);
    expect(r).toMatchObject({
      orderId: q.orderId,
      totalMinor: 1000,
      serviceFeeMinor: 79,
      payableMinor: 1079, // ce que le client paie sur son téléphone
      lines: [expect.objectContaining({ name: "Entrée", quantity: 1 })],
    });
    expect(await qrSaleStatus(caisse, q.orderId)).toEqual({
      status: "PENDING",
    });
    await expect(
      qrSaleStatus(await s.lien({ canSell: true }), q.orderId),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await db.order.update({
      where: { id: q.orderId },
      data: {
        buyerEmail: `client.${rid()}@exemple.be`,
        buyerFirstName: "Alex",
        buyerLastName: "Martin",
      },
    });
    expect(await finalizeOrder(q.orderId)).toBe("PAID"); // comme après la validation du paiement par Mollie
    expect(await qrSaleStatus(caisse, q.orderId)).toEqual({
      status: "PAID",
      tickets: 1,
    });
    expect(await qrSaleStatus(caisse, q.orderId)).toEqual({
      status: "PAID",
      tickets: 1,
    });
    expect(
      (await db.ticket.findFirstOrThrow({ where: { orderId: q.orderId } }))
        .status,
    ).toBe("CHECKED_IN");
  });

  it("remboursement d'une vente en espèces depuis le tableau de bord, sans passer par Mollie (RG-POS-08)", async () => {
    const s = await setup();
    const caisse = await s.lien({ canSell: true });
    const v = await sellCash(caisse, {
      lines: [{ ticketTypeId: s.type.id, quantity: 1 }],
    });
    const ticket = await db.ticket.findFirstOrThrow({
      where: { orderId: v.orderId },
    });
    await refundTickets(s.ctx, v.orderId, [ticket.id], "OTHER", null);
    const refund = await db.refund.findFirstOrThrow({
      where: { orderId: v.orderId },
    });
    expect(refund.status).toBe("SUCCEEDED");
    expect(
      (await db.order.findUniqueOrThrow({ where: { id: v.orderId } })).status,
    ).toBe("REFUNDED");
  });

  it("exports pour Excel : rapport de caisse vente par vente avec son total (RG-POS-07), liste d'attente avec son rang, sans les désinscrits (RG-ATT-06)", async () => {
    const s = await setup();
    const caisse = await s.lien({ canSell: true, label: "Caisse bar" });
    await sellCash(caisse, {
      lines: [{ ticketTypeId: s.type.id, quantity: 2 }],
      email: "client@exemple.be",
    });
    const rapport = await cashReportCsv(s.ctx, s.event.id);
    expect(rapport.startsWith("\uFEFF")).toBe(true); // Excel reconnaît l'UTF-8
    const lignes = rapport.trim().split("\r\n");
    expect(lignes[0]).toContain(
      '"Caisse";"Appareil";"Mode";"Référence";"Billets"',
    );
    expect(lignes[1]).toMatch(/"Caisse bar";"";"Espèces";"EVO-[^"]+";"2"/); // vente sans appareil connu
    expect(lignes.at(-1)).toMatch(/^"Total";"";"";"";"1 vente\(s\)";"2"/);
    expect(rapport).not.toContain("client@exemple.be"); // document comptable : aucune donnée de l'acheteur

    const inscrit = (
      email: string,
      status: "WAITING" | "OFFERED" | "PURCHASED" | "CANCELLED",
    ) =>
      db.waitlistEntry.create({
        data: {
          eventId: s.event.id,
          ticketTypeId: s.type.id,
          email,
          status,
          token: `t-${Math.random().toString(36).slice(2)}`,
        },
      });
    await inscrit("premier@exemple.be", "OFFERED");
    await inscrit("parti@exemple.be", "CANCELLED");
    await inscrit("second@exemple.be", "WAITING");
    await inscrit("acheteur@exemple.be", "PURCHASED");
    const liste = await waitlistCsv(s.ctx, s.event.id);
    expect(liste).toMatch(/"1";"premier@exemple\.be";"1";"Place proposée"/);
    expect(liste).toMatch(/"2";"second@exemple\.be";"1";"En attente"/);
    expect(liste).toMatch(/"";"acheteur@exemple\.be";"1";"Achetée"/);
    expect(liste).not.toContain("parti@exemple.be"); // désinscrit : jamais exporté
  });

  it("rapport de caisse par caisse, par appareil et par mode ; espèces à remettre nettes des remboursements, sans le QR code ; export avec l'appareil (RG-POS-07)", async () => {
    const s = await setup();
    // tarif propre au test, avec assez de places pour ses 7 billets (le stock refuserait sinon le panier)
    const tarif = await db.ticketType.create({
      data: {
        eventId: s.event.id,
        name: "Caisse",
        priceMinor: 1500,
        currency: "EUR",
        quantity: 50,
      },
    });
    const prix = tarif.priceMinor;
    const bar = await s.lien({ canSell: true, label: "Bar" });
    const entree = await s.lien({ canSell: true, label: "Entrée" });
    const vend = (link: typeof bar, quantity: number, deviceId: string) =>
      sellCash(link, {
        lines: [{ ticketTypeId: tarif.id, quantity }],
        deviceId,
      });
    await vend(bar, 1, "aaaa-1111");
    const double = await vend(bar, 2, "aaaa-1111");
    await vend(bar, 1, "bbbb-2222");
    await vend(entree, 1, "cccc-3333");
    const rembourse = await vend(entree, 1, "cccc-3333");
    const qr = await startQrSale(bar, {
      lines: [{ ticketTypeId: tarif.id, quantity: 1 }],
      deviceId: "aaaa-1111",
    });
    expect(await finalizeOrder(qr.orderId)).toBe("PAID"); // comme après la validation du paiement par Mollie : billets créés
    // remboursements en espèces (RG-POS-08) : un billet sur deux au bar, toute une vente à l'entrée
    await db.order.update({
      where: { id: double.orderId },
      data: { refundedMinor: prix, status: "PARTIALLY_REFUNDED" },
    });
    await db.order.update({
      where: { id: rembourse.orderId },
      data: { refundedMinor: prix, status: "REFUNDED" },
    });

    const rows = await cashReport(s.ctx, s.event.id);
    expect(rows).toEqual([
      {
        label: "Bar",
        device: "1111",
        mode: "CASH",
        sales: 2,
        amountMinor: 3 * prix - prix,
      },
      { label: "Bar", device: "1111", mode: "QR", sales: 1, amountMinor: prix },
      {
        label: "Bar",
        device: "2222",
        mode: "CASH",
        sales: 1,
        amountMinor: prix,
      },
      {
        label: "Entrée",
        device: "3333",
        mode: "CASH",
        sales: 1,
        amountMinor: prix,
      }, // la vente remboursée en entier n'y figure plus
    ]);
    expect(cashHandOver(rows)).toEqual([
      { label: "Bar", device: "1111", amountMinor: 2 * prix }, // le QR code passe par Mollie : rien à remettre
      { label: "Bar", device: "2222", amountMinor: prix },
      { label: "Entrée", device: "3333", amountMinor: prix },
    ]);

    const lignes = (await cashReportCsv(s.ctx, s.event.id))
      .trim()
      .split("\r\n");
    expect(lignes).toHaveLength(1 + 6 + 1); // en-tête, six ventes (y compris la remboursée), total
    expect(lignes.filter((l) => /"Bar";"1111";"Espèces"/.test(l))).toHaveLength(
      2,
    );
    expect(lignes.filter((l) => /"Bar";"1111";"QR code"/.test(l))).toHaveLength(
      1,
    );
    expect(
      lignes.filter((l) => /"Entrée";"3333";"Espèces"/.test(l)),
    ).toHaveLength(2);
    const total = 7 * prix,
      rendu = 2 * prix;
    expect(lignes.at(-1)).toBe(
      `"Total";"";"";"";"6 vente(s)";"7";"${(total / 100).toFixed(2)}";"${(rendu / 100).toFixed(2)}";"${((total - rendu) / 100).toFixed(2)}";"EUR"`,
    );
  });

  it("appareil lisible et espèces à remettre : cas limites (RG-POS-07)", () => {
    expect([
      shortDevice(null),
      shortDevice(undefined),
      shortDevice(""),
      shortDevice("ab"),
      shortDevice("--"),
      shortDevice("3f2b-9c7a"),
    ]).toEqual([null, null, null, "AB", "?", "9C7A"]);
    expect(cashHandOver([])).toEqual([]);
    expect(
      cashHandOver([
        {
          label: "Bar",
          device: null,
          mode: "CASH",
          sales: 1,
          amountMinor: 500,
        },
        {
          label: "Bar",
          device: null,
          mode: "CASH",
          sales: 2,
          amountMinor: 700,
        },
        {
          label: "Bar",
          device: null,
          mode: "QR",
          sales: 4,
          amountMinor: 9_999,
        },
      ]),
    ).toEqual([{ label: "Bar", device: null, amountMinor: 1200 }]);
  });
});

describe("vente à l'entrée, pendant l'événement (RG-POS-09)", () => {
  const HOUR = 3_600_000;
  const une = (s: Awaited<ReturnType<typeof setup>>, quantity = 1) => [
    { ticketTypeId: s.type.id, quantity },
  ];
  const enLigne = (s: Awaited<ReturnType<typeof setup>>) =>
    reserveOrder({ eventId: s.event.id, lines: une(s), locale: "fr" });
  const commence = (eventId: string, ilYA: number) =>
    db.event.update({
      where: { id: eventId },
      data: { startsAt: new Date(Date.now() - ilYA) },
    });
  /** Le lien de la caisse, comme le téléphone de l'équipe l'ouvre. */
  const caisseDe = async (s: Awaited<ReturnType<typeof setup>>) => {
    const { id } = await createScannerLink(s.ctx, s.event.id, {
      label: "Entrée",
      duration: "24H",
      allowManualSearch: true,
      canSell: true,
    });
    const token = scannerToken(id);
    const { link } = (await resolveScannerLink(token))!;
    return {
      link,
      catalogue: async () => (await scannerManifest(link)).sale!,
      vendre: async (body: Record<string, unknown>) => {
        const res = await sellRoute(
          new Request(`http://scanner.localhost/api/scanner/${token}/sell`, {
            method: "POST",
            body: JSON.stringify({ action: "cash", lines: [], ...body }),
          }),
          { params: Promise.resolve({ token }) },
        );
        return { status: res.status, body: await res.json() };
      },
    };
  };

  it("sans date de fermeture : l'événement commencé, la vente en ligne est fermée ; la caisse vend en espèces et par QR code, jusqu'au bout de la nuit", async () => {
    const s = await setup();
    const caisse = await s.lien({ canSell: true });
    await commence(s.event.id, HOUR);
    await expect(enLigne(s)).rejects.toMatchObject({
      errors: [{ code: "EVENT_SALES_ENDED" }],
    });
    expect((await sellCash(caisse, { lines: une(s) })).tickets).toBe(1);
    const q = await startQrSale(caisse, { lines: une(s) });
    await db.order.update({
      where: { id: q.orderId },
      data: {
        buyerEmail: `client.${rid()}@exemple.be`,
        buyerFirstName: "Alex",
        buyerLastName: "Martin",
      },
    });
    expect(await finalizeOrder(q.orderId)).toBe("PAID"); // le client a payé sur son téléphone
    expect(await qrSaleStatus(caisse, q.orderId)).toEqual({
      status: "PAID",
      tickets: 1,
    });
    // huit heures plus tard, au-delà de la durée par défaut d'un événement (RG-EVT-06) : seul le lien ferme la caisse
    await commence(s.event.id, 8 * HOUR);
    expect((await sellCash(caisse, { lines: une(s) })).tickets).toBe(1);
  });

  it("vente en ligne fermée la veille par l'organisateur : la caisse vend, avant et pendant l'événement, avec les places qui restent", async () => {
    const s = await setup();
    const caisse = await caisseDe(s);
    await db.event.update({
      where: { id: s.event.id },
      data: { salesEndAt: new Date(Date.now() - DAY) },
    });
    await expect(enLigne(s)).rejects.toMatchObject({
      errors: [{ code: "EVENT_SALES_ENDED" }],
    });
    expect(await caisse.catalogue()).toMatchObject({
      open: true,
      ticketTypes: [{ id: s.type.id, remaining: 5 }],
    });
    expect(await caisse.vendre({ lines: une(s, 2) })).toMatchObject({
      status: 200,
      body: { tickets: 2 },
    });
    await commence(s.event.id, HOUR);
    expect((await caisse.catalogue()).ticketTypes[0]!.remaining).toBe(3);
    expect(await caisse.vendre({ lines: une(s, 3) })).toMatchObject({
      status: 200,
      body: { tickets: 3 },
    });
    // plus de place : la raison part avec le refus, pour le vendeur (RG-POS-01)
    expect(await caisse.vendre({ lines: une(s) })).toEqual({
      status: 409,
      body: {
        error: "NOT_ENOUGH_STOCK",
        detail: { ticketTypeId: s.type.id, available: 0 },
      },
    });
  });

  it("un groupe de douze à l'entrée : le maximum par commande, fait pour les acheteurs en ligne, ne vaut pas à la caisse", async () => {
    const s = await setup();
    const caisse = await s.lien({ canSell: true });
    await db.ticketType.update({
      where: { id: s.type.id },
      data: { quantity: 50, maxPerOrder: 4 },
    });
    await expect(
      reserveOrder({ eventId: s.event.id, lines: une(s, 12), locale: "fr" }),
    ).rejects.toThrow();
    expect((await sellCash(caisse, { lines: une(s, 12) })).tickets).toBe(12);
  });

  it("ventes en pause ou pas encore ouvertes : la caisse ne vend pas, et sa liste le dit", async () => {
    const s = await setup();
    const caisse = await caisseDe(s);
    await db.event.update({
      where: { id: s.event.id },
      data: { status: "SALES_PAUSED" },
    });
    expect((await caisse.catalogue()).open).toBe(false);
    expect(await caisse.vendre({ lines: une(s) })).toMatchObject({
      status: 409,
      body: { error: "EVENT_NOT_ON_SALE" },
    });
    await db.event.update({
      where: { id: s.event.id },
      data: {
        status: "PUBLISHED",
        salesStartAt: new Date(Date.now() + DAY),
      },
    });
    expect((await caisse.catalogue()).open).toBe(false);
    expect(await caisse.vendre({ lines: une(s) })).toMatchObject({
      status: 409,
      body: { error: "EVENT_SALES_NOT_STARTED" },
    });
  });

  it("paiements en ligne de l'organisation : la caisse sait si un client peut payer un QR code (RG-ONB-03)", async () => {
    const s = await setup();
    const caisse = await caisseDe(s);
    expect((await caisse.catalogue()).payOnline).toBe(false); // aucun compte de paiement : espèces seulement
    await db.mollieAccount.create({
      data: {
        organizationId: s.event.organizationId,
        mollieOrganizationId: `org_${rid()}`,
        refreshToken: "jeton-chiffre",
        profileId: `pfl_${rid()}`,
        profileStatus: "verified",
        methods: ["bancontact"],
        onboardingStatus: "COMPLETED",
        canReceivePayments: true,
      },
    });
    expect((await caisse.catalogue()).payOnline).toBe(true);
  });

  it("un tarif garde ses propres dates : la prévente fermée n'est plus proposée à la caisse, un tarif « sur place » y arrive à son heure", async () => {
    const s = await setup();
    const caisse = await caisseDe(s);
    await commence(s.event.id, HOUR);
    await db.ticketType.update({
      where: { id: s.type.id },
      data: { salesEndAt: new Date(Date.now() - DAY) },
    });
    const tarif = (name: string, salesStartAt: Date) =>
      db.ticketType.create({
        data: {
          eventId: s.event.id,
          name,
          priceMinor: 1500,
          currency: "EUR",
          quantity: 20,
          salesStartAt,
        },
      });
    const surPlace = await tarif("Sur place", new Date(Date.now() - HOUR));
    await tarif("Après minuit", new Date(Date.now() + HOUR));
    expect((await caisse.catalogue()).ticketTypes.map((t) => t.name)).toEqual([
      "Sur place",
    ]);
    expect(await caisse.vendre({ lines: une(s) })).toMatchObject({
      status: 409,
      body: { error: "SALES_ENDED" },
    });
    expect(
      await caisse.vendre({
        lines: [{ ticketTypeId: surPlace.id, quantity: 1 }],
      }),
    ).toMatchObject({ status: 200, body: { totalMinor: 1500 } });
  });

  it("liste d'attente : les places gardées aux inscrits se vendent à la caisse dès que la vente en ligne est fermée, pas avant (RG-ATT-02)", async () => {
    const s = await setup();
    const caisse = await caisseDe(s);
    await db.waitlistEntry.create({
      data: {
        eventId: s.event.id,
        ticketTypeId: s.type.id,
        email: `inscrit.${rid()}@exemple.be`,
        status: "WAITING",
        token: `t-${rid()}`,
      },
    });
    // la vente en ligne est ouverte : un inscrit peut encore acheter, sa place lui est gardée
    expect((await caisse.catalogue()).ticketTypes[0]!.remaining).toBe(0);
    expect(await caisse.vendre({ lines: une(s) })).toMatchObject({
      status: 409,
      body: { error: "NOT_ENOUGH_STOCK" },
    });
    await commence(s.event.id, HOUR);
    expect((await caisse.catalogue()).ticketTypes[0]!.remaining).toBe(5);
    expect(await caisse.vendre({ lines: une(s) })).toMatchObject({
      status: 200,
      body: { tickets: 1 },
    });
  });

  it("adresse e-mail du client mal saisie : refusée avec sa raison, rien n'est vendu (RG-POS-05)", async () => {
    const s = await setup();
    const caisse = await caisseDe(s);
    expect(
      await caisse.vendre({ lines: une(s), email: "client@exemple" }),
    ).toEqual({ status: 400, body: { error: "ORDER_EMAIL_INVALID" } });
    expect((await caisse.catalogue()).ticketTypes[0]!.remaining).toBe(5);
  });
});
