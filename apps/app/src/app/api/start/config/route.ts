import { env } from "@/lib/env";
import { json, preflight } from "@/server/start/http";

export const dynamic = "force-dynamic";

/**
 * Ce que la page du compte d'evoly.me/start peut proposer : Google, Apple, et l'identifiant public de l'application
 * Google pour One Tap (il figure aussi dans chaque adresse de connexion Google : ce n'est pas un secret).
 */
export function GET(request: Request) {
  const e = env();
  const google = !!(e.AUTH_GOOGLE_ID && e.AUTH_GOOGLE_SECRET);
  return json(request, {
    google,
    apple: !!(e.AUTH_APPLE_ID && e.AUTH_APPLE_SECRET),
    googleClientId: google ? e.AUTH_GOOGLE_ID : null,
  });
}

export const OPTIONS = preflight;
