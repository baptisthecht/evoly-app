import { DraftActions } from "@/components/events/DraftActions";
import { eventHeaderData } from "./eventData";
import { OrgTabBar } from "./OrgTabBar";
import { TabBarRow } from "./TabBarRow";

/**
 * Barre du téléphone dans un événement (refonte A3, maquette « Sur téléphone ») : la barre de l'organisation,
 * « Événements » actif ; les parties de l'événement sont dans ses onglets, sous son titre. Un brouillon ajoute sa
 * rangée au-dessus des onglets (RG-EVT-13) : « Aperçu » et « Publier », visibles sur toutes ses pages.
 */
export async function EventTabBar({
  orgSlug,
  eventId,
  page = "",
}: {
  orgSlug: string;
  /** « new » : la création d'un événement, qui n'existe pas encore. */
  eventId: string;
  /** Page ouverte dans l'événement (« preview », « tickets ») ; vide : la vue d'ensemble. */
  page?: string;
}) {
  const data =
    eventId === "new" ? null : await eventHeaderData(orgSlug, eventId);
  return (
    <OrgTabBar
      orgSlug={orgSlug}
      above={
        data?.draft ? (
          <TabBarRow>
            <DraftActions
              orgSlug={orgSlug}
              eventId={eventId}
              canPublish={data.canPublish}
              onPreview={page === "preview"}
              place="bar"
            />
          </TabBarRow>
        ) : null
      }
    />
  );
}
