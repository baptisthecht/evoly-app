import { readPhoto } from "@/server/photoSizes";
import { readLocalFile } from "@/server/storage";

export const dynamic = "force-dynamic";

const answer = (bytes: Buffer, contentType: string) =>
  new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": contentType,
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });

/**
 * Fichiers importés, servis depuis le dossier local quand R2 n'est pas configuré. `?w=` : une photo réduite à cette
 * largeur (lib/photoSizes.ts), sinon l'original.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const key = (await params).key.join("/");
  const width = Number(new URL(req.url).searchParams.get("w"));
  const photo = width ? await readPhoto(key, width) : null;
  if (photo) return answer(photo, "image/webp");
  const file = await readLocalFile(key);
  if (!file) return new Response("Introuvable", { status: 404 });
  return answer(file.bytes, file.contentType);
}
