import { describe, expect, it } from "vitest";
import { draftReminderDue } from "../src/draftReminder";
import { zonedLocalToUtc } from "../src/time";

const PARIS = "Europe/Paris";
const at = (local: string, timeZone = PARIS) =>
  zonedLocalToUtc(local, timeZone);
/** Le premier instant où le rappel peut partir (heure locale), cherché à l'heure pile, à la demie et à la dernière minute. */
function leaves(
  from: string,
  o: { lastChange?: string; first?: string; timeZone?: string } = {},
): string | null {
  const timeZone = o.timeZone ?? PARIS;
  const start = at(from, timeZone).getTime();
  for (let m = 0; m < 21 * 24 * 60; m++) {
    const now = new Date(start + m * 60_000);
    if (![0, 30, 59].includes(now.getUTCMinutes())) continue;
    if (
      draftReminderDue({
        now,
        lastChangeAt: at(o.lastChange ?? from, timeZone),
        firstAt: o.first ? at(o.first, timeZone) : null,
        timeZone,
      })
    )
      return new Intl.DateTimeFormat("sv-SE", {
        timeZone,
        dateStyle: "short",
        timeStyle: "short",
      })
        .format(now)
        .replace(" ", "T");
  }
  return null;
}

describe("RG-EVT-19 : l'heure des rappels d'un événement resté en brouillon", () => {
  it("le premier, trois heures après le dernier changement, entre 9 h et 20 h", () => {
    expect(leaves("2027-01-12T10:00")).toBe("2027-01-12T13:00");
    expect(leaves("2027-01-12T06:00")).toBe("2027-01-12T09:00");
    expect(leaves("2027-01-12T16:59")).toBe("2027-01-12T19:59");
    // à 20 h, c'est trop tard : le lendemain matin
    expect(leaves("2027-01-12T17:00")).toBe("2027-01-13T09:00");
    expect(leaves("2027-01-12T21:00")).toBe("2027-01-13T09:00");
    expect(leaves("2027-01-13T02:00")).toBe("2027-01-13T09:00");
  });

  it("à l'heure de l'événement, pas à celle du serveur", () => {
    expect(leaves("2027-01-12T21:00", { timeZone: "Europe/Lisbon" })).toBe(
      "2027-01-13T09:00",
    );
    expect(leaves("2027-01-12T21:00", { timeZone: "Europe/Helsinki" })).toBe(
      "2027-01-13T09:00",
    );
  });

  it("un nouveau changement repousse le rappel", () => {
    expect(leaves("2027-01-12T12:00", { lastChange: "2027-01-12T11:30" })).toBe(
      "2027-01-12T14:30",
    );
  });

  it("le dernier, trois jours après le premier, jamais pendant que la personne y travaille", () => {
    const first = "2027-01-12T13:00";
    expect(leaves(first, { lastChange: "2027-01-12T10:00", first })).toBe(
      "2027-01-15T13:00",
    );
    expect(
      leaves("2027-01-15T11:00", { lastChange: "2027-01-15T11:00", first }),
    ).toBe("2027-01-15T14:00");
    // au passage à l'heure d'été, trois jours tombent à 10 h ; en automne, à 8 h, il attend 9 h
    expect(
      leaves("2027-03-26T09:00", {
        lastChange: "2027-03-26T05:00",
        first: "2027-03-26T09:00",
      }),
    ).toBe("2027-03-29T10:00");
    expect(
      leaves("2027-10-29T09:00", {
        lastChange: "2027-10-29T05:00",
        first: "2027-10-29T09:00",
      }),
    ).toBe("2027-11-01T09:00");
  });

  it("trop tard, plus rien ne part : deux jours pour le premier, deux semaines pour le dernier", () => {
    const due = (now: string, lastChange: string, first?: string) =>
      draftReminderDue({
        now: at(now),
        lastChangeAt: at(lastChange),
        firstAt: first ? at(first) : null,
        timeZone: PARIS,
      });
    expect(due("2027-01-14T10:00", "2027-01-12T10:00")).toBe(true);
    expect(due("2027-01-14T10:01", "2027-01-12T10:00")).toBe(false);
    expect(
      due("2027-01-26T13:00", "2027-01-20T10:00", "2027-01-12T13:00"),
    ).toBe(true);
    expect(
      due("2027-01-26T13:01", "2027-01-20T10:00", "2027-01-12T13:00"),
    ).toBe(false);
  });
});
