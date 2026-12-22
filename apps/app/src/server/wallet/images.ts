import "server-only";
import { createHash } from "node:crypto";
import { createBytesCache } from "@/lib/bytesCache";
import { brandImageBytes } from "../email/brand";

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

/** Logo rond de Google Wallet : le favicon, carré de 660 pixels (Google le découpe en cercle). */
export async function googleRoundLogo(url: string) {
  return (
    (
      await variants("google-logo", url, 1, (img) =>
        png(
          img().resize({
            width: 660,
            height: 660,
            fit: "contain",
            background: transparent,
          }),
        ),
      )
    )?.[0] ?? null
  );
}
