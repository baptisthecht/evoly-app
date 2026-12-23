import "server-only";
import { createHash } from "node:crypto";
import { createBytesCache } from "@/lib/bytesCache";
import { brandImageBytes } from "../email/brand";
import { squircle } from "../ticketDesign/art";
import { WHITE } from "../ticketDesign/colors";

/**
 * Images des passes Wallet tirées de la marque (RG-BRD-02) : logo et favicon importés par l'organisateur, réduits aux
 * tailles d'Apple et de Google. Gardées en mémoire par adresse : un nouvel import change l'adresse du fichier.
 */
const cache = createBytesCache(32 * 1024 * 1024);
const TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
type Sharp = import("sharp").Sharp;

/** Version d'une image dans son adresse publique : change avec le fichier importé (Google garde les images en cache). */
export const imageVersion = (url: string) =>
  createHash("sha256").update(url).digest("hex").slice(0, 12);

/** Une ou plusieurs déclinaisons d'une image ; un échec (fichier illisible, réseau) n'est pas gardé : nouvel essai ensuite. */
async function variants(
  key: string,
  url: string,
  count: number,
  render: (img: () => Sharp, index: number) => Promise<Uint8Array>,
): Promise<Uint8Array[] | null> {
  const keys = Array.from({ length: count }, (_, i) => `${key}:${i}:${url}`);
  const hits = keys.map((k) => cache.get(k));
  if (hits.every((h) => h)) return hits as Uint8Array[];
  const source = await brandImageBytes(url, TYPES);
  if (!source) return null;
  const sharp = (await import("sharp")).default;
  const img = () =>
    sharp(Buffer.from(source.bytes), { limitInputPixels: 40_000_000 });
  try {
    const out: Uint8Array[] = [];
    for (let i = 0; i < count; i++) out.push(await render(img, i));
    out.forEach((b, i) => cache.set(keys[i]!, b));
    return out;
  } catch {
    return null;
  }
}

const png = async (s: Sharp) => new Uint8Array(await s.png().toBuffer());
const transparent = { r: 0, g: 0, b: 0, alpha: 0 };

/** Photo de l'événement en bandeau de la carte Google (RG-BRD-05) : 1 032 × 336, la taille que Google conseille. */
export async function googleHero(url: string): Promise<Uint8Array | null> {
  const out = await variants(
    "google-hero",
    url,
    1,
    async (img) =>
      new Uint8Array(
        await img()
          .rotate()
          .resize({ width: 1032, height: 336, fit: "cover" })
          .jpeg({ quality: 85 })
          .toBuffer(),
      ),
  );
  return out?.[0] ?? null;
}

/** Pixels du logo (RVBA) à la taille du pass Apple (160 × 50 au plus), pour savoir s'il ressort sur un fond. */
export async function logoPixels(url: string): Promise<Uint8Array | null> {
  const out = await variants("pixels", url, 1, async (img) => {
    const raw = await img()
      .resize({ width: 160, height: 50, fit: "inside" })
      .ensureAlpha()
      .raw()
      .toBuffer();
    return new Uint8Array(raw);
  });
  return out?.[0] ?? null;
}

/** Largeur et hauteur d'une image PNG (en-tête IHDR). */
export function pngSize(bytes: Uint8Array): { width: number; height: number } {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: v.getUint32(16), height: v.getUint32(20) };
}

/** Logo du billet PDF : 34 px de haut et 340 px de large au plus sur la page, dessiné en 4x, proportions gardées. */
export async function pdfLogo(url: string) {
  const out = await variants("pdf-logo", url, 1, (img) =>
    png(
      img().resize({
        width: 1360,
        height: 136,
        fit: "inside",
        withoutEnlargement: true,
      }),
    ),
  );
  const bytes = out?.[0];
  return bytes ? { png: bytes, ...pngSize(bytes) } : null;
}

