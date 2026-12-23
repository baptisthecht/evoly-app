import { localeFromRequest } from "./socialLocale";

/** Réseaux où un lien se partage (le domaine et ses sous-domaines), et leur nom dans la mesure (utm_source). */
const NETWORKS: Record<string, string> = {
  "facebook.com": "facebook",
  "fb.com": "facebook",
  "messenger.com": "messenger",
  "instagram.com": "instagram",
  "threads.net": "threads",
  "threads.com": "threads",
  "x.com": "x",
  "twitter.com": "x",
  "t.co": "x",
  "linkedin.com": "linkedin",
  "lnkd.in": "linkedin",
  "tiktok.com": "tiktok",
  "youtube.com": "youtube",
  "reddit.com": "reddit",
  "pinterest.com": "pinterest",
  "snapchat.com": "snapchat",
};
/** Un lien qui vise la connexion pour une raison précise (page demandée, e-mail, erreur de Google, parrainage). */
const PURPOSE = [
  "next",
  "reset",
  "verified",
  "error",
  "ref",
  "offre",
  "lieu",
  "plan",
];

const hostOf = (url: string | null) => {
  try {
    return url ? new URL(url).hostname.toLowerCase() : null;
  } catch {
    return null;
  }
};
const within = (host: string, domain: string) =>
  host === domain || host.endsWith(`.${domain}`);

/**
 * L'entrée de l'application partagée sur un réseau social (« app.evoly.me/login ») met devant un formulaire de
 * connexion des personnes qui découvrent Evoly. Sans session, elles sont menées au site, dans leur langue, où « Se
 * connecter » reste proposé (RG-AUTH-14). Rend l'adresse du site, ou null pour laisser la page demandée.
 */
export function socialArrival(input: {
  url: URL;
  headers: Headers;
  signedIn: boolean;
  siteUrl: string;
}): string | null {
  const { url, headers, signedIn, siteUrl } = input;
  if (signedIn || (url.pathname !== "/" && url.pathname !== "/login"))
    return null;
  if (PURPOSE.some((k) => url.searchParams.has(k))) return null;
  const site = new URL(siteUrl);
  const from = hostOf(headers.get("referer"));
  // depuis le site ou l'application, on vient se connecter, même si l'adresse garde un paramètre du réseau
  if (from && (within(from, site.hostname) || from === url.hostname))
    return null;
  const network =
    (from && Object.entries(NETWORKS).find(([d]) => within(from, d))?.[1]) ||
    // les applications de Facebook et d'Instagram ne disent pas toujours d'où l'on vient ; leur lien porte « fbclid »
    (url.searchParams.has("fbclid") ? "facebook" : null);
  if (!network) return null;
  const locale = localeFromRequest(headers);
  const target = new URL(locale === "fr" ? "/" : `/${locale}/`, site);
  for (const [k, v] of url.searchParams)
    if (/^utm_[a-z]+$/.test(k)) target.searchParams.set(k, v.slice(0, 120));
  if (!target.searchParams.has("utm_source")) {
    target.searchParams.set("utm_source", network);
    target.searchParams.set("utm_medium", "social");
    target.searchParams.set("utm_campaign", "lien-connexion");
  }
  return target.toString();
}
