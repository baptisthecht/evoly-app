import { describe, expect, it } from "vitest";
import {
  isEuCountry,
  noCommissionTerms,
  optionServiceFee,
  ticketCommission,
  orderServiceFees,
  priceOrder,
  SERVICE_FEE_EUR_TERMS,
  SERVICE_FEE_LIMITS,
  serviceFeeVat,
  serviceFeeVatReport,
  ticketServiceFee,
  validServiceFeeGrid,
  type ServiceFeeVatOrder,
  type TicketTypeForSale,
} from "../src";

const grid = SERVICE_FEE_EUR_TERMS.free;
const partner = SERVICE_FEE_EUR_TERMS.partner;
const belgium = serviceFeeVat({
  eventCountry: "BE",
  organizationCountry: "BE",
});

describe("frais de service d'un billet (RG-FEE-01 à 03, RG-FEE-05)", () => {
  it.each([
    // 0,49 € + 3 % du prix payé, plafond 1,49 € (exemples de docs/FRAIS_DE_SERVICE.md)
    [100, 52],
    [500, 64],
    [1000, 79],
    [2000, 109],
    [3000, 139],
    [3334, 149],
    [10000, 149],
  ])("billet à %i centimes : %i centimes de frais", (price, fee) => {
    expect(ticketServiceFee(price, grid)).toBe(fee);
  });

  it("arrondit au centime le plus proche, 0,5 vers le haut", () => {
    // 0,49 + 3 % de 0,50 = 0,505 ; 0,49 + 3 % de 0,49 = 0,5047
    expect(ticketServiceFee(50, grid)).toBe(51);
    expect(ticketServiceFee(49, grid)).toBe(50);
  });

  it("atteint le plafond à 33,34 € et pas avant", () => {
    expect(ticketServiceFee(3316, grid)).toBe(148);
    expect(ticketServiceFee(3317, grid)).toBe(149);
    expect(ticketServiceFee(3334, grid)).toBe(149);
  });

  it("un billet gratuit n'a aucun frais", () => {
    expect(ticketServiceFee(0, grid)).toBe(0);
  });

  it("l'offre Partenaire n'a aucun frais de service", () => {
    expect(ticketServiceFee(1000, partner)).toBe(0);
    expect(ticketServiceFee(10000, partner)).toBe(0);
  });

  it("refuse un prix négatif ou non entier", () => {
    expect(() => ticketServiceFee(-1, grid)).toThrow();
    expect(() => ticketServiceFee(9.5, grid)).toThrow();
  });
});

describe("frais de service d'une option (RG-OPT-06)", () => {
  it("3 % du prix, sans part fixe, dans le plafond des billets", () => {
    expect(optionServiceFee(200, grid)).toBe(6);
    expect(optionServiceFee(1000, grid)).toBe(30);
    expect(optionServiceFee(10000, grid)).toBe(149);
    expect(optionServiceFee(0, grid)).toBe(0);
    expect(optionServiceFee(1000, partner)).toBe(0);
  });

  it("plus aucune commission n'est prélevée à l'organisateur", () => {
    const none = noCommissionTerms("free", "EUR");
    expect(none).toEqual({
      planId: "free",
      currency: "EUR",
      fixedMinor: 0,
      rateBps: 0,
      capMinor: 0,
    });
    expect(ticketCommission(5000, none)).toBe(0);
  });
});

describe("TVA des frais de service (RG-FEE-32, RG-FEE-33)", () => {
  it("événement en Belgique : TVA belge de 21 %, déclaration belge", () => {
    expect(belgium).toEqual({
      country: "BE",
      rateBps: 2100,
      mention: "BE_VAT",
    });
  });

  it("suit le pays de l'événement, pas celui de l'organisation : taux normal du pays, guichet unique", () => {
    expect(
      serviceFeeVat({ eventCountry: "FR", organizationCountry: "BE" }),
    ).toEqual({ country: "FR", rateBps: 2000, mention: "OSS" });
    expect(
      serviceFeeVat({ eventCountry: "lu", organizationCountry: "BE" }),
    ).toEqual({ country: "LU", rateBps: 1700, mention: "OSS" });
    expect(
      serviceFeeVat({ eventCountry: "BE", organizationCountry: "FR" }).mention,
    ).toBe("BE_VAT");
  });

  it("événement sans pays (en ligne) : pays de l'organisation", () => {
    expect(
      serviceFeeVat({ eventCountry: null, organizationCountry: "de" }),
    ).toEqual({ country: "DE", rateBps: 1900, mention: "OSS" });
    expect(
      serviceFeeVat({ eventCountry: "  ", organizationCountry: "BE" }).country,
    ).toBe("BE");
    expect(serviceFeeVat({ organizationCountry: "NL" }).rateBps).toBe(2100);
  });

  it("pays hors de l'Union : aucune TVA calculée", () => {
    expect(
      serviceFeeVat({ eventCountry: "CH", organizationCountry: "BE" }),
    ).toEqual({ country: "CH", rateBps: 0, mention: "OUTSIDE_EU" });
    expect(serviceFeeVat({ organizationCountry: "GB" }).mention).toBe(
      "OUTSIDE_EU",
    );
  });

  it("pays de l'Union dont le taux n'est pas connu : refus, plutôt qu'une TVA fausse", () => {
    expect(() =>
      serviceFeeVat({ eventCountry: "PL", organizationCountry: "BE" }),
    ).toThrow("PL");
  });

  it("reconnaît les pays de l'Union", () => {
    expect(isEuCountry("be")).toBe(true);
    expect(isEuCountry("PL")).toBe(true);
    expect(isEuCountry("GB")).toBe(false);
    expect(isEuCountry("CH")).toBe(false);
  });
});

