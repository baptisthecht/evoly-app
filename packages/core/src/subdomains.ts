/** Sous-domaines réservés (RG-DOM-02). */
export const RESERVED_SUBDOMAINS: ReadonlySet<string> = new Set([
  "app",
  "api",
  "www",
  "scanner",
  "admin",
  "mail",
  "support",
  "blog",
  "help",
  "docs",
  "status",
  "evoly",
  "auth",
  "login",
  "register",
  "start", // création rapide d'un événement (evoly.me/start)
  "static",
  "cdn",
  "files", // images des organisateurs (docs/DEPLOIEMENT.md, Cloudflare R2)
  "domains", // cible des CNAME des domaines personnalisés
  "r",
  "e",
]);

export type SubdomainCheck =
  | { ok: true; value: string }
  | { ok: false; reason: "LENGTH" | "FORMAT" | "RESERVED" };

/** RG-SDM-01 : [a-z0-9-], 3 à 50 caractères, sans tiret en début ou en fin, hors liste réservée. */
export function checkSubdomain(input: string): SubdomainCheck {
  const value = input.trim().toLowerCase();
  if (value.length < 3 || value.length > 50)
    return { ok: false, reason: "LENGTH" };
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value))
    return { ok: false, reason: "FORMAT" };
  if (RESERVED_SUBDOMAINS.has(value)) return { ok: false, reason: "RESERVED" };
  return { ok: true, value };
}

/** Lettres que la décomposition Unicode ne ramène pas à des lettres simples (« Œnologie » ne perd pas son « Œ »). */
const LIGATURES: Record<string, string> = {
  œ: "oe",
  æ: "ae",
  ß: "ss",
  ø: "o",
  đ: "d",
  ł: "l",
};

/** Transforme un nom en identifiant d'URL : « Les Soirées Lumière » → « les-soirees-lumiere ». */
export function slugify(name: string, maxLength = 50): string {
  const s = name
    .toLowerCase()
    .replace(/[œæßøđł]/g, (c) => LIGATURES[c]!)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " et ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLength)
    .replace(/-+$/g, "");
  return s;
}

/**
 * RG-ONB-05 : adresses à essayer, dans l'ordre, pour un événement créé en un geste (evoly.me/start) : son nom, puis son
 * nom suivi de l'année de l'événement, puis d'un numéro de 2 à 9. Un nom trop court ou réservé passe directement aux
 * variantes ; seules les adresses au bon format (RG-SDM-01) sont proposées. Au-delà, l'appelant tire quatre caractères
 * au hasard.
 */
export function addressCandidates(name: string, year?: number): string[] {
  const base = slugify(name, 40) || "evenement";
  const out = [base];
  if (year && year >= 2000 && year <= 2100) out.push(`${base}-${year}`);
  for (let n = 2; n <= 9; n++) out.push(`${base}-${n}`);
  return [...new Set(out)].filter((s) => checkSubdomain(s).ok);
}

/** Nettoie un domaine saisi : « https://Tickets.MonSite.com/ » → « tickets.monsite.com ». */
export function normalizeDomain(input: string): string | null {
  const host = input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/\.$/, "");
  const label = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;
  const parts = host.split(".");
  if (
    parts.length < 2 ||
    !parts.every((p) => label.test(p)) ||
    host.length > 253
  )
    return null;
  if (!/^[a-z]{2,63}$/.test(parts[parts.length - 1]!)) return null;
  return host;
}
