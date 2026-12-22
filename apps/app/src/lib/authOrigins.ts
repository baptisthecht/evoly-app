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
