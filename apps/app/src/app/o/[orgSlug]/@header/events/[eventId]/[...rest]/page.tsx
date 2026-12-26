import { SectionHeader } from "@/components/shell/SectionHeader";
import { EventHeader } from "@/components/shell/EventHeader";

/** Bande d'en-tête de l'événement (maquette validée) : titre, statut, date, lieu, boutons, onglets. */
export default async function Header({
  params,
}: {
  params: Promise<{ orgSlug: string; eventId: string; rest: string[] }>;
}) {
  const { orgSlug, eventId, rest } = await params;
  return eventId === "new" ? (
    <SectionHeader orgSlug={orgSlug} section="events-new" />
  ) : (
    <EventHeader orgSlug={orgSlug} eventId={eventId} page={rest[0]} />
  );
}
