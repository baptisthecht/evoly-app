import { env } from "@/lib/env";
import { cancelStartReminderByToken } from "@/server/start/reminder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ token: string }> };

/** RFC 8058 : annulation du rappel de la création rapide (RG-ONB-07) en un clic, envoyée par la messagerie. */
export async function POST(_req: Request, { params }: Params) {
  const { token } = await params;
  await cancelStartReminderByToken(token);
  return new Response("ok");
}

/** Ouvert dans un navigateur : la page qui demande de confirmer (un antivirus qui suit les liens n'annule rien). */
export async function GET(_req: Request, { params }: Params) {
  const { token } = await params;
  return Response.redirect(
    new URL(
      `/rappel/${encodeURIComponent(token.slice(0, 64))}`,
      env().NEXT_PUBLIC_APP_URL,
    ),
    303,
  );
}
