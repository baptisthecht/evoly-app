import { cookieDomain, INTERNAL_COOKIE, INTERNAL_MAX_AGE } from "@evoly/core";
import { env } from "./env";

/**
 * Le cookie d'un appareil d'Evoly (RG-RGPD-07), pour evoly.me et l'application. Toujours posé par le serveur : Safari ne
 * garde que sept jours un cookie écrit par un script.
 */
export function internalCookie() {
  const app = new URL(env().NEXT_PUBLIC_APP_URL);
  return [
    INTERNAL_COOKIE,
    "1",
    {
      domain: cookieDomain(app.hostname, env().NEXT_PUBLIC_BASE_DOMAIN),
      maxAge: INTERNAL_MAX_AGE,
      path: "/",
      sameSite: "lax",
      secure: app.protocol === "https:",
    },
  ] as const;
}
