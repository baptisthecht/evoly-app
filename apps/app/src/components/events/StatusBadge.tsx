import { useTranslations } from "next-intl";
import { Badge } from "../ui/Card";

const TONES = {
  DRAFT: "neutral",
  PUBLISHED: "success",
  SCHEDULED: "neutral",
  SALES_PAUSED: "warning",
  CANCELLED: "danger",
  ENDED: "neutral",
  ARCHIVED: "neutral",
} as const;
type Status = Exclude<keyof typeof TONES, "SCHEDULED">;

/**
 * Statut d'un événement (nouvelle charte, badges A de la maquette UIUX/appli-charte) : un point vert « En vente », orange
 * « Ventes en pause », rouge « Annulé » ; gris pour « Programmé » (publié, ventes pas encore ouvertes), « Brouillon »,
 * « Terminé » et « Archivé ». Le texte reste à l'encre.
 */
export function EventStatusBadge({
  status,
  salesStartAt,
}: {
  status: Status;
  /** Ouverture des ventes : publié avant cette date, l'événement est « Programmé ». */
  salesStartAt?: Date | null;
}) {
  const t = useTranslations("events.status");
  const shown =
    status === "PUBLISHED" &&
    salesStartAt &&
    salesStartAt.getTime() > Date.now()
      ? "SCHEDULED"
      : status;
  return (
    <Badge tone={TONES[shown]} dot>
      {t(shown)}
    </Badge>
  );
}
