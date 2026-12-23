import { db } from "@/lib/db";
import { posterThumb } from "@/server/email/cover";
import { imageVersion } from "@/server/wallet/images";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const notFound = () => new Response("Introuvable", { status: 404 });

/**
 * RG-BRD-05 : l'affiche d'un événement en vignette dans ses e-mails (`server/email/cover.ts`). Aucune donnée sur la
 * personne qui l'ouvre : la même adresse pour tous les destinataires, sans paramètre ni journal (jamais de suivi des
 * acheteurs). Une version périmée est refusée : une nouvelle affiche a une nouvelle adresse.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  const m = /^([a-z0-9]{10,40})-([0-9a-f]{12})\.png$/.exec(file);
  if (!m) return notFound();
  const [, eventId, version] = m as unknown as [string, string, string];
  const event = await db.event.findUnique({
    where: { id: eventId },
    select: { posterImageUrl: true },
  });
  const url = event?.posterImageUrl;
  if (!url || imageVersion(url) !== version) return notFound();
  const bytes = await posterThumb(url);
  if (!bytes) return notFound();
  return new Response(Buffer.from(bytes), {
    headers: {
      "content-type": "image/png",
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
