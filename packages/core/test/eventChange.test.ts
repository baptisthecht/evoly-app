import { describe, expect, it } from "vitest";
import {
  checkRefundRequest,
  eventChange,
  eventChangeRefundUntil,
  eventChangeUndo,
  type EventWhenWhere,
  lastsDays,
  samePlace,
  utcToZonedLocal,
  zonedLocalToUtc,
} from "../src";

const PARIS = "Europe/Paris";
const at = (local: string, zone = PARIS) => zonedLocalToUtc(local, zone);
const concert: EventWhenWhere = {
  startsAt: at("2027-10-09T20:00"),
  endsAt: at("2027-10-09T23:00"),
  timezone: PARIS,
  locationType: "PHYSICAL",
  locationName: "Le Grand Mix",
  addressLine1: "5 place Notre-Dame",
  postalCode: "59200",
  city: "Tourcoing",
};
const change = (after: Partial<EventWhenWhere>, before = concert) =>
  eventChange(before, { ...before, ...after });

describe("changement d'un événement publié (RG-EVT-05) : la date et l'heure", () => {
  it("un autre jour, ou une autre heure du même jour", () => {
    expect(
      change({
        startsAt: at("2027-10-16T20:00"),
        endsAt: at("2027-10-16T23:00"),
      }),
    ).toEqual({ start: "date", end: null, place: false });
    expect(
      change({
        startsAt: at("2027-10-09T20:30"),
        endsAt: at("2027-10-09T23:30"),
      }),
    ).toEqual({ start: "time", end: null, place: false });
  });

  it("rien n'a bougé : pas de changement", () => {
    expect(change({})).toBeNull();
  });

  it("la fin seule : dite quand elle change, pas quand elle est ajoutée ou retirée", () => {
    // après minuit, c'est toujours la même soirée
    expect(change({ endsAt: at("2027-10-10T01:00") })).toEqual({
      start: null,
      end: "time",
      place: false,
    });
    expect(change({ endsAt: null })).toBeNull();
    expect(
      change({ endsAt: at("2027-10-09T23:00") }, { ...concert, endsAt: null }),
    ).toBeNull();
  });

  it("la fin et le début : rien à dire de plus quand la soirée finit à la même heure", () => {
    // le début avancé d'une heure, la fin gardée
    expect(change({ startsAt: at("2027-10-09T19:00") })).toEqual({
      start: "time",
      end: null,
      place: false,
    });
    // une semaine plus tard, une heure plus tôt, la même heure de fin
    expect(
      change({
        startsAt: at("2027-10-16T19:00"),
        endsAt: at("2027-10-16T23:00"),
      }),
    ).toEqual({ start: "date", end: null, place: false });
    // une semaine plus tard, et une heure de plus
    expect(
      change({
        startsAt: at("2027-10-16T20:00"),
        endsAt: at("2027-10-17T00:00"),
      }),
    ).toEqual({ start: "date", end: "time", place: false });
  });

  it("un festival : le jour de la fin compte, ou son heure le même jour", () => {
    const festival = { ...concert, endsAt: at("2027-10-11T18:00") };
    expect(change({ endsAt: at("2027-10-12T18:00") }, festival)).toEqual({
      start: null,
      end: "date",
      place: false,
    });
    expect(change({ endsAt: at("2027-10-11T17:00") }, festival)).toEqual({
      start: null,
      end: "time",
      place: false,
    });
    // la soirée devient un festival
    expect(change({ endsAt: at("2027-10-11T23:00") })).toEqual({
      start: null,
      end: "date",
      place: false,
    });
    expect(
      [concert, festival, { ...concert, endsAt: null }].map(lastsDays),
    ).toEqual([false, true, false]);
  });

  it("le passage à l'heure d'hiver ne change pas la durée d'une soirée repoussée", () => {
    expect(
      change(
        {
          startsAt: at("2027-10-30T22:00"),
          endsAt: at("2027-10-31T04:00"),
        },
        {
          ...concert,
          startsAt: at("2027-10-23T22:00"),
          endsAt: at("2027-10-24T04:00"),
        },
      ),
    ).toEqual({ start: "date", end: null, place: false });
  });

  it("un fuseau corrigé : rien dans une salle, où l'heure affichée reste la même ; en ligne, l'heure change pour tous", () => {
    const zone = {
      timezone: "Europe/London",
      startsAt: at("2027-10-09T20:00", "Europe/London"),
      endsAt: at("2027-10-09T23:00", "Europe/London"),
    };
    expect(change(zone)).toBeNull();
    const online: EventWhenWhere = { ...concert, locationType: "ONLINE" };
    expect(change(zone, online)).toEqual({
      start: "time",
      end: null,
      place: false,
    });
    // en ligne, le même instant dit dans un autre fuseau : rien ne change
    expect(change({ timezone: "Europe/London" }, online)).toBeNull();
  });
});

