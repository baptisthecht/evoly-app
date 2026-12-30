import { env } from "@/lib/env";
import { stopDraftReminders } from "@/server/draftReminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ token: string }> };

/** RFC 8058 : plus de rappels d'un événement pas encore publié (RG-EVT-19), en un clic depuis la messagerie. */
export async function POST(_req: Request, { params }: Params) {
  const { token } = await params;
  await stopDraftReminders(token);
  return new Response("ok");
}

/** Ouvert dans un navigateur : la page qui demande de confirmer (un antivirus qui suit les liens n'arrête rien). */
export async function GET(_req: Request, { params }: Params) {
  const { token } = await params;
  return Response.redirect(
    new URL(
      `/arret-rappels/${encodeURIComponent(token.slice(0, 64))}`,
      env().NEXT_PUBLIC_APP_URL,
    ),
    303,
  );
}
