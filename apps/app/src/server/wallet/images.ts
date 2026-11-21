import "server-only";
import { createHash } from "node:crypto";
import { O_PATH, palette } from "@evoly/ui";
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

/** Logo du pass Apple : dans 160 × 50 points, en 1x, 2x et 3x, proportions gardées. */
export function appleLogo(url: string) {
  return variants("apple-logo", url, 3, (img, i) =>
    png(
      img().resize({
        width: 160 * (i + 1),
        height: 50 * (i + 1),
        fit: "inside",
      }),
    ),
  );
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

/** Logo large de Google Wallet : le logo dans 1 280 × 400 pixels transparents, calé à gauche (haut de la carte). */
export async function googleWideLogo(url: string) {
  return (
    (
      await variants("google-wide", url, 1, async (img) => {
        const { data, info } = await img()
          .resize({ width: 1280, height: 400, fit: "inside" })
          .png()
          .toBuffer({ resolveWithObject: true });
        const sharp = (await import("sharp")).default;
        const top = Math.floor((400 - info.height) / 2);
        return png(
          sharp(data).extend({
            top,
            bottom: 400 - info.height - top,
            left: 0,
            right: 1280 - info.width,
            background: transparent,
          }),
        );
      })
    )?.[0] ?? null
  );
}

/** Logo rond d'Evoly pour Google Wallet (sans marque) : le O rose sur charbon, dans la zone sûre du cercle. */
export async function evolyRoundLogo(): Promise<Uint8Array> {
  const hit = cache.get("evoly-round");
  if (hit) return hit;
  const sharp = (await import("sharp")).default;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="660" height="660" viewBox="-96 -96 192 192"><rect x="-96" y="-96" width="192" height="192" fill="${palette.charbon}"/><path fill="${palette.rose}" d="${O_PATH}"/></svg>`;
  const out = await png(sharp(Buffer.from(svg)));
  cache.set("evoly-round", out);
  return out;
}