describe("frais de service d'une commande (RG-FEE-06)", () => {
  const line = (unitPaidMinor: number, quantity: number, id = "t") => ({
    ticketTypeId: id,
    tierId: null,
    quantity,
    unitPaidMinor,
  });

  it("billet à 10 € en Belgique : l'acheteur paie 10,79 €, dont 0,14 € de TVA sur les frais", () => {
    const fees = orderServiceFees([line(1000, 1)], grid, belgium);
    expect(fees.ticketsMinor).toBe(1000);
    expect(fees.serviceFeeMinor).toBe(79);
    expect(fees.buyerTotalMinor).toBe(1079);
    expect(fees.vatMinor).toBe(14);
    expect(fees.exclVatMinor).toBe(65);
  });

  it("additionne les frais de chaque billet : deux entrées à 10 € et un billet gratuit", () => {
    const fees = orderServiceFees(
      [line(1000, 2, "entree"), line(0, 1, "enfant")],
      grid,
      belgium,
    );
    expect(fees.lines).toEqual([
      {
        ticketTypeId: "entree",
        tierId: null,
        quantity: 2,
        unitFeeMinor: 79,
        lineFeeMinor: 158,
      },
      {
        ticketTypeId: "enfant",
        tierId: null,
        quantity: 1,
        unitFeeMinor: 0,
        lineFeeMinor: 0,
      },
    ]);
    expect(fees.ticketsMinor).toBe(2000);
    expect(fees.serviceFeeMinor).toBe(158);
    expect(fees.buyerTotalMinor).toBe(2158);
    expect(fees.vatMinor).toBe(27);
  });

  it("le plafond vaut par billet, pas par commande", () => {
    const fees = orderServiceFees([line(5000, 4)], grid, belgium);
    expect(fees.serviceFeeMinor).toBe(4 * 149);
    expect(fees.buyerTotalMinor).toBe(20000 + 596);
  });

  it("commande gratuite : aucun frais, rien à payer", () => {
    const fees = orderServiceFees([line(0, 3)], grid, belgium);
    expect(fees.serviceFeeMinor).toBe(0);
    expect(fees.vatMinor).toBe(0);
    expect(fees.buyerTotalMinor).toBe(0);
  });

  it("offre Partenaire : l'acheteur paie le prix des billets", () => {
    const fees = orderServiceFees([line(1000, 2)], partner, belgium);
    expect(fees.serviceFeeMinor).toBe(0);
    expect(fees.buyerTotalMinor).toBe(2000);
  });

  it("la TVA suit le pays de l'événement : 20 % en France", () => {
    const france = serviceFeeVat({
      eventCountry: "FR",
      organizationCountry: "BE",
    });
    const fees = orderServiceFees([line(1000, 1)], grid, france);
    expect(fees.vatMinor).toBe(13);
    expect(fees.exclVatMinor).toBe(66);
  });

  it("fige la grille et la TVA dans la commande (RG-FEE-04)", () => {
    expect(orderServiceFees([line(1000, 1)], grid, belgium).snapshot).toEqual({
      planId: "free",
      currency: "EUR",
      fixedMinor: 49,
      rateBps: 300,
      capMinor: 149,
      vatCountry: "BE",
      vatRateBps: 2100,
      vatMention: "BE_VAT",
    });
  });

  it("part du prix payé après code promo (RG-FEE-02), sur les lignes du chiffrage de la commande", () => {
    const ticketType: TicketTypeForSale = {
      id: "entree",
      name: "Entrée",
      priceMinor: 2000,
      status: "ACTIVE",
      visibility: "VISIBLE",
      minPerOrder: 1,
      maxPerOrder: 10,
      tiers: [],
      quantity: null,
      quantitySold: 0,
      quantityHeld: 0,
    };
    const priced = priceOrder(
      [ticketType],
      [{ ticketTypeId: "entree", quantity: 2 }],
      grid,
      new Date("2026-12-13T12:00:00Z"),
      {
        promo: {
          id: "p",
          eventId: "e",
          code: "MOITIE",
          discountType: "PERCENT",
          percentOffBps: 5000,
          ticketTypeIds: [],
          usedCount: 0,
          isActive: true,
        },
      },
    );
    const fees = orderServiceFees(priced.lines, grid, belgium);
    expect(fees.ticketsMinor).toBe(priced.totalMinor);
    // billet à 20 € payé 10 € : 0,49 + 3 % de 10 €, pas de 20 €
    expect(priced.lines[0]!.unitPaidMinor).toBe(1000);
    expect(fees.lines[0]!.unitFeeMinor).toBe(79);
    expect(fees.buyerTotalMinor).toBe(2158);
  });
});

