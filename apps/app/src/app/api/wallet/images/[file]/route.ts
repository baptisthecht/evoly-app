import { db } from "@/lib/db";
import { walletBrandInput } from "@/server/wallet/identity";
import {
  evolyRoundLogo,
  googleRoundLogo,
  googleWideLogo,
  imageVersion,
} from "@/server/wallet/images";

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
 * RG-BRD-02 : images de la carte Google Wallet aux tailles de Google, qui les télécharge à l'ajout du billet. Logo rond
 * (favicon de la marque, sinon Evoly) et logo large (logo de la marque), en Pro seulement ; une version périmée est refusée.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  if (file === "evoly.png") return png(await evolyRoundLogo());
  const m = /^([a-z0-9]{10,40})-(logo|wide)-([0-9a-f]{12})\.png$/.exec(file);
  if (!m) return notFound();
  const [, organizationId, kind, version] = m as unknown as [
    string,
    string,
    "logo" | "wide",
    string,
  ];
  const exists = await db.organization.findUnique({
    where: { id: organizationId },
    select: { id: true },
  });
  if (!exists) return notFound();
  const brand = await walletBrandInput(organizationId, null);
  const url = kind === "logo" ? brand.iconUrl : brand.logoUrl;
  if (!brand.branded || !url || imageVersion(url) !== version)
    return notFound();
  const bytes =
    kind === "logo" ? await googleRoundLogo(url) : await googleWideLogo(url);
  return bytes ? png(bytes) : notFound();
}
