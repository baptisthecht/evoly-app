import "server-only";
import { createBytesCache } from "@/lib/bytesCache";
import { env } from "@/lib/env";
import { imageVersion } from "../wallet/images";
import { brandImageBytes } from "./brand";

/**
 * L'image d'un événement dans l'en-tête de ses e-mails (RG-BRD-02, maquette `UIUX/emails.html`, réglage « Image de
 * l'événement ») : floutée et assombrie par le serveur, comme le fond de la page de vente, puis posée par le gabarit
 * sous un voile de la couleur sombre de l'en-tête. Les messageries n'ont ni filtre ni flou : l'image est préparée ici.
 * Servie par `/api/email/cover/<événement>-<version>.jpg` ; la version suit l'adresse de l'image importée.
 */
const cache = createBytesCache(32 * 1024 * 1024);
const TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
/** Largeur de l'image : deux fois les 520 pixels de l'en-tête sur ordinateur. */
const WIDTH = 1040;
/** Le pixel le plus clair après l'assombrissement (sur 255), quelle que soit l'image importée : sous le voile du
 *  gabarit, le blanc garde 7:1 et le gris des lignes de l'événement 4,8:1 sur le fond le plus clair possible. */
export const COVER_MAX = 132;

/** L'adresse de l'image assombrie d'un événement, ou rien s'il n'en a pas. */
export function eventImage(
  event: { id: string; coverImageUrl: string | null } | null | undefined,
): { dark: string } | null {
  if (!event?.coverImageUrl) return null;
  return {
    dark: `${env().NEXT_PUBLIC_APP_URL}/api/email/cover/${event.id}-${imageVersion(event.coverImageUrl)}.jpg`,
  };
}

/** L'image assombrie (JPEG), gardée en mémoire par adresse ; un échec (fichier illisible, réseau) n'est pas gardé. */
export async function darkCover(url: string): Promise<Uint8Array | null> {
  const hit = cache.get(url);
  if (hit) return hit;
  const source = await brandImageBytes(url, TYPES);
  if (!source) return null;
  try {
    const out = await darken(source.bytes);
    cache.set(url, out);
    return out;
  } catch {
    return null;
  }
}

/** Les réglages de la maquette : flou de 6, luminosité à 85 %, ombre plus forte en haut et surtout en bas, où sont le
 *  titre et l'événement ; puis, pour une image très claire, une baisse uniforme jusqu'à `COVER_MAX`. */
export async function darken(bytes: Uint8Array): Promise<Uint8Array> {
  const sharp = (await import("sharp")).default;
  const resized = await sharp(Buffer.from(bytes), {
    limitInputPixels: 40_000_000,
  })
    .rotate()
    .flatten({ background: "#000000" })
    .resize({ width: WIDTH, withoutEnlargement: true })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = resized.info;
  const raw = (info: { channels: number }) => ({
    raw: { width, height, channels: info.channels as 1 | 2 | 3 | 4 },
  });
  const shade = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".45" stop-color="#000" stop-opacity=".3"/><stop offset="1" stop-color="#000" stop-opacity=".78"/>` +
      `</linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`,
  );
  const shaded = await sharp(resized.data, raw(resized.info))
    .blur(6)
    .modulate({ brightness: 0.85 })
    .composite([{ input: shade }])
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { channels } = await sharp(shaded.data, raw(shaded.info)).stats();
  const max = Math.max(...channels.slice(0, 3).map((c) => c.max));
  const out = sharp(shaded.data, raw(shaded.info));
  if (max > COVER_MAX) out.linear(COVER_MAX / max, 0);
  return new Uint8Array(
    await out.jpeg({ quality: 80, mozjpeg: true }).toBuffer(),
  );
}
