import { describe, expect, it } from "vitest";
import {
  awaitingPayments,
  salesAwaitPayments,
  canDeleteTicketType,
  canEditBasePrice,
  canEditTierPrice,
  canSetQuantity,
  checkTicketPrice,
  publicationBlockers,
} from "../src";

describe("règles du catalogue", () => {
  it("prix minimum d'un billet payant (RG-TKT-01)", () => {
    expect(checkTicketPrice(0, "EUR")).toBe("OK");
    expect(checkTicketPrice(99, "EUR")).toBe("BELOW_MINIMUM");
    expect(checkTicketPrice(100, "EUR")).toBe("OK");
    expect(checkTicketPrice(-1, "EUR")).toBe("NEGATIVE");
    expect(checkTicketPrice(1.5, "EUR")).toBe("NOT_INTEGER");
    expect(checkTicketPrice(150, "XXX")).toBe("OK");
  });
  it("prix figé après la première vente (RG-TKT-05)", () => {
    expect(canEditBasePrice({ quantitySold: 0 })).toBe(true);
    expect(canEditBasePrice({ quantitySold: 1 })).toBe(false);
    expect(
      canEditBasePrice({ quantitySold: 0, priceLockedAt: new Date() }),
    ).toBe(false);
  });
  it("quantité jamais sous le vendu et le réservé", () => {
    expect(canSetQuantity(null, { quantitySold: 10, quantityHeld: 2 })).toBe(
      true,
    );
    expect(canSetQuantity(11, { quantitySold: 10, quantityHeld: 2 })).toBe(
      false,
    );
    expect(canSetQuantity(12, { quantitySold: 10, quantityHeld: 2 })).toBe(
      true,
    );
  });
  it("suppression et paliers", () => {
    expect(canDeleteTicketType({ quantitySold: 0, quantityHeld: 0 })).toBe(
      true,
    );
    expect(canDeleteTicketType({ quantitySold: 0, quantityHeld: 1 })).toBe(
      false,
    );
    expect(canEditTierPrice({ quantitySold: 0 })).toBe(true);
    expect(canEditTierPrice({ quantitySold: 3 })).toBe(false);
  });
  it("conditions de publication (RG-EVT-02) : sans Mollie (RG-ONB-03), avec les détails laissés à plus tard (RG-ONB-06)", () => {
    const now = new Date("2026-10-20T12:00:00Z");
    const later = new Date("2026-11-14T20:00:00Z");
    expect(
      publicationBlockers({ activeTicketTypes: 1, startsAt: later, now }),
    ).toEqual([]);
    expect(
      publicationBlockers({ activeTicketTypes: 0, startsAt: now, now }),
    ).toEqual(["NO_TICKET_TYPE", "IN_THE_PAST"]);
    // dans l'ordre de la page de création rapide : qui organise, prix, heure, lieu
    expect(
      publicationBlockers({
        activeTicketTypes: 0,
        startsAt: later,
        now,
        organizationNamePending: true,
        startTimePending: true,
        placePending: true,
      }),
    ).toEqual([
      "ORGANIZATION_NAME_MISSING",
      "NO_TICKET_TYPE",
      "TIME_MISSING",
      "PLACE_MISSING",
    ]);
    expect(
      publicationBlockers({
        activeTicketTypes: 2,
        startsAt: later,
        now,
        organizationNamePending: false,
        startTimePending: false,
        placePending: false,
      }),
    ).toEqual([]);
  });
  it("billets payants « bientôt en vente » tant que les paiements ne sont pas prêts (RG-ONB-03)", () => {
    expect(awaitingPayments(1200, false)).toBe(true);
    expect(awaitingPayments(1200, true)).toBe(false);
    expect(awaitingPayments(0, false)).toBe(false);
  });

  it("RG-ONB-03 : un événement attend quand aucun de ses tarifs actifs ne peut se vendre", () => {
    const type = (priceMinor: number, tiers: number[] = [], on = true) => ({
      status: on ? "ACTIVE" : "INACTIVE",
      priceMinor,
      priceTiers: tiers.map((t) => ({ priceMinor: t })),
    });
    expect(salesAwaitPayments([type(500), type(900)], false)).toBe(true);
    expect(salesAwaitPayments([type(500), type(900)], true)).toBe(false);
    // un tarif ou un palier gratuit se réserve déjà
    expect(salesAwaitPayments([type(500), type(0)], false)).toBe(false);
    expect(salesAwaitPayments([type(500, [0])], false)).toBe(false);
    // les tarifs arrêtés ne comptent pas
    expect(salesAwaitPayments([type(500), type(0, [], false)], false)).toBe(
      true,
    );
    expect(salesAwaitPayments([type(500, [], false)], false)).toBe(false);
  });
});
