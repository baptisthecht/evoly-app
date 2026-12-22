import { env } from "@/lib/env";
export { localeOfStart } from "@/lib/socialLocale";

/**
 * RG-AUTH-10. Appels du parcours de création (evoly.me/start, une page du site vitrine) vers l'app : même site (evoly.me), autre
 * origine. Seule l'origine du site est admise ; le cookie de session reste celui d'app.evoly.me (jamais posé sur tout
 * evoly.me, où il partirait aussi vers les images de files.evoly.me et les pages des organisateurs).
 */
export const siteOrigin = () => new URL(env().NEXT_PUBLIC_SITE_URL).origin;

export function corsHeaders(request: Request): Headers {
  const h = new Headers({ Vary: "Origin" });
  if (request.headers.get("origin") === siteOrigin()) {
    h.set("Access-Control-Allow-Origin", siteOrigin());
    h.set("Access-Control-Allow-Credentials", "true");
  }
  return h;
}

/** Réponse à la question préalable du navigateur (requêtes en JSON, en-tête de langue). */
export function preflight(request: Request): Response {
  const h = corsHeaders(request);
  if (h.has("Access-Control-Allow-Origin")) {
    h.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    h.set("Access-Control-Allow-Headers", "content-type, x-evoly-locale");
    h.set("Access-Control-Max-Age", "600");
  }
  return new Response(null, { status: 204, headers: h });
}

/** La réponse, avec les en-têtes du site s'il l'a demandée ; jamais gardée en cache. */
export function withCors(request: Request, response: Response): Response {
  const out = new Response(response.body, response);
  corsHeaders(request).forEach((v, k) => out.headers.set(k, v));
  if (!out.headers.has("Cache-Control"))
    out.headers.set("Cache-Control", "no-store");
  return out;
}

export const json = (request: Request, body: unknown, status = 200) =>
  withCors(request, Response.json(body, { status }));

/**
 * Connexion par code, par une clé d'accès et Google One Tap : sans cookie, Better Auth n'y vérifie pas l'origine. Un formulaire posé sur un
 * autre site pourrait alors connecter le navigateur d'un visiteur au compte de l'auteur du formulaire (« login CSRF »).
 * Ces connexions, et l'envoi du code (que Better Auth protège déjà, sauf pendant les tests), ne s'acceptent donc que
 * depuis l'app ou le site vitrine (même site : evoly.me).
 */
const SIGN_IN_PATHS = new Set([
  "/api/auth/email-otp/send-verification-otp",
  "/api/auth/sign-in/email-otp",
  "/api/auth/one-tap/callback",
  "/api/auth/passkey/verify-authentication",
]);

export function crossSiteSignIn(request: Request): boolean {
  if (request.method !== "POST") return false;
  if (!SIGN_IN_PATHS.has(new URL(request.url).pathname)) return false;
  return foreignOrigin(request);
}

/**
 * Appel venu d'ailleurs que l'app ou le site vitrine : un autre site, ou une page d'organisateur (même site, autre
 * origine). Les appels du parcours qui changent quelque chose le refusent.
 */
export function foreignOrigin(request: Request): boolean {
  if (request.headers.get("sec-fetch-site") === "cross-site") return true;
  const origin = request.headers.get("origin");
  if (origin === null) return false; // pas un navigateur : rien à détourner
  return ![new URL(env().BETTER_AUTH_URL).origin, siteOrigin()].includes(
    origin,
  );
}
