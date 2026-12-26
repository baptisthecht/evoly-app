import { useTranslations } from "next-intl";
import { Badge } from "../ui/Card";

const TONES = {
  DRAFT: "neutral",
  PUBLISHED: "success",
  SCHEDULED: "neutral",
  ONLINE: "success",
  SALES_PAUSED: "warning",
  CANCELLED: "danger",
  ENDED: "neutral",
  ARCHIVED: "neutral",
} as const;
type Status = Exclude<keyof typeof TONES, "SCHEDULED" | "ONLINE">;

/**
 * Quand un événement publié ouvrira : la plus tardive de sa mise en ligne programmée (RG-PRG-01) et de l'ouverture de ses
 * ventes, tant qu'elle est à venir ; null pour un événement déjà ouvert, ou pas publié.
 */
export function opensLater(
  e: { status: Status; salesStartAt?: Date | null; publishAt?: Date | null },
  now = Date.now(),
): Date | null {
  if (e.status !== "PUBLISHED") return null;
  const later = [e.salesStartAt, e.publishAt]
    .filter((d) => !!d && d.getTime() > now)
    .sort((a, b) => b!.getTime() - a!.getTime());
  return later[0] ?? null;
}

/**
 * Statut d'un événement (nouvelle charte, badges A de la maquette UIUX/appli-charte) : un point vert « En vente », orange
 * « Ventes en pause », rouge « Annulé » ; « En ligne », vert aussi, quand la page est publique mais que ses billets payants
 * attendent Mollie (RG-ONB-03), comme à la fin de la création rapide ; gris pour « Programmé » (publié, mais pas encore public ou ventes pas encore
 * ouvertes), « Brouillon », « Terminé » et « Archivé ». Le texte reste à l'encre.
 */
export function EventStatusBadge({
  status,
  salesStartAt,
  publishAt,
  awaiting = false,
}: {
  status: Status;
  /** Ouverture des ventes et mise en ligne programmée : publié avant l'une d'elles, l'événement est « Programmé ». */
  salesStartAt?: Date | null;
  publishAt?: Date | null;
  /** Aucun billet ne peut encore se vendre : le compte de paiement n'est pas prêt (`salesAwaitPayments`). */
  awaiting?: boolean;
}) {
  const t = useTranslations("events.status");
  const shown = opensLater({ status, salesStartAt, publishAt })
    ? "SCHEDULED"
    : status === "PUBLISHED" && awaiting
      ? "ONLINE"
      : status;
  return (
    <Badge tone={TONES[shown]} dot>
      {t(shown)}
    </Badge>
  );
}
