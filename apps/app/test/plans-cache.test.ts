import { PLAN_FEATURES, SERVICE_FEE_EUR_TERMS } from "@evoly/core";
import { describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({
  calls: 0,
  rows: [
    {
      id: "free",
      features: ["RESALE"],
      feeRateBps: 200,
      serviceFeeRateBps: 300,
      currencyTerms: [
        {
          currency: "EUR",
          feeFixedMinor: 29,
          feeCapMinor: 250,
          serviceFeeFixedMinor: 49,
          serviceFeeCapMinor: 149,
        },
        {
          currency: "CHF",
          feeFixedMinor: 30,
          feeCapMinor: 270,
          serviceFeeFixedMinor: 50,
          serviceFeeCapMinor: 150,
        },
      ],
    },
    {
      id: "pro",
      features: ["RESALE", "TEAM_MEMBERS"],
      feeRateBps: 200,
      serviceFeeRateBps: 300,
      currencyTerms: [],
    },
  ],
}));
vi.mock("@/lib/db", () => ({
  db: { plan: { findMany: async () => (store.calls++, store.rows) } },
}));
const { getPlans } = await import("@/server/plans");

describe("offres lues en base (côté serveur)", () => {
  it("toutes les fonctions pour chaque offre ; commission nulle ; frais de service par devise, grille par défaut quand une devise manque, Partenaire sans ligne en base", async () => {
    const plans = await getPlans();
    // formule unique : les fonctions écrites en base ne restreignent plus rien
    for (const id of ["free", "pro", "partner"] as const)
      expect(plans[id].features).toEqual([...PLAN_FEATURES]);
    // la commission d'avant (0,29 € + 2 %) n'est plus appliquée, quelle que soit la ligne en base
    expect(plans.free.terms.EUR).toEqual({
      planId: "free",
      currency: "EUR",
      fixedMinor: 0,
      rateBps: 0,
      capMinor: 0,
    });
    expect(plans.free.serviceTerms.EUR).toEqual({
      planId: "free",
      currency: "EUR",
      fixedMinor: 49,
      rateBps: 300,
      capMinor: 149,
    });
    expect(plans.free.serviceTerms.CHF).toEqual({
      planId: "free",
      currency: "CHF",
      fixedMinor: 50,
      rateBps: 300,
      capMinor: 150,
    });
    expect(plans.pro.serviceTerms.EUR).toEqual({
      ...SERVICE_FEE_EUR_TERMS.free,
      planId: "pro",
    });
    expect(plans.partner.serviceTerms.EUR).toMatchObject({
      fixedMinor: 0,
      rateBps: 0,
      capMinor: 0,
    });
  });

  it("gardées une minute en mémoire : aucune requête dans l'intervalle, relues ensuite", async () => {
    const calls = store.calls;
    await getPlans();
    expect(store.calls).toBe(calls);
    const now = Date.now();
    const spy = vi.spyOn(Date, "now").mockReturnValue(now + 61_000);
    await getPlans();
    expect(store.calls).toBe(calls + 1);
    spy.mockRestore();
  });
});
