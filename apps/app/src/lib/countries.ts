import type { Locale } from "@evoly/i18n";

/**
 * Pays ouverts au lancement : zone euro (décision 7), Royaume-Uni et Suisse. Devise, fuseau et langue par défaut, et la
 * plus grande ville, autour de laquelle se cherche un lieu (RG-EVT-16). La France d'abord (docs/DECISIONS.md, 28 décembre
 * 2026).
 */
export const LAUNCH_COUNTRIES = [
  {
    code: "FR",
    currency: "EUR",
    timezone: "Europe/Paris",
    locale: "fr",
    name: { fr: "France", en: "France" },
    center: { lat: 48.8566, lon: 2.3522 },
  },
  {
    code: "BE",
    currency: "EUR",
    timezone: "Europe/Brussels",
    locale: "fr",
    name: { fr: "Belgique", en: "Belgium" },
    center: { lat: 50.8467, lon: 4.3525 },
  },
  {
    code: "LU",
    currency: "EUR",
    timezone: "Europe/Luxembourg",
    locale: "fr",
    name: { fr: "Luxembourg", en: "Luxembourg" },
    center: { lat: 49.6116, lon: 6.1319 },
  },
  {
    code: "NL",
    currency: "EUR",
    timezone: "Europe/Amsterdam",
    locale: "nl",
    name: { fr: "Pays-Bas", en: "Netherlands" },
    center: { lat: 52.3676, lon: 4.9041 },
  },
  {
    code: "IE",
    currency: "EUR",
    timezone: "Europe/Dublin",
    locale: "en",
    name: { fr: "Irlande", en: "Ireland" },
    center: { lat: 53.3498, lon: -6.2603 },
  },
  {
    code: "DE",
    currency: "EUR",
    timezone: "Europe/Berlin",
    locale: "de",
    name: { fr: "Allemagne", en: "Germany" },
    center: { lat: 52.52, lon: 13.405 },
  },
  {
    code: "AT",
    currency: "EUR",
    timezone: "Europe/Vienna",
    locale: "de",
    name: { fr: "Autriche", en: "Austria" },
    center: { lat: 48.2082, lon: 16.3738 },
  },
  {
    code: "ES",
    currency: "EUR",
    timezone: "Europe/Madrid",
    locale: "es",
    name: { fr: "Espagne", en: "Spain" },
    center: { lat: 40.4168, lon: -3.7038 },
  },
  {
    code: "IT",
    currency: "EUR",
    timezone: "Europe/Rome",
    locale: "it",
    name: { fr: "Italie", en: "Italy" },
    center: { lat: 41.9028, lon: 12.4964 },
  },
  {
    code: "PT",
    currency: "EUR",
    timezone: "Europe/Lisbon",
    locale: "pt",
    name: { fr: "Portugal", en: "Portugal" },
    center: { lat: 38.7223, lon: -9.1393 },
  },
  {
    code: "FI",
    currency: "EUR",
    timezone: "Europe/Helsinki",
    locale: "en",
    name: { fr: "Finlande", en: "Finland" },
    center: { lat: 60.1699, lon: 24.9384 },
  },
  {
    code: "GB",
    currency: "GBP",
    timezone: "Europe/London",
    locale: "en",
    name: { fr: "Royaume-Uni", en: "United Kingdom" },
    center: { lat: 51.5074, lon: -0.1278 },
  },
  {
    code: "CH",
    currency: "CHF",
    timezone: "Europe/Zurich",
    locale: "fr",
    name: { fr: "Suisse", en: "Switzerland" },
    center: { lat: 47.3769, lon: 8.5417 },
  },
] as const satisfies ReadonlyArray<{
  code: string;
  currency: string;
  timezone: string;
  locale: Locale;
  name: { fr: string; en: string };
  center: { lat: number; lon: number };
}>;

export type CountryCode = (typeof LAUNCH_COUNTRIES)[number]["code"];

/** Pays supposé quand rien ne le dit (RG-ONB-09). */
export const DEFAULT_COUNTRY: CountryCode = "FR";

export function findCountry(code: string) {
  return LAUNCH_COUNTRIES.find((c) => c.code === code) ?? null;
}

/** Fuseaux des mêmes pays, en plus de celui de la liste. */
const OTHER_ZONES: Record<string, CountryCode> = {
  "Europe/Busingen": "DE",
  "Atlantic/Canary": "ES",
  "Africa/Ceuta": "ES",
  "Europe/Mariehamn": "FI",
  "Atlantic/Azores": "PT",
  "Atlantic/Madeira": "PT",
};

/** RG-ONB-09 : le pays d'un fuseau horaire (« Europe/Zurich » : la Suisse) ; hors des pays d'Evoly, la France. */
export function countryOfTimeZone(
  zone: string | null | undefined,
): CountryCode {
  return (
    LAUNCH_COUNTRIES.find((c) => c.timezone === zone)?.code ??
    OTHER_ZONES[zone ?? ""] ??
    DEFAULT_COUNTRY
  );
}

/** Pays de l'appareil, lu dans son fuseau horaire (dans le navigateur seulement : le serveur a le sien). */
export function deviceCountry(): CountryCode {
  try {
    return countryOfTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return DEFAULT_COUNTRY;
  }
}
