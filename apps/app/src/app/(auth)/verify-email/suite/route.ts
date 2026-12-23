import type { NextRequest } from "next/server";
import { addressTag } from "@/lib/addressTag";
import { safeNext } from "@/lib/safeRedirect";
import { getSession } from "@/server/session";

/**
 * Suite du lien de confirmation de l'adresse (US-AUTH-01, RG-AUTH-15). Son premier passage ouvre la session : la
 * personne continue. Un lien déjà passé (l'antivirus de sa messagerie l'a ouvert avant elle, le navigateur l'a demandé
 * deux fois) a confirmé l'adresse sans lui ouvrir de session : la connexion le lui dit. Un lien expiré mène à la demande
 * d'un nouveau. Si un autre compte est ouvert dans ce navigateur, on ne continue jamais dans le sien.
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const next = safeNext(q.get("next")) ?? "/onboarding";
  const session = await getSession();
  const tag = q.get("pour");
  const own =
    !!session?.user.emailVerified &&
    (!tag || tag === addressTag(session.user.email));
  const to = own
    ? next
    : q.has("error")
      ? "/verify-email?error=1"
      : `/login?verified=1&next=${encodeURIComponent(next)}`;
  return new Response(null, {
    status: 303,
    headers: { Location: to, "Cache-Control": "no-store" },
  });
}
