import { searchPlaces } from "@/server/places";
import { hit } from "@/server/rateLimit";
import { clientIp } from "@/server/requestInfo";
import { json, localeOfStart, preflight } from "@/server/start/http";

export const dynamic = "force-dynamic";

/** « Où se passe-t-il ? » : les lieux et adresses proposés pendant la saisie, comme dans l'app (`/api/places`). */
export async function GET(request: Request) {
  if ((await hit(`places:ip:${await clientIp()}`, 60)) > 60)
    return json(request, { lieux: [] }, 429);
  const q = new URL(request.url).searchParams.get("q") ?? "";
  return json(request, {
    lieux: await searchPlaces(q.slice(0, 120), localeOfStart(request.headers)),
  });
}

export const OPTIONS = preflight;
