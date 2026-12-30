/**
 * Pages préparées avant le clic (PreparePages) : la page d'un lien interne, ou null pour ce qui ne se prépare jamais.
 * Préparer une page l'affiche sur le serveur pour rien si le clic ne vient pas : seulement ce qui se lit, sans effet.
 */

/** Combien de temps Next.js garde une page préparée (next.config.ts, staleTimes) : le minimum qu'il accepte. */
export const PREPARED_SECONDS = 30;

/** Au-delà, une page préparée s'affiche au clic puis se relit aussitôt : jamais un prix ni des places d'avant. */
export const FRESH_MS = 2_000;

/** Fichiers, exports, liens à usage unique et adresses qui redirigent : des réponses, pas des pages. */
const NOT_PAGES = [
  /\.[a-z0-9]{2,11}$/i,
  /^\/(?:api|files|relais|pgadmin|e|r|scanner|integre)\//,
  /^\/(?:invitations|rappel|verify-email|arret-rappels)(?:\/|$)/,
  /^\/mon-espace\/connexion\//,
  /^\/admin\/quitter$/,
  /\/export(?:\/|$)/,
  /\/events\/[^/]+\/participants$/,
  /\/finances\/statements\//,
  /\/billing\/(?:invoices|venue-invoices)\//,
  /\/distribution\/(?:codes|bilan)$/,
  /\/wallet\//,
];

/**
 * Des pages qui écrivent en s'affichant (un secret de double authentification, un plan de salle, les rappels d'un événement, un
 * compte Mollie ou un paiement relu, une invitation acceptée) : au clic seulement.
 */
const WRITING = [
  /^\/compte\/securite$/,
  /^\/onboarding$/,
  /\/events\/[^/]+\/(?:emails|seating)$/,
  /\/settings\/payments$/,
  /^\/billets\/[^/]+$/,
  /^\/boutique\/commande\/[^/]+$/,
];

const organization = (pathname: string) =>
  /^\/o\/([^/]+)/.exec(pathname)?.[1] ?? null;

export function pageToPrepare(
  link: { href: string; target?: string; download?: boolean },
  here: string,
): string | null {
  if (link.download || (link.target && link.target !== "_self")) return null;
  if (!URL.canParse(link.href, here)) return null;
  const url = new URL(link.href, here);
  const at = new URL(here);
  if (url.origin !== at.origin) return null;
  // la page où l'on est (une ancre), déjà là
  if (url.pathname === at.pathname && url.search === at.search) return null;
  if ([...NOT_PAGES, ...WRITING].some((r) => r.test(url.pathname))) return null;
  // ouvrir l'espace d'une autre organisation la retient comme la dernière ouverte (RG-AUTH-07) : au clic seulement
  const org = organization(url.pathname);
  if (org && org !== organization(at.pathname)) return null;
  return url.pathname + url.search;
}
