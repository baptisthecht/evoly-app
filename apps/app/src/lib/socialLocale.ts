import {
  DEFAULT_LOCALE,
  isLocale,
  type Locale,
  negotiateLocale,
} from "@evoly/i18n";

/** Cookie de la langue choisie dans l'interface (même nom que i18n/request.ts). */
const LOCALE_COOKIE = "evoly_locale";

/**
 * Langue d'un organisateur qui s'inscrit par Google ou Apple : celle choisie
 * dans l'interface, sinon celle du navigateur, sinon le français. Sans elle,
 * ses e-mails (mot de passe oublié…) partiraient toujours en français.
 */
export function localeFromRequest(headers: Headers | null | undefined): Locale {
  const cookie = headers?.get("cookie") ?? "";
  const remembered = cookie
    .split(";")
    .map((c) => c.trim().split("="))
    .find(([name]) => name === LOCALE_COOKIE)?.[1];
  return negotiateLocale(
    headers?.get("accept-language") ?? null,
    isLocale(remembered) ? remembered : null,
    DEFAULT_LOCALE,
  );
}

/** Langue d'une page du parcours de création (evoly.me/start) : elle la donne par l'en-tête x-evoly-locale. */
export function localeOfStart(headers: Headers | null | undefined): Locale {
  const asked = headers?.get("x-evoly-locale");
  return isLocale(asked) ? asked : localeFromRequest(headers);
}

/** Chemins de la connexion du parcours de création : Google One Tap et le code par e-mail. */
const START_PATHS = new Set(["/one-tap/callback", "/sign-in/email-otp"]);

/**
 * Données d'un nouvel utilisateur : au retour de Google ou d'Apple
 * (« /callback/… »), la langue de la requête ; depuis le parcours de création,
 * celle de sa page ; sinon inchangées (inscription par e-mail : langue du
 * formulaire).
 */
export function withSocialLocale<U extends object>(
  user: U,
  ctx:
    { path?: string; headers?: Headers; request?: Request } | null | undefined,
): U {
  const headers = ctx?.headers ?? ctx?.request?.headers;
  if (START_PATHS.has(ctx?.path ?? ""))
    return { ...user, locale: localeOfStart(headers) };
  if (!ctx?.path?.startsWith("/callback")) return user;
  return {
    ...user,
    locale: localeFromRequest(headers),
  };
}

/**
 * Méthode d'inscription notée dans le parcours (docs/TRACKING.md). Au retour de Google ou d'Apple, Better Auth donne le
 * chemin de la route (« /callback/:id ») et le fournisseur à part, dans ses paramètres.
 */
export function signUpMethod(
  path: string | undefined,
  provider?: string,
): string {
  if (path?.startsWith("/callback")) {
    const named = provider ?? path.split("/")[2];
    return named && !named.startsWith(":") ? named : "social";
  }
  if (path === "/one-tap/callback") return "google_one_tap";
  if (path === "/sign-in/email-otp") return "email_code";
  return "email";
}
