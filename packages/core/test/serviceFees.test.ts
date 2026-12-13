import { describe, expect, it } from "vitest";
import {
  isEuCountry,
  orderServiceFees,
  priceOrder,
  SERVICE_FEE_EUR_TERMS,
  serviceFeeVat,
  ticketServiceFee,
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
