import { redirect } from "next/navigation";

/** Les images d'un événement sont réglées dans son Apparence, avec la disposition qui les montre (RG-BRD-04). */
export default async function ImagesPage({
  params,
}: {
  params: Promise<{ orgSlug: string; eventId: string }>;
}) {
  const { orgSlug, eventId } = await params;
  redirect(`/o/${orgSlug}/events/${eventId}/appearance#images`);
}
