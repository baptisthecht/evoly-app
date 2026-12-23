import { LAUNCH_COUNTRIES } from "./countries";
import { POSTHOG_UI } from "./posthog";

/** Origine du scanner (scanner.evoly.me), construite comme scannerUrl() : « Ouvrir le scanner » y redirige. */
function scannerOrigin(): string | null {
  const app = process.env.NEXT_PUBLIC_APP_URL;
  const base = process.env.NEXT_PUBLIC_BASE_DOMAIN;
  if (!app || !base) return null;
  try {
    return `${new URL(app).protocol}//scanner.${base}`;
  } catch {
    return null;
  }
}

/**
 * L'application quand elle tourne en http (poste de travail, parcours complets) : les fichiers importés (logos, photos)
 * y sont servis, et les pages d'une organisation, à une autre adresse, les montrent comme en production, où https: les
 * couvre déjà. En https, rien de plus.
 */
function httpAppOrigin(): string | null {
  try {
    const app = new URL(process.env.NEXT_PUBLIC_APP_URL ?? "");
    return app.protocol === "http:" ? app.origin : null;
  } catch {
    return null;
  }
}

/**
 * Destinations des formulaires : l'app elle-même et les sites vers lesquels une action serveur redirige (scanner,
 * autorisation Mollie Connect et page de paiement de Mollie, Google, Apple). Un formulaire envoyé avant le chargement du JavaScript (téléphone lent) part comme un formulaire
 * classique : le navigateur soumet alors sa redirection à form-action, et la bloque sans rien afficher si la
 * destination n'y figure pas.
 */
function formAction(): string {
  return [
    "form-action 'self'",
    scannerOrigin(),
    "https://my.mollie.com https://www.mollie.com",
    "https://accounts.google.com https://appleid.apple.com",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Domaine de Google d'un pays : google.be, google.co.uk… */
const googleDomain = (code: string) =>
  `google.${code === "GB" ? "co.uk" : code.toLowerCase()}`;

/**
 * Destinations des mesures de Google Analytics et de Google Ads, d'après le guide de Google sur la CSP du Google tag
 * (developers.google.com/tag-platform/security/guides/csp) : dont pagead2.googlesyndication.com et le domaine de
 * Google du pays du visiteur, listé pour les pays d'Evoly (un visiteur d'ailleurs perd seulement ces mesures-là).
 */
const GOOGLE_CONNECT = [
  "https://www.googletagmanager.com",
  "https://*.google-analytics.com",
  "https://*.google.com",
  ...LAUNCH_COUNTRIES.map((c) => `https://*.${googleDomain(c.code)}`),
  "https://*.doubleclick.net",
  "https://www.googleadservices.com",
  "https://pagead2.googlesyndication.com",
].join(" ");

/**
 * Règle de sécurité du contenu (CSP), commune à la configuration de Next.js et à l'intercepteur de requêtes.
 * frame-ancestors : 'none' partout, sauf le module de billetterie intégrable, limité aux sites déclarés (section 9.26).
 */
export function buildCsp(frameAncestors = "'none'") {
  return [
    "default-src 'self'",
    // Google Analytics et Google Ads : chargés seulement sur l'application (components/tracking) ; PostHog passe par
    // le relais de l'app (/relais, donc 'self'), son interface seulement pour la barre d'outils des cartes de clics
    "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    `font-src 'self' data: https://fonts.gstatic.com ${POSTHOG_UI}`,
    ["img-src 'self' data: blob: https:", httpAppOrigin()]
      .filter(Boolean)
      .join(" "),
    `connect-src 'self' ${GOOGLE_CONNECT} ${POSTHOG_UI}`,
    "frame-src 'self' https://www.googletagmanager.com https://td.doubleclick.net",
    // data: : compression des sessions enregistrées par PostHog
    "worker-src 'self' blob: data:",
    "manifest-src 'self'",
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    formAction(),
    `frame-ancestors ${frameAncestors}`,
  ].join("; ");
}