describe("déclaration de TVA des frais de service (RG-FEE-34)", () => {
  const order = (o: Partial<ServiceFeeVatOrder>): ServiceFeeVatOrder => ({
    currency: "EUR",
    totalMinor: 1000,
    refundedMinor: 0,
    serviceFeeMinor: 79,
    serviceFeeVatBps: 2100,
    serviceFeeVatCountry: "BE",
    ...o,
  });

  it("par pays, devise et taux : TTC, TVA calculée commande par commande, hors TVA ; commandes sans frais ignorées", () => {
    const rows = serviceFeeVatReport([
      order({}),
      order({}),
      order({ serviceFeeVatCountry: "FR", serviceFeeVatBps: 2000 }),
      order({ serviceFeeMinor: 0 }),
      order({
        currency: "CHF",
        serviceFeeVatCountry: "CH",
        serviceFeeVatBps: 0,
      }),
      order({ serviceFeeVatCountry: null, serviceFeeVatBps: 0 }),
      order({ serviceFeeVatBps: 600 }),
    ]);
    expect(rows.map((r) => [r.country, r.currency, r.vatRateBps])).toEqual([
      [null, "EUR", 0],
      ["BE", "EUR", 600],
      ["BE", "EUR", 2100],
      ["CH", "CHF", 0],
      ["FR", "EUR", 2000],
    ]);
    // 0,79 € à 21 % : 0,14 € de TVA, 0,65 € hors TVA, par commande
    expect(rows[2]).toEqual({
      country: "BE",
      currency: "EUR",
      vatRateBps: 2100,
      orders: 2,
      inclVatMinor: 158,
      vatMinor: 28,
      exclVatMinor: 130,
      keptOnRefundsMinor: 0,
    });
    expect(rows[3]).toMatchObject({ vatMinor: 0, exclVatMinor: 79 });
    expect(serviceFeeVatReport([])).toEqual([]);
  });

  it("frais restés acquis sur des billets remboursés : au prorata du montant remboursé, jamais plus que les frais", () => {
    const [row] = serviceFeeVatReport([
      order({ refundedMinor: 1000 }), // remboursée en entier : 0,79 €
      order({ refundedMinor: 500 }), // à moitié : 0,39 €
      order({ refundedMinor: 1500 }), // montant aberrant : borné aux frais
      order({ totalMinor: 0, refundedMinor: 10 }), // sans montant : rien à répartir
    ]);
    expect(row!.keptOnRefundsMinor).toBe(79 + 39 + 79);
    expect(row!.inclVatMinor).toBe(4 * 79);
  });
});

describe("grille réglable en administration (RG-FEE-04)", () => {
  it("entiers positifs, dans les bornes, plafond au moins égal à la part fixe", () => {
    const ok = { rateBps: 300, fixedMinor: 49, capMinor: 149 };
    expect(validServiceFeeGrid(ok)).toBe(true);
    expect(
      validServiceFeeGrid({ rateBps: 0, fixedMinor: 0, capMinor: 0 }),
    ).toBe(true);
    for (const bad of [
      { rateBps: -1 },
      { rateBps: 2.5 },
      { rateBps: SERVICE_FEE_LIMITS.maxRateBps + 1 },
      { fixedMinor: -1 },
      { fixedMinor: SERVICE_FEE_LIMITS.maxFixedMinor + 1, capMinor: 2000 },
      { capMinor: 48 },
      { capMinor: 1.5 },
      { capMinor: SERVICE_FEE_LIMITS.maxCapMinor + 1 },
    ])
      expect(validServiceFeeGrid({ ...ok, ...bad })).toBe(false);
  });
});
