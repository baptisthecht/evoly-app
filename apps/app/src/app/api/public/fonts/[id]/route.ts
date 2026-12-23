import { customFontFile } from "@/server/brand";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Police importée par un organisateur (RG-BRD-06), servie à la même adresse que ses pages (sous-domaine, domaine
 * personnalisé, billetterie intégrée) : la politique de sécurité des pages n'autorise que leurs propres polices. Une
 * police remplacée a un nouvel identifiant : le fichier se garde un an. Les e-mails la chargent depuis l'application.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const font = /^[a-z0-9]{10,40}$/i.test(id) ? await customFontFile(id) : null;
  if (!font) return new Response("Introuvable", { status: 404 });
  return new Response(new Uint8Array(font.bytes), {
    headers: {
      "content-type": font.mime,
      "cache-control": "public, max-age=31536000, immutable",
      "access-control-allow-origin": "*",
      "x-content-type-options": "nosniff",
    },
  });
}
