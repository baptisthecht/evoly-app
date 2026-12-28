import { afterEach, describe, expect, it, vi } from "vitest";
import {
  countryOfTimeZone,
  DEFAULT_COUNTRY,
  deviceCountry,
  findCountry,
  LAUNCH_COUNTRIES,
} from "@/lib/countries";

const zoneOfDevice = (timeZone: string) =>
  vi.spyOn(Intl, "DateTimeFormat").mockReturnValue({
    resolvedOptions: () => ({ timeZone }),
  } as unknown as Intl.DateTimeFormat);
afterEach(() => vi.restoreAllMocks());

describe("pays d'une nouvelle organisation (RG-ONB-09)", () => {
  it("la France d'abord dans les listes, et quand rien ne dit le pays", () => {
    expect(LAUNCH_COUNTRIES[0].code).toBe("FR");
    expect(DEFAULT_COUNTRY).toBe("FR");
    for (const zone of [undefined, null, "", "UTC", "America/New_York", "?"])
      expect(countryOfTimeZone(zone)).toBe("FR");
  });

  it("le fuseau de chaque pays d'Evoly y mène, ses îles comprises", () => {
    for (const c of LAUNCH_COUNTRIES)
      expect(countryOfTimeZone(c.timezone)).toBe(c.code);
    expect(
      [
        "Atlantic/Canary",
        "Africa/Ceuta",
        "Atlantic/Madeira",
        "Atlantic/Azores",
        "Europe/Mariehamn",
        "Europe/Busingen",
      ].map(countryOfTimeZone),
    ).toEqual(["ES", "ES", "PT", "PT", "FI", "DE"]);
  });

  it("l'appareil : son fuseau ; illisible, la France", () => {
    zoneOfDevice("Europe/Zurich");
    expect(deviceCountry()).toBe("CH");
    vi.restoreAllMocks();
    vi.spyOn(Intl, "DateTimeFormat").mockImplementation(() => {
      throw new RangeError("fuseau");
    });
    expect(deviceCountry()).toBe("FR");
  });

  it("chaque pays a sa plus grande ville, autour de laquelle se cherche un lieu (RG-EVT-16)", () => {
    expect(findCountry("FR")!.center).toEqual({ lat: 48.8566, lon: 2.3522 });
    for (const { center } of LAUNCH_COUNTRIES) {
      // dans l'Europe de la recherche (EUROPE_BBOX, server/places.ts)
      expect(center.lat).toBeGreaterThan(34);
      expect(center.lat).toBeLessThan(72);
      expect(center.lon).toBeGreaterThan(-25);
      expect(center.lon).toBeLessThan(45);
    }
  });
});
