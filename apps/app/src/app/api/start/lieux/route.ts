import { countryOfTimeZone } from "@/lib/countries";
import { searchPlaces } from "@/server/places";
import { hit } from "@/server/rateLimit";
import { clientIp } from "@/server/requestInfo";
import { json, localeOfStart, preflight } from "@/server/start/http";

export const dynamic = "force-dynamic";

/**
 * « Où se passe-t-il ? » : les lieux et adresses proposés pendant la saisie, comme dans l'app (`/api/places`), d'abord
 * dans le pays du fuseau de l'appareil (RG-EVT-16).
 */
export async function GET(request: Request) {
  if ((await hit(`places:ip:${await clientIp()}`, 60)) > 60)
    return json(request, { lieux: [] }, 429);
  const { searchParams } = new URL(request.url);
  return json(request, {
    lieux: await searchPlaces(
      (searchParams.get("q") ?? "").slice(0, 120),
      localeOfStart(request.headers),
      countryOfTimeZone(searchParams.get("fuseau")),
    ),
  });
}

export const OPTIONS = preflight;
