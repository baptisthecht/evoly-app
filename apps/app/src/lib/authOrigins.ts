/**
 * Origines de confiance de la connexion (Better Auth), en plus de l'adresse de l'app. Apple renvoie la connexion par
 * un formulaire envoyé depuis son propre domaine (réponse « form_post ») : sans cette origine, le retour est refusé et
 * la connexion échoue. Seulement quand la connexion avec Apple est configurée (docs/DEPLOIEMENT.md). Le parcours de
 * création (evoly.me/start) est une page du site vitrine : il se connecte depuis l'origine du site.
 */
export function trustedOriginsFor(e: {
  AUTH_APPLE_ID?: string;
  NEXT_PUBLIC_SITE_URL?: string;
}): string[] {
  const out = e.AUTH_APPLE_ID ? ["https://appleid.apple.com"] : [];
  if (e.NEXT_PUBLIC_SITE_URL) out.push(new URL(e.NEXT_PUBLIC_SITE_URL).origin);
  return out;
}

/**
 * RG-AUTH-11 : la clé d'accès appartient au domaine du site vitrine (evoly.me), que l'app (app.evoly.me) partage :
 * créée sur evoly.me/start, elle connecte aussi dans l'app. Seules ces deux origines sont admises, jamais une page
 * d'organisateur ni files.evoly.me. Si l'app n'était pas sous le domaine du site, la clé resterait celle de l'app.
 */
export function passkeyRelyingParty(e: {
  BETTER_AUTH_URL: string;
  NEXT_PUBLIC_SITE_URL: string;
}): { rpID: string; origin: string[] } {
  const app = new URL(e.BETTER_AUTH_URL);
  const site = new URL(e.NEXT_PUBLIC_SITE_URL);
  const shared =
    app.hostname === site.hostname ||
    app.hostname.endsWith(`.${site.hostname}`);
  return shared
    ? { rpID: site.hostname, origin: [app.origin, site.origin] }
    : { rpID: app.hostname, origin: [app.origin] };
}
