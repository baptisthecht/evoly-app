import { describe, expect, it } from "vitest";
import { startReminderDueAt } from "../src/startReminder";

describe("RG-ONB-07 : le rappel de la création rapide, demain à 18 h", () => {
  it("le lendemain à 18 h à l'heure de l'appareil, même demandé juste avant minuit", () => {
    // 22 décembre, 15 h 30 à Bruxelles (UTC+1) : le 23 à 18 h, soit 17 h UTC
    expect(
      startReminderDueAt(
        new Date("2026-12-22T14:30:00Z"),
        "Europe/Brussels",
        "Europe/Brussels",
      ).toISOString(),
    ).toBe("2026-12-23T17:00:00.000Z");
    // 23 h 50 à Bruxelles : toujours le lendemain, pas dans dix-huit minutes
    expect(
      startReminderDueAt(
        new Date("2026-12-22T22:50:00Z"),
        "Europe/Brussels",
        "Europe/Brussels",
      ).toISOString(),
    ).toBe("2026-12-23T17:00:00.000Z");
    // 0 h 30 à Bruxelles le 23 (encore le 22 en UTC) : le 24 à 18 h
    expect(
      startReminderDueAt(
        new Date("2026-12-22T23:30:00Z"),
        "Europe/Brussels",
        "Europe/Brussels",
      ).toISOString(),
    ).toBe("2026-12-24T17:00:00.000Z");
  });

  it("le fuseau de l'appareil passe avant celui de l'événement ; sans fuseau valable, celui de l'événement", () => {
    const now = new Date("2026-12-22T14:30:00Z");
    // organisateur à Lisbonne (UTC+0), événement à Bruxelles : 18 h à Lisbonne
    expect(
      startReminderDueAt(now, "Europe/Lisbon", "Europe/Brussels").toISOString(),
    ).toBe("2026-12-23T18:00:00.000Z");
    for (const tz of [null, undefined, "", "Pas/UnFuseau"])
      expect(startReminderDueAt(now, tz, "Europe/Brussels").toISOString()).toBe(
        "2026-12-23T17:00:00.000Z",
      );
  });

  it("un changement d'heure dans la nuit ne décale pas les 18 h, et un mois ou une année qui finit non plus", () => {
    // nuit du 27 au 28 mars 2027 : passage à l'heure d'été à Bruxelles (UTC+2 le 28)
    expect(
      startReminderDueAt(
        new Date("2027-03-27T12:00:00Z"),
        "Europe/Brussels",
        "Europe/Brussels",
      ).toISOString(),
    ).toBe("2027-03-28T16:00:00.000Z");
    // 31 décembre : le 1er janvier à 18 h
    expect(
      startReminderDueAt(
        new Date("2026-12-31T10:00:00Z"),
        "Europe/Brussels",
        "Europe/Brussels",
      ).toISOString(),
    ).toBe("2027-01-01T17:00:00.000Z");
  });
});
