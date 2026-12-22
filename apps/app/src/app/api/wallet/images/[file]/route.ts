import { db } from "@/lib/db";
import { walletBrandInput } from "@/server/wallet/identity";
import { googleRoundLogo, imageVersion } from "@/server/wallet/images";
import { googleChip } from "@/server/wallet/passArt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const notFound = () => new Response("Introuvable", { status: 404 });
const png = (bytes: Uint8Array) =>
  new Response(Buffer.from(bytes), {
    headers: {
      "content-type": "image/png",
      // la version est dans le nom : une nouvelle image a une nouvelle adresse
      "cache-control": "public, max-age=31536000, immutable",
    },
  });

/**
 * RG-BRD-02 : logo rond de la carte Google Wallet, à la taille de Google, qui le télécharge à l'ajout du billet : le
 * favicon de la marque (une version périmée est refusée), sinon la pastille de la maquette, l'initiale sur un disque
 * blanc (son nom dit la lettre et sa couleur) ou l'anneau d'Evoly.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  if (file === "evoly.png") return png(await googleChip({ kind: "evoly" }));
  const ini = /^initial-([0-9a-f]{1,6})-([0-9a-f]{6})\.png$/.exec(file);
  if (ini) {
    const cp = Number.parseInt(ini[1]!, 16);
    const initial = cp <= 0x10ffff ? String.fromCodePoint(cp) : "";
    if (!/^[\p{L}\p{N}]$/u.test(initial)) return notFound();
    return png(
      await googleChip({ kind: "initial", initial, ink: `#${ini[2]}` }),
    );
  }
  const m = /^([a-z0-9]{10,40})-logo-([0-9a-f]{12})\.png$/.exec(file);
  if (!m) return notFound();
  const [, organizationId, version] = m as unknown as [string, string, string];
  const exists = await db.organization.findUnique({
    where: { id: organizationId },
    select: { id: true },
  });
  if (!exists) return notFound();
  const brand = await walletBrandInput(organizationId, null);
  const url = brand.iconUrl;
  if (!brand.branded || !url || imageVersion(url) !== version)
    return notFound();
  const bytes = await googleRoundLogo(url);
  return bytes ? png(bytes) : notFound();
}
