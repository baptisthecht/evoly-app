import {
  DEFAULT_LOCALE,
  isLocale,
  MESSAGES,
  negotiateLocale,
  type Locale,
} from "@evoly/i18n";
import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import type { BrowserArea } from "./browser";

export const LOCALE_COOKIE = "evoly_locale";

/** Langue d'affichage : choix mémorisé, sinon langue du navigateur, sinon français (section 7.3). */
export async function resolveLocale(): Promise<Locale> {
  const [c, h] = await Promise.all([cookies(), headers()]);
  // module intégrable (section 9.26) : langue de la page qui l'accueille, transmise par l'intercepteur
  const embedded = h.get("x-evoly-locale");
  if (isLocale(embedded)) return embedded;
  const remembered = c.get(LOCALE_COOKIE)?.value;
  return negotiateLocale(
    h.get("accept-language"),
    isLocale(remembered) ? remembered : null,
    DEFAULT_LOCALE,
  );
}

/** La partie du produit que sert cet hôte, d'après l'intercepteur (proxy.ts) : ses textes partent au navigateur, pas les autres. */
export async function visitedArea(): Promise<BrowserArea> {
  const h = await headers();
  if (h.has("x-evoly-site")) return "site";
  return h.has("x-evoly-scanner") ? "scanner" : "app";
}

export default getRequestConfig(async () => {
  const locale = await resolveLocale();
  return { locale, messages: MESSAGES[locale], timeZone: "Europe/Brussels" };
});
