import { addressCandidates } from "@evoly/core";
import { hit } from "@/server/rateLimit";
import { clientIp } from "@/server/requestInfo";
import { json, preflight } from "@/server/start/http";
import { subdomainAvailability } from "@/server/subdomains";

export const dynamic = "force-dynamic";

/**
 * RG-ONB-05 : l'adresse que prendra l'événement, montrée à l'étape du compte (« bal-des-lumieres.evoly.me est
 * libre ») : la première libre parmi son nom et ses variantes. Rien n'est réservé ici : l'adresse l'est à la création.
 */
export async function GET(request: Request) {
  if ((await hit(`start-adresse:ip:${await clientIp()}`, 60)) > 60)
    return json(request, { error: "RATE_LIMITED" }, 429);
  const q = new URL(request.url).searchParams;
  const nom = (q.get("nom") ?? "").trim().slice(0, 120);
  const annee = Number(q.get("annee")) || undefined;
  if (nom.length < 2) return json(request, { error: "INVALID_INPUT" }, 400);
  for (const candidate of addressCandidates(nom, annee)) {
    if ((await subdomainAvailability(candidate)).ok)
      return json(request, { adresse: candidate });
  }
  // toutes prises : l'adresse se choisit à la création (quatre caractères au hasard)
  return json(request, { adresse: null });
}

export const OPTIONS = preflight;
