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

/**
 * L'affiche d'un événement en vignette dans ses e-mails (RG-BRD-05, maquette de l'application : « l'affiche en
 * vignette », disposition « Affiche ») : dans l'en-tête, à gauche du nom et de la date de l'événement, dans une case de
 * 64 × 80 pixels. L'affiche y est entière, jamais recadrée (comme sur la page), ses coins arrondis à 6 pixels, calée à
 * gauche et au milieu de la case sur un fond transparent, préparée au double. Servie par
 * `/api/email/poster/<événement>-<version>.png` ; la version suit l'adresse de l'affiche importée.
 */
export const POSTER = { w: 64, h: 80, radius: 6 } as const;
const posters = createBytesCache(8 * 1024 * 1024);

/** L'adresse de la vignette de l'affiche d'un événement, ou rien s'il n'en a pas. */
export function eventPoster(
  event: { id: string; posterImageUrl: string | null } | null | undefined,
): string | null {
  if (!event?.posterImageUrl) return null;
  return `${env().NEXT_PUBLIC_APP_URL}/api/email/poster/${event.id}-${imageVersion(event.posterImageUrl)}.png`;
}

/** La vignette (PNG), gardée en mémoire par adresse ; un échec (fichier illisible, réseau) n'est pas gardé. */
export async function posterThumb(url: string): Promise<Uint8Array | null> {
  const hit = posters.get(url);
  if (hit) return hit;
  const source = await brandImageBytes(url, TYPES);
  if (!source) return null;
  try {
    const out = await thumb(source.bytes);
    posters.set(url, out);
    return out;
  } catch {
    return null;
  }
}

/** L'affiche entière dans la case (au double), coins arrondis, calée à gauche et centrée en hauteur. */
export async function thumb(bytes: Uint8Array): Promise<Uint8Array> {
  const sharp = (await import("sharp")).default;
  const W = POSTER.w * 2;
  const H = POSTER.h * 2;
  const fitted = await sharp(Buffer.from(bytes), {
    limitInputPixels: 40_000_000,
  })
    .rotate()
    .resize({ width: W, height: H, fit: "inside" })
    .ensureAlpha()
    .png()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = fitted.info;
  const r = POSTER.radius * 2;
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" rx="${r}" ry="${r}"/></svg>`,
  );
  const rounded = await sharp(fitted.data)
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();
  const top = Math.floor((H - height) / 2);
  return new Uint8Array(
    await sharp(rounded)
      .extend({
        top,
        bottom: H - height - top,
        left: 0,
        right: W - width,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .png({ compressionLevel: 9 })
      .toBuffer(),
  );
}
