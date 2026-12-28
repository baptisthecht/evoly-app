import "server-only";
import { headers } from "next/headers";
import { env } from "@/lib/env";

/**
 * Adresse IP du client, pour la limitation de débit et le journal d'audit.
 * Seules les entrées ajoutées par nos proxys de confiance comptent : on lit X-Forwarded-For en partant
 * de la droite (TRUSTED_PROXY_HOPS, 1 par défaut). Les valeurs ajoutées à gauche par un client sont ignorées.
 */
export function ipFrom(h: Headers): string {
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS ?? 1));
  const parts = (h.get("x-forwarded-for") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length > 0) return parts[Math.max(0, parts.length - hops)]!;
  return h.get("x-real-ip") ?? "unknown";
}

export async function clientIp(): Promise<string> {
  return ipFrom(await headers());
}

/**
 * Hôte demandé par le visiteur : celui que Caddy transmet (X-Forwarded-Host), avant celui de la connexion. Après un
 * formulaire qui pose un cookie puis redirige (une connexion, une inscription), Next demande lui-même la page suivante à
 * localhost : `host` n'y est plus celui du visiteur.
 */
export async function visitedHost(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-host") ?? h.get("host") ?? "")
    .split(",")[0]!
    .trim();
}

/** La page est servie sur le domaine de l'organisateur (`billets.mon-club.fr`), pas sur celui d'Evoly ni ses sous-domaines. */
export async function onCustomDomain(): Promise<boolean> {
  const host = (await visitedHost()).toLowerCase();
  const base = env().NEXT_PUBLIC_BASE_DOMAIN;
  return !!host && host !== base && !host.endsWith(`.${base}`);
}

/**
 * Site visité (sous-domaine ou domaine personnalisé), construit d'après la requête, jamais reçu tel quel du navigateur :
 * retour après la page de paiement de Mollie. null pour un hôte illisible.
 */
export async function siteOrigin(): Promise<string | null> {
  const h = await headers();
  const host = await visitedHost();
  if (!/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return null;
  const forwarded = h.get("x-forwarded-proto");
  const proto =
    forwarded === "http" || forwarded === "https"
      ? forwarded
      : new URL(env().NEXT_PUBLIC_APP_URL).protocol.replace(":", "");
  return `${proto}://${host}`;
}
