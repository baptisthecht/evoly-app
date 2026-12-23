import type { BadgeTone } from "@/components/ui/Card";

/**
 * La couleur de la pastille du rythme des ventes (badges A), la même à l'accueil et dans la vue d'ensemble : verte en
 * avance, dans le rythme ou complet, orange quand c'est lent, grise sinon (pas encore en vente, rythme inconnu).
 */
export function paceBadgeTone(pace: string): BadgeTone {
  if (pace === "ahead" || pace === "onTrack" || pace === "soldOut")
    return "success";
  if (pace === "behind") return "warning";
  return "neutral";
}
