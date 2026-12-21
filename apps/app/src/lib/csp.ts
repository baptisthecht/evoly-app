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

/**
 * Règle de sécurité du contenu (CSP), commune à la configuration de Next.js et à l'intercepteur de requêtes.
 * frame-ancestors : 'none' partout, sauf le module de billetterie intégrable, limité aux sites déclarés (section 9.26).
 */
export function buildCsp(frameAncestors = "'none'") {
  return [
    "default-src 'self'",
    // Google Analytics et Google Ads : chargés seulement sur l'application (components/tracking) ; PostHog passe par
    // le relais de l'app (/relais, donc 'self'), son interface seulement pour la barre d'outils des cartes de clics
    "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    `font-src 'self' data: https://fonts.gstatic.com ${POSTHOG_UI}`,
    "img-src 'self' data: blob: https:",
    `connect-src 'self' https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://www.google.com https://googleads.g.doubleclick.net https://www.googleadservices.com https://*.doubleclick.net ${POSTHOG_UI}`,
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