describe("changement d'un événement publié (RG-EVT-05) : le lieu", () => {
  const place = { start: null, end: null, place: true };

  it("une autre salle, une autre rue, une autre ville", () => {
    expect(
      change({
        locationName: "L'Aéronef",
        addressLine1: "168 av. Willy Brandt",
        city: "Lille",
      }),
    ).toEqual(place);
    expect(change({ addressLine1: "7 place Notre-Dame" })).toEqual(place);
    expect(change({ city: "Roubaix" })).toEqual(place);
    // l'ancien nom retiré, une autre adresse donnée
    expect(
      change(
        { locationName: null, addressLine1: "12 rue de Lille" },
        { ...concert, addressLine1: null },
      ),
    ).toEqual(place);
  });

  it("le même endroit écrit autrement : une faute, un accent, l'ordre des mots, un nom corrigé à la même adresse", () => {
    for (const same of [
      { locationName: "LE GRAND MIX" },
      { locationName: "Grand Mix, salle de concert" },
      { addressLine1: "Place Notre Dame, 5" },
      { postalCode: null },
      { postalCode: "59208" },
    ])
      expect(change(same)).toBeNull();
  });

  it("un détail ajouté ou retiré ne déplace rien", () => {
    const named = { ...concert, addressLine1: null, postalCode: null };
    expect(change({ addressLine1: "5 place Notre-Dame" }, named)).toBeNull();
    expect(change({ addressLine1: null })).toBeNull();
    expect(samePlace({}, concert)).toBe(true);
    // le nom donnait déjà la rue et la ville
    expect(
      samePlace(
        { locationName: "5 place Notre-Dame, Tourcoing" },
        { addressLine1: "5 place Notre-Dame", city: "Tourcoing" },
      ),
    ).toBe(true);
  });

  it("sur place, en ligne : ce qui n'est plus possible est un changement, ce qui s'ajoute n'en est pas un", () => {
    const type = (
      before: EventWhenWhere["locationType"],
      after: EventWhenWhere["locationType"],
    ) => change({ locationType: after }, { ...concert, locationType: before });
    expect(type("PHYSICAL", "ONLINE")).toEqual(place);
    expect(type("ONLINE", "PHYSICAL")).toEqual(place);
    expect(type("HYBRID", "PHYSICAL")).toEqual(place);
    expect(type("HYBRID", "ONLINE")).toEqual(place);
    expect(type("PHYSICAL", "HYBRID")).toBeNull();
    expect(type("ONLINE", "HYBRID")).toBeNull();
  });
});

