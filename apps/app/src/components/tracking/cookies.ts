import {
  CONSENT_COOKIE,
  CONSENT_MAX_AGE,
  cookieDomain,
  parseConsent,
  serializeConsent,
  type Consent,
} from "@evoly/core";

/** Cookies du traçage, posés sur tout le domaine (site vitrine et application), jamais lisibles par les billetteries tierces. */
export function readCookie(name: string): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? m[1]! : null;
}
const domainOf = (host: string) =>
  cookieDomain(host, process.env.NEXT_PUBLIC_BASE_DOMAIN ?? location.hostname);
export function writeCookie(name: string, value: string, maxAge: number) {
  const domain = domainOf(location.hostname);
  document.cookie = `${name}=${value}; Max-Age=${maxAge}; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}${domain ? `; Domain=${domain}` : ""}`;
}
export const readConsent = (): Consent | null =>
  parseConsent(readCookie(CONSENT_COOKIE));
/** La page d'avant était à Evoly (l'application, evoly.me). */
export function fromEvoly(): boolean {
  try {
    const { hostname } = new URL(document.referrer);
    return hostname === location.hostname || !!domainOf(hostname);
  } catch {
    return false;
  }
}
/** Accorde Google et PostHog à un choix (Analytics.tsx, ProductAnalytics.tsx). */
export const applyConsent = (c: Consent) =>
  window.dispatchEvent(
    new CustomEvent<Consent>("evoly:consent", { detail: c }),
  );
export function saveConsent(c: Consent) {
  writeCookie(CONSENT_COOKIE, serializeConsent(c), CONSENT_MAX_AGE);
  applyConsent(c);
}

/** Le bouton qui ouvre le menu où se trouve `el` (le menu se ferme avec lui), sinon `el`. */
function visibleOpener(el: HTMLElement): HTMLElement {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const button =
      p.id &&
      document.querySelector<HTMLElement>(
        `[aria-expanded][aria-controls="${p.id}"]`,
      );
    if (button) return button;
  }
  return el;
}
/** Rouvre le bandeau (« Gérer les cookies ») ; à sa fermeture, le focus revient au bouton, ou à celui de son menu. */
export const openConsent = (from: HTMLElement) =>
  window.dispatchEvent(
    new CustomEvent<HTMLElement>("evoly:consent-open", {
      detail: visibleOpener(from),
    }),
  );
