import { describe, expect, it } from "vitest";
import { ticketCommission, ticketServiceFee } from "@evoly/core";
import { findCountry } from "@/lib/countries";
import { getPlans } from "@/server/plans";

describe("livre sterling et franc suisse (P1)", () => {
  it("frais de service (RG-FEE-01) : livre, équivalent de l'euro ; franc suisse, mêmes montants qu'en euros ; offre Partenaire, aucun ; plus de commission", async () => {
    const plans = await getPlans();
    const gbp = {
      free: plans.free.serviceTerms.GBP!,
      pro: plans.pro.serviceTerms.GBP!,
      partner: plans.partner.serviceTerms.GBP!,
    };
    const chf = {
      free: plans.free.serviceTerms.CHF!,
      pro: plans.pro.serviceTerms.CHF!,
      partner: plans.partner.serviceTerms.CHF!,
    };
    expect(ticketServiceFee(1000, gbp.free)).toBe(72); // 0,42 £ + 3 % de 10 £
    expect(ticketServiceFee(50_000, gbp.free)).toBe(127); // plafond 1,27 £
    expect(ticketServiceFee(50_000, gbp.pro)).toBe(127); // même grille quelle que soit l'offre
    expect(ticketServiceFee(1000, chf.free)).toBe(79); // 0,49 CHF + 3 % de 10 CHF
    expect(ticketServiceFee(50_000, chf.free)).toBe(149);
    expect(ticketServiceFee(50_000, chf.pro)).toBe(149);
    expect(ticketServiceFee(0, gbp.free)).toBe(0); // RG-FEE-03
    // offre Partenaire : aucun frais de service pour ses acheteurs
    expect(ticketServiceFee(50_000, gbp.partner)).toBe(0);
    expect(ticketServiceFee(50_000, chf.partner)).toBe(0);
    // plus aucune commission prise à l'organisateur, dans aucune devise
    for (const plan of [plans.free, plans.pro, plans.partner])
      for (const currency of ["GBP", "CHF"])
        expect(ticketCommission(50_000, plan.terms[currency]!)).toBe(0);
  });

  it("le Royaume-Uni et la Suisse sont proposés à l'inscription, avec leur devise", () => {
    expect(findCountry("GB")).toMatchObject({
      currency: "GBP",
      timezone: "Europe/London",
    });
    expect(findCountry("CH")).toMatchObject({
      currency: "CHF",
      timezone: "Europe/Zurich",
    });
  });
});
