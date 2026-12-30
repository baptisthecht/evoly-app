import { MESSAGES, type Locale, type Messages } from "@evoly/i18n";

/**
 * Textes envoyés au navigateur : seulement les espaces que ses composants lisent. Le catalogue entier (250 Ko par
 * langue) faisait les neuf dixièmes de chaque page. Un composant « use client » qui lit un nouvel espace l'ajoute ici :
 * test/browser-texts.test.ts suit les imports de chaque écran et nomme l'espace oublié, comme celui qui ne sert plus.
 */
export const BROWSER_TEXTS = {
  /** La billetterie d'un organisateur : page de vente, paiement, billets, revente, boutique. */
  site: [
    "checkout",
    "common",
    "orders",
    "public",
    "resale",
    "seatPicker",
    "shopPublic",
  ],
  /** Le contrôle des entrées (scanner.evoly.me). */
  scanner: ["checkout", "errors", "scanner"],
  /** app.evoly.me hors de l'espace : connexion, inscription, création rapide, compte, administration. */
  app: [
    "addressSearch",
    "auth",
    "common",
    "consent",
    "dialog",
    "formErrors",
    "loginCode",
    "mollie",
    "nav",
    "onboarding",
    "participant",
    "passkeys",
    "quickstart",
    "table",
    "twoFactor",
    "validation",
  ],
  /** En plus de ceux d'app, l'espace d'un organisateur (app/o/[orgSlug]/layout.tsx). */
  space: [
    "ambassadors",
    "appearance",
    "billing",
    "brand",
    "campaigns",
    "checkout",
    "complimentary",
    "dashboard",
    "distribution",
    "emailEditor",
    "embed",
    "entries",
    "errors",
    "eventEmailBlocks",
    "eventSettings",
    "events",
    "marketing",
    "marketingAutomations",
    "occupancy",
    "options",
    "ordersAdmin",
    "orgSettings",
    "permissions",
    "presale",
    "promo",
    "public",
    "publication",
    "questions",
    "reminders",
    "resaleAdmin",
    "scanner",
    "seatPicker",
    "seatingEditor",
    "settings",
    "shop",
    "shopOrders",
    "tables",
    "team",
    "tickets",
    "tiers",
    "timezones",
    "venue",
  ],
} as const satisfies Record<string, readonly (keyof Messages)[]>;

export type BrowserArea = keyof typeof BROWSER_TEXTS;

/** Les textes d'une partie du produit, dans une langue. */
export const browserTexts = (locale: Locale, area: BrowserArea) =>
  Object.fromEntries(
    BROWSER_TEXTS[area].map((name) => [name, MESSAGES[locale][name]]),
  );