describe("ce qu'il faut remettre pour que rien ne parte (RG-EVT-05)", () => {
  /** Les noms de ce qui est à remettre. */
  const undo = (after: Partial<EventWhenWhere>, before = concert) =>
    Object.entries(eventChangeUndo(before, { ...before, ...after }))
      .filter(([, yes]) => yes)
      .map(([name]) => name);

  it("la soirée repoussée d'un jour : le début et la fin, même si seule la date est annoncée", () => {
    expect(
      undo({
        startsAt: at("2027-10-10T20:00"),
        endsAt: at("2027-10-10T23:00"),
      }),
    ).toEqual(["start", "end"]);
    expect(undo({ startsAt: at("2027-10-09T19:00") })).toEqual(["start"]);
    expect(undo({ endsAt: at("2027-10-10T01:00") })).toEqual(["end"]);
    expect(undo({ startsAt: at("2027-10-10T20:00"), endsAt: null })).toEqual([
      "start",
    ]);
  });

  it("le lieu : l'adresse, le choix « Les deux » ou « Sur place », ou les deux", () => {
    expect(undo({ locationName: "L'Aéronef", addressLine1: "" })).toEqual([
      "venue",
    ]);
    expect(undo({ locationType: "ONLINE" })).toEqual(["type", "venue"]);
    const both: EventWhenWhere = { ...concert, locationType: "HYBRID" };
    expect(undo({ locationType: "PHYSICAL" }, both)).toEqual(["type"]);
    expect(undo({ locationType: "PHYSICAL", city: "Lille" }, both)).toEqual([
      "type",
      "venue",
    ]);
    expect(
      undo(
        { locationType: "PHYSICAL" },
        { ...concert, locationType: "ONLINE" },
      ),
    ).toEqual(["type"]);
  });

  it("en ligne, un autre fuseau : lui seul, l'heure à l'écran n'a pas bougé", () => {
    const zone = "Europe/London";
    const online: EventWhenWhere = { ...concert, locationType: "ONLINE" };
    const moved = {
      timezone: zone,
      startsAt: at("2027-10-09T20:00", zone),
      endsAt: at("2027-10-09T23:00", zone),
    };
    expect(undo(moved, online)).toEqual(["zone"]);
    // passé sur place en même temps : « En ligne » remis, le fuseau compte de nouveau
    expect(undo({ ...moved, locationType: "PHYSICAL" }, online)).toEqual([
      "zone",
      "type",
    ]);
  });

  const types = ["PHYSICAL", "ONLINE", "HYBRID"] as const;
  it.each(types)(
    "cela suffit toujours, et rien n'est demandé quand rien ne partirait (avant : %s)",
    (type) => {
      // chaque type, fuseau, début et fin, puis chaque type et adresse : toutes les paires en même temps sont trop lentes
      const venues = [
        {},
        { locationName: "Grand Mix" },
        { locationName: "L'Aéronef", addressLine1: "168 av. Willy Brandt" },
      ];
      const grid = (starts: string[], ends: (string | null)[], where = [{}]) =>
        types.flatMap((locationType) =>
          [PARIS, "Europe/London"].flatMap((timezone) =>
            starts.flatMap((start) =>
              ends.flatMap((end) =>
                where.map((v) => ({
                  ...concert,
                  ...v,
                  locationType,
                  timezone,
                  startsAt: at(start, timezone),
                  endsAt: end ? at(end, timezone) : null,
                })),
              ),
            ),
          ),
        );
      const [same, late, next] = [
        "2027-10-09T20:00",
        "2027-10-09T21:30",
        "2027-10-16T20:00",
      ];
      const ends = [null, "2027-10-10T02:00", "2027-10-11T18:00"];
      const nextEnds = [...ends, "2027-10-17T02:00"];
      const pairs = [
        ...grid([same], ends).flatMap((b) =>
          grid([same, late, next], nextEnds).map((a) => [b, a]),
        ),
        ...grid([same], [null]).flatMap((b) =>
          grid([same, next], [null], venues).map((a) => [b, a]),
        ),
      ].filter(([b]) => b!.timezone === PARIS && b!.locationType === type);
      const local = (e: EventWhenWhere, d: Date) =>
        utcToZonedLocal(d, e.timezone);
      let changes = 0;
      for (const [before, after] of pairs as [
        EventWhenWhere,
        EventWhenWhere,
      ][]) {
        const u = eventChangeUndo(before, after);
        const asked = Object.values(u).some(Boolean);
        if (asked !== !!eventChange(before, after)) expect(u).toBe("juste");
        if (!asked) continue;
        changes += 1;
        // ce que l'organisateur remet dans les champs, le reste comme il l'a laissé
        const zone = (u.zone ? before : after).timezone;
        const start = u.start ? before : after;
        const end = u.end ? before : after;
        const place = u.venue ? before : after;
        const redone: EventWhenWhere = {
          timezone: zone,
          startsAt: at(local(start, start.startsAt), zone),
          endsAt: end.endsAt ? at(local(end, end.endsAt), zone) : null,
          locationType: (u.type ? before : after).locationType,
          locationName: place.locationName,
          addressLine1: place.addressLine1,
          postalCode: place.postalCode,
          city: place.city,
        };
        if (eventChange(before, redone))
          expect({ before, after, u }).toBeNull();
      }
      expect(changes).toBeGreaterThan(200);
    },
  );
});

describe("le délai annoncé aux acheteurs est celui de la demande (RG-EVT-05)", () => {
  it("quatorze jours après le changement, à la minute près", () => {
    const changedAt = new Date("2027-09-01T13:10:00Z");
    const until = eventChangeRefundUntil(changedAt);
    expect(until).toEqual(new Date("2027-09-15T13:10:00Z"));
    const ask = (now: Date) =>
      checkRefundRequest({
        policy: "NON_REFUNDABLE",
        eventStatus: "PUBLISHED",
        eventStartsAt: concert.startsAt,
        lastMajorChangeAt: changedAt,
        now,
      }).canRequest;
    expect(ask(new Date(until.getTime() - 1))).toBe(true);
    expect(ask(until)).toBe(false);
  });
});
