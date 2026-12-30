import { EMAIL_MESSAGES, type Locale } from "@evoly/i18n";
import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { frenchSpacing } from "@/server/email/kit";
import { titleLayout, type MailBrand } from "@/server/email/render";

/*
 * Les titres de l'en-tête dans les 7 langues (relecture du 22 décembre 2026) : chaque titre tient dans sa colonne à la
 * taille choisie, sans mot coupé lettre par lettre (mots composés allemands et néerlandais), en trois lignes au plus et
 * sans petit mot seul sur une ligne (« Les ventes / sont / ouvertes »), avec un nom court et un nom long.
 */

const LOCALES: Locale[] = ["fr", "en", "nl", "de", "es", "it", "pt"];
const VALUES = [
  {
    event: "Bal des Lumières",
    organization: "Cercle des Étudiants",
    reference: "EV-2026-0042",
    amount: "21,08 €",
    buyer: "Marie Dubois",
    count: 1,
    what: "l’heure",
  },
  {
    event: "Gala de fin d’année de la Faculté de médecine",
    organization: "Association des étudiants en sciences économiques",
    reference: "EV-2026-10042",
    amount: "1 234,56 €",
    buyer: "Marie-Christine Van den Abeele",
    count: 3,
    what: "l’heure et le lieu",
  },
];
/** Chaque titre de « Date, horaire ou lieu changés » (RG-EVT-05). */
const CHANGES = [
  "date",
  "time",
  "dateEnd",
  "timeEnd",
  "place",
  "datePlace",
  "timePlace",
];
const BRANDS: MailBrand[] = [
  { kind: "evoly" },
  {
    kind: "org",
    name: "Cercle des Étudiants",
    initials: "CE",
    color: "#1e6bff",
    radius: null,
    logo: null,
  },
];

/** Les clés des titres : celles qui finissent par « title ». */
function titleKeys(o: Record<string, unknown>, p = ""): string[] {
  return Object.entries(o).flatMap(([k, v]) => {
    const key = p ? `${p}.${k}` : k;
    if (typeof v === "string") return /(^|\.)title$/.test(key) ? [key] : [];
    return v && typeof v === "object"
      ? titleKeys(v as Record<string, unknown>, key)
      : [];
  });
}

describe("titres de l'en-tête des e-mails", () => {
  it.each(LOCALES)(
    "%s : chaque titre tient dans l'en-tête, sans mot coupé ni petit mot seul",
    (locale) => {
      const messages = EMAIL_MESSAGES[locale] as unknown as Record<
        string,
        unknown
      >;
      const t = createTranslator({ locale, messages }) as unknown as (
        key: string,
        values: Record<string, unknown>,
      ) => string;
      const keys = titleKeys(messages);
      expect(keys.length).toBeGreaterThan(40);
      const problems: string[] = [];
      for (const key of keys)
        for (const values of VALUES.flatMap((v) =>
          key === "change.title" ? CHANGES.map((what) => ({ ...v, what })) : v,
        ))
          for (const brand of BRANDS) {
            const raw = t(key, values);
            const text = locale === "fr" ? frenchSpacing(raw) : raw;
            const l = titleLayout({
              lang: locale,
              subject: text,
              brand,
              blocks: [{ t: "title", text }],
              footer: [],
            });
            const where = `${key} (${brand.kind}, ${text})`;
            if (l.tooWide.length)
              problems.push(`${where} : mot trop large (${l.tooWide})`);
            if (l.lonely.length)
              problems.push(`${where} : petit mot seul (${l.lonely})`);
            for (const [k, lines] of Object.entries(l.lines))
              if (lines.length > 3)
                problems.push(`${where} : ${lines.length} lignes (${k})`);
          }
      expect(problems).toEqual([]);
    },
  );
});
