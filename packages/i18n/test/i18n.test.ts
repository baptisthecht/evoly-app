import { describe, expect, it } from "vitest";
import manifest from "../package.json";
import {
  currencyExponent,
  flattenKeys,
  formatBps,
  formatDate,
  formatDayMonth,
  formatDateTime,
  formatEventWhen,
  formatMoney,
  formatTime,
  fromMinor,
  isLocale,
  LOCALES,
  MESSAGES,
  negotiateLocale,
  timeZoneLabel,
  PARTIAL_MESSAGES,
} from "../src";

const nbsp = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");

describe("langues", () => {
  it("les 7 catalogues ne suivent pas un composant du navigateur qui formate un prix", () => {
    // sans effet de bord déclaré, l'outil de construction garde tout le paquet : 480 Ko compressés sur chaque page de
    // vente (30 décembre 2026) ; le poids réel est mesuré par apps/app/e2e/page-weight.spec.ts
    expect(manifest.sideEffects).toBe(false);
  });

  it("négociation depuis Accept-Language", () => {
    expect(negotiateLocale("en-US,en;q=0.9,fr;q=0.8")).toBe("en");
    expect(negotiateLocale("nl-BE,nl;q=0.9,fr;q=0.7")).toBe("nl");
    expect(negotiateLocale("de-DE")).toBe("de");
    expect(negotiateLocale("es-ES,es;q=0.9")).toBe("es");
    expect(negotiateLocale("pt-BR")).toBe("pt");
    expect(negotiateLocale("ja-JP")).toBe("fr");
    expect(negotiateLocale("ja-JP", null, "en")).toBe("en");
    expect(negotiateLocale("fr;q=0.2,en;q=0.9")).toBe("en");
    expect(negotiateLocale("en;q=0, fr")).toBe("fr");
    expect(negotiateLocale(null)).toBe("fr");
    expect(negotiateLocale("en", "fr")).toBe("fr");
    expect(isLocale("nl")).toBe(true);
    expect(isLocale("ja")).toBe(false);
  });
});

describe("formats", () => {
  it("montants", () => {
    expect(nbsp(formatMoney(2400, "EUR", "fr"))).toBe("24,00 €");
    expect(nbsp(formatMoney(2400, "EUR", "fr", { trimZeroCents: true }))).toBe(
      "24 €",
    );
    expect(nbsp(formatMoney(2451, "EUR", "fr", { trimZeroCents: true }))).toBe(
      "24,51 €",
    );
    expect(formatMoney(2400, "EUR", "en")).toBe("€24.00");
    expect(formatMoney(1500, "GBP", "en")).toBe("£15.00");
    expect(nbsp(formatMoney(29580, "EUR", "fr"))).toBe("295,80 €");
  });
  it("devises sans décimales", () => {
    expect(currencyExponent("JPY")).toBe(0);
    expect(fromMinor(1500, "JPY")).toBe(1500);
    expect(fromMinor(1500, "EUR")).toBe(15);
  });
  it("taux", () => {
    expect(nbsp(formatBps(150, "fr"))).toBe("1,5 %");
    expect(formatBps(150, "en")).toBe("1.5%");
  });
  it("dates dans le fuseau de l'événement", () => {
    const d = new Date("2026-11-14T20:00:00Z");
    expect(formatTime(d, "Europe/Brussels", "fr")).toBe("21:00");
    expect(formatDate(d, "Europe/Brussels", "fr")).toBe("14 novembre 2026");
    expect(formatDateTime(d, "Europe/Brussels", "fr")).toContain(
      "samedi 14 novembre 2026",
    );
    expect(formatDateTime(d, "Europe/London", "en", "short")).toContain(
      "20:00",
    );
    expect(timeZoneLabel(d, "Europe/Brussels", "en")).toBe("GMT+1");
  });
  it("date d'un événement : une heure laissée à plus tard ne s'écrit pas (RG-ONB-06)", () => {
    const d = new Date("2027-01-07T23:00:00Z"); // minuit à Bruxelles, tant que l'heure n'est pas choisie
    expect(formatEventWhen(d, "Europe/Brussels", "fr", true)).toBe(
      "Vendredi 8 janvier 2027",
    );
    expect(formatEventWhen(d, "Europe/Brussels", "fr")).toBe(
      "Vendredi 8 janvier 2027, 00:00",
    );
    expect(formatEventWhen(d, "Europe/Brussels", "en", true)).toBe(
      "Friday, 8 January 2027",
    );
  });
});

describe("feuille de calendrier", () => {
  it("jour et mois abrégé dans le fuseau de l'événement", () => {
    // 21 novembre 23:30 à Bruxelles = 22:30 UTC
    const d = new Date("2026-11-21T22:30:00Z");
    expect(formatDayMonth(d, "Europe/Brussels", "fr")).toEqual({
      day: "21",
      month: "nov.",
    });
    expect(formatDayMonth(d, "Asia/Tokyo", "fr").day).toBe("22");
    expect(formatDayMonth(d, "Europe/Brussels", "en").month).toBe("Nov");
  });
});

describe("messages", () => {
  it("toutes les clés existent dans les deux langues", () => {
    const fr = flattenKeys(MESSAGES.fr).sort();
    const en = flattenKeys(MESSAGES.en).sort();
    expect(en).toEqual(fr);
    expect(fr.length).toBeGreaterThan(150);
  });
  it("toutes les langues sont complètes : aucune clé manquante ni inconnue (un nouveau texte doit être traduit partout)", () => {
    const fr = new Set(flattenKeys(MESSAGES.fr));
    for (const [locale, own] of Object.entries(PARTIAL_MESSAGES)) {
      const keys = new Set(flattenKeys(own));
      expect(
        [...keys].filter((k) => !fr.has(k)),
        `${locale} : clés inconnues`,
      ).toEqual([]);
      expect(
        [...fr].filter((k) => !keys.has(k)),
        `${locale} : clés à traduire`,
      ).toEqual([]);
    }
  });
  it("bandeau des cookies : chaque langue nomme Google et PostHog, avec la politique au bout, et le bouton où changer d'avis (RG-RGPD-04)", () => {
    for (const locale of LOCALES) {
      const { consent } = MESSAGES[locale] as unknown as Record<
        string,
        Record<string, string>
      >;
      const part = (tag: string) =>
        new RegExp(`<${tag}>(.+?)</${tag}>`).exec(consent!.body!)?.[1] ?? "";
      expect(part("policy"), locale).toMatch(/Google.+PostHog/);
      expect(part("keep"), locale).toContain(consent!.manage);
    }
  });
  it("aucun message vide", () => {
    const values = (o: unknown): string[] =>
      typeof o === "string" ? [o] : Object.values(o as object).flatMap(values);
    for (const locale of ["fr", "en"] as const)
      for (const v of values(MESSAGES[locale])) expect(v.trim()).not.toBe("");
  });
});
