import { json, preflight } from "@/server/start/http";
import { organizationsForStart, startUser } from "@/server/start/session";

export const dynamic = "force-dynamic";

/**
 * Après la connexion (code, Google, Apple ou One Tap) : le prénom pour « Bon retour », et les organisations où
 * ajouter l'événement quand le compte existait déjà.
 */
export async function GET(request: Request) {
  const who = await startUser(request);
  if (!who.ok) return json(request, { error: who.error }, 401);
  return json(request, {
    name: who.user.name,
    email: who.user.email,
    organisations: await organizationsForStart(who.user.id),
  });
}

export const OPTIONS = preflight;
