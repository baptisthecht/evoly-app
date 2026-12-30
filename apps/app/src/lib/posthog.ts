/**
 * PostHog, région UE (Francfort) : mesure d'audience et parcours des organisateurs (docs/TRACKING.md). Clé publique du
 * projet d'Evoly (elle figure dans chaque page) : utilisée seulement sur evoly.me, jamais en local ni en CI, même
 * donnée à la main ; NEXT_PUBLIC_POSTHOG_KEY met la clé d'un autre projet partout. Vide : PostHog n'est pas chargé et le
 * serveur n'envoie rien.
 */
export const EVOLY_POSTHOG_KEY =
  "phc_y65LjoKyaH87k3eWaPuEy657i4K3a4xewW7ts3bfUw5j";

/** Relais sur le domaine de l'app (ops/Caddyfile ; next.config.ts en développement) : jamais un domaine tiers. */
export const POSTHOG_RELAY = "/relais";
/** Réception des événements envoyés par le serveur (API de capture, région UE). */
export const POSTHOG_INGEST = "https://eu.i.posthog.com";
/** Fichiers de PostHog (script, enregistreur des sessions), servis par le relais. */
export const POSTHOG_ASSETS = "https://eu-assets.i.posthog.com";
/** Interface de PostHog (barre d'outils des cartes de clics, ouverte par Evoly seulement). */
export const POSTHOG_UI = "https://eu.posthog.com";

/** Clé à utiliser pour cet hôte : celui de la page dans le navigateur, celui de l'app sur le serveur. */
export function posthogKey(host: string): string {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY || EVOLY_POSTHOG_KEY;
  // un essai qui reçoit la clé d'Evoly compterait de faux comptes chez elle : hors d'evoly.me, elle ne sert à rien
  return key === EVOLY_POSTHOG_KEY && !/(^|\.)evoly\.me$/.test(host) ? "" : key;
}
