import { db } from "@/lib/db";
import { ENCRE, WHITE } from "@/server/ticketDesign/colors";
import { logoVisibleShare, walletBrandInput } from "@/server/wallet/identity";
import {
  googleHero,
  googleLogoDisc,
  googleRoundLogo,
  imageVersion,
  logoPixels,
} from "@/server/wallet/images";
import { googleChip } from "@/server/wallet/passArt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const notFound = () => new Response("Introuvable", { status: 404 });
const image = (type: string) => (bytes: Uint8Array) =>
  new Response(Buffer.from(bytes), {
    headers: {
      "content-type": type,
      // la version est dans le nom : une nouvelle image a une nouvelle adresse
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
const png = image("image/png");
const jpeg = image("image/jpeg");

/** Photo d'un événement en bandeau de la carte (RG-BRD-05) : celle que son billet porte, à sa version. */
async function heroResponse(
  organizationId: string,
  eventId: string,
  version: string,
) {
  const event = await db.event.findFirst({
    where: { id: eventId, organizationId },
    select: { id: true },
  });
  if (!event) return notFound();
  const { photo } = await walletBrandInput(organizationId, eventId);
  if (!photo || imageVersion(photo) !== version) return notFound();
  const bytes = await googleHero(photo);
  return bytes ? jpeg(bytes) : notFound();
}

/** Disque du favicon : blanc, comme la pastille ; l'encre pour un favicon qui ne se lit que sur le foncé. */
async function faviconDisc(url: string): Promise<string> {
  const px = await logoPixels(url);
  const onWhite = px ? (logoVisibleShare(px, WHITE) ?? 0) : 1;
  const onInk = px ? (logoVisibleShare(px, ENCRE) ?? 0) : 0;
  return onWhite < 0.5 && onInk > onWhite ? ENCRE : WHITE;
}

/**
 * RG-BRD-02 : logo rond de la carte Google Wallet, à la taille de Google, qui le télécharge à l'ajout du billet : le
 * favicon de la marque sur son disque (une version périmée est refusée), sinon son logo dans le disque (son nom dit la
 * couleur du disque, ou « fond » pour le propre fond d'un logo opaque), sinon la pastille de la maquette, l'initiale
 * sur un disque blanc (son nom dit la lettre et sa couleur) ou l'anneau d'Evoly.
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
  const hero =
    /^([a-z0-9]{10,40})-photo-([a-z0-9]{10,40})-([0-9a-f]{12})\.jpg$/.exec(
      file,
    );
  if (hero) return heroResponse(hero[1]!, hero[2]!, hero[3]!);
  const icon = /^([a-z0-9]{10,40})-logo-([0-9a-f]{12})\.png$/.exec(file);
  const mark =
    /^([a-z0-9]{10,40})-disque-([0-9a-f]{12})-(fond|[0-9a-f]{6})\.png$/.exec(
      file,
    );
  const m = icon ?? mark;
  if (!m) return notFound();
  const [, organizationId, version] = m as unknown as [string, string, string];
  const disc = mark?.[3] ?? null;
  const exists = await db.organization.findUnique({
    where: { id: organizationId },
    select: { id: true },
  });
  if (!exists) return notFound();
  const brand = await walletBrandInput(organizationId, null);
  const url = disc ? brand.logoUrl : brand.iconUrl;
  if (!brand.branded || !url || imageVersion(url) !== version)
    return notFound();
  const bytes = disc
    ? await googleLogoDisc(url, disc === "fond" ? null : `#${disc}`)
    : await googleRoundLogo(url, await faviconDisc(url));
  return bytes ? png(bytes) : notFound();
}