/** Icône du pass Apple (écran verrouillé, Mail, notifications) : le favicon, carré de 29 points, en 1x, 2x et 3x. */
export function appleIcon(url: string) {
  return variants("apple-icon", url, 3, (img, i) =>
    png(
      img().resize({
        width: 29 * (i + 1),
        height: 29 * (i + 1),
        fit: "contain",
        background: transparent,
      }),
    ),
  );
}

/**
 * Logo rond de Google Wallet : le favicon sur un disque blanc (l'encre s'il ne se lit pas sur le blanc), à 22 points
 * dans 32 comme la maquette, carré de 660 pixels (Google le découpe en cercle).
 */
export async function googleRoundLogo(url: string, fill = WHITE) {
  const side = 660;
  const box = Math.round((side * 22) / 32);
  return (
    (
      await variants(`google-logo:${fill}`, url, 1, async (img) => {
        const sharp = (await import("sharp")).default;
        const icon = await img()
          .resize({
            width: box,
            height: box,
            fit: "contain",
            background: transparent,
          })
          .png()
          .toBuffer();
        return png(
          sharp({
            create: {
              width: side,
              height: side,
              channels: 4,
              background: fill,
            },
          }).composite([
            { input: icon, left: (side - box) / 2, top: (side - box) / 2 },
          ]),
        );
      })
    )?.[0] ?? null
  );
}

/**
 * Logo rond de Google sans favicon : le logo de la marque, dans le plus grand rectangle à ses proportions qui tient
 * dans le cercle (à 84 %), sur un disque de la couleur donnée (blanc, sa pastille ; l'aplat de la carte, un logo
 * blanc) ou, sans couleur, sur son propre fond prolongé (un logo opaque). 660 pixels, Google découpe le cercle.
 */
export async function googleLogoDisc(url: string, fill: string | null) {
  const side = 660;
  return (
    (
      await variants(`google-disc:${fill ?? "fond"}`, url, 1, async (img) => {
        const sharp = (await import("sharp")).default;
        const meta = await img().metadata();
        const turn = Math.atan2(meta.height ?? 1, meta.width ?? 1);
        const logo = await img()
          .resize({
            width: Math.round(0.84 * side * Math.cos(turn)),
            height: Math.round(0.84 * side * Math.sin(turn)),
            fit: "inside",
          })
          .ensureAlpha()
          .png()
          .toBuffer({ resolveWithObject: true });
        const left = Math.floor((side - logo.info.width) / 2);
        const top = Math.floor((side - logo.info.height) / 2);
        if (!fill)
          return png(
            sharp(logo.data).extend({
              left,
              right: side - logo.info.width - left,
              top,
              bottom: side - logo.info.height - top,
              extendWith: "copy",
            }),
          );
        return png(
          sharp({
            create: {
              width: side,
              height: side,
              channels: 4,
              background: fill,
            },
          }).composite([{ input: logo.data, left, top }]),
        );
      })
    )?.[0] ?? null
  );
}

/**
 * Pastille d'un logo opaque (un JPEG, par exemple) : son image prolongée de ses propres bords jusqu'à la taille de la
 * pastille, aux coins de la charte. Son fond, blanc, noir ou en dégradé, devient la pastille : ni cadre blanc autour,
 * ni bord net sur la couleur. `padX`, `padY` et `radius` en pixels de l'image.
 */
export async function opaqueChip(
  logo: Uint8Array,
  padX: number,
  padY: number,
  radius: number,
): Promise<Uint8Array> {
  const sharp = (await import("sharp")).default;
  const { width, height } = pngSize(logo);
  const left = Math.round(padX);
  const top = Math.floor(padY);
  const bottom = Math.round(2 * padY) - top;
  const w = width + 2 * left;
  const h = height + top + bottom;
  const extended = await sharp(Buffer.from(logo))
    .ensureAlpha()
    .extend({ left, right: left, top, bottom, extendWith: "copy" })
    .png()
    .toBuffer();
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><path d="${squircle(0, 0, w, h, radius)}"/></svg>`,
  );
  return png(sharp(extended).composite([{ input: mask, blend: "dest-in" }]));
}
