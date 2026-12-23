import "server-only";
import { createBytesCache } from "@/lib/bytesCache";
import {
  RING_PATH,
  appleLayers,
  applePhotoLayers,
  paintImage,
  photoLayer,
  squircle,
} from "../ticketDesign/art";
import { ROSE, WHITE, type TicketColors } from "../ticketDesign/colors";
import {
  baselineIn,
  inkRight,
  measure,
  stackFace,
  svgPaths,
  type TextStyle,
} from "../ticketDesign/text";
import { brandImageBytes } from "../email/brand";
import { opaqueChip } from "./images";

/**
 * Images dessinées des pass (maquette `UIUX/billets-wallet.html`) : le fond en couleur profonde, la date en grand, la
 * pastille blanche (initiale, anneau d'Evoly ou logo de la marque), l'icône d'Evoly. Mêmes entrées, mêmes octets :
 * gardées en mémoire par leur contenu.
 */
const cache = createBytesCache(16 * 1024 * 1024);

export async function cached(
  key: string,
  make: () => Promise<Uint8Array>,
): Promise<Uint8Array> {
  const hit = cache.get(key);
  if (hit) return hit;
  const out = await make();
  cache.set(key, out);
  return out;
}

export async function svgPng(svg: string): Promise<Uint8Array> {
  const sharp = (await import("sharp")).default;
  return new Uint8Array(
    await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer(),
  );
}

/** Un dessin de `w` × `h` points rendu à l'échelle `scale`. */
export const svg = (w: number, h: number, scale: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w * scale)}" height="${Math.round(h * scale)}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

/** L'anneau d'Evoly dans un carré de `size`, posé en (x, y). */
export const ring = (x: number, y: number, size: number, fill: string) =>
  `<path fill="${fill}" transform="translate(${x} ${y}) scale(${size / 100})" d="${RING_PATH}"/>`;

/** Fond du pass Apple (background.png) : la couleur profonde de la maquette, 180 × 220 points ; iOS le floute. */
export function appleBackground(
  c: TicketColors,
  scale: number,
): Promise<Uint8Array> {
  return cached(`apple-bg:${scale}:${JSON.stringify(c)}`, () =>
    paintImage(180, 220, scale, appleLayers(c), "png"),
  );
}

/**
 * Fond du pass Apple avec la photo de l'événement (RG-BRD-05, maquette de la personnalisation) : la photo sous la
 * teinte profonde à 76 %, 180 × 220 points ; iOS la floute. null : photo illisible (le fond sans photo la remplace).
 */
export async function applePhotoBackground(
  url: string,
  c: TicketColors,
  scale: number,
  gray = false,
): Promise<Uint8Array | null> {
  try {
    return await cached(
      `apple-photo:${scale}:${gray}:${url}:${JSON.stringify(c)}`,
      async () => {
        const source = await brandImageBytes(url, [
          "image/png",
          "image/jpeg",
          "image/webp",
        ] as const);
        const photo = source
          ? await photoLayer(source.bytes, 180, 220, scale)
          : null;
        if (!photo) throw new Error("photo illisible");
        return paintImage(180, 220, scale, applePhotoLayers(c, photo), "png", {
          gray,
        });
      },
    );
  } catch {
    return null;
  }
}

/** Vignette du pass Apple (thumbnail.png) : le jour en grand et le mois, calés à droite dans 90 points. */
export function appleThumbnail(
  day: string,
  month: string,
  c: TicketColors,
  scale: number,
): Promise<Uint8Array> {
  return cached(
    `apple-thumb:${scale}:${day}:${month}:${c.day}:${c.label}:${c.labelOpacity}`,
    async () => {
      const dayStyle: TextStyle = {
        faces: [await stackFace("notch")],
        size: 58,
        letterSpacing: -2.9,
      };
      const monthStyle: TextStyle = {
        faces: [await stackFace("text")],
        size: 13,
      };
      // comme la maquette : le jour (hauteur de ligne 0,78), 4 points, le mois (19,5), centrés en hauteur
      const dayH = Math.floor(58 * 0.78 * 64) / 64;
      const top = Math.floor(((90 - (dayH + 4 + 19.5)) / 2) * 64) / 64;
      // lignes de base sur un point entier, comme Chrome dessine la maquette : des lettres nettes à chaque échelle
      const dayBase = Math.round(top + baselineIn(dayH, dayStyle));
      const monthBase = Math.round(
        top + dayH + 4 + baselineIn(19.5, monthStyle),
      );
      // calés à droite comme la maquette, où le dernier chiffre déborde de sa boîte (l'interlettrage négatif qui le
      // suit) ; une image le couperait : jour et mois reculent ensemble jusqu'à laisser un point au bord
      const dayX = 90 - measure(day, dayStyle);
      const monthX = 90 - measure(month, monthStyle);
      const back = Math.max(
        0,
        inkRight(day, dayStyle, dayX) - 89,
        inkRight(month, monthStyle, monthX) - 89,
      );
      const body =
        svgPaths(day, dayStyle, dayX - back, dayBase, c.day) +
        `<g opacity="${c.labelOpacity}">${svgPaths(month, monthStyle, monthX - back, monthBase, c.label)}</g>`;
      return svgPng(svg(90, 90, scale, body));
    },
  );
}

/** Logo de la marque à la hauteur voulue, en PNG ; null s'il est illisible. */
async function brandLogo(
  url: string,
  height: number,
  maxWidth: number,
): Promise<{ png: Uint8Array; width: number; height: number } | null> {
  const source = await brandImageBytes(url, [
    "image/png",
    "image/jpeg",
    "image/webp",
  ] as const);
  if (!source) return null;
  const sharp = (await import("sharp")).default;
  try {
    const { data, info } = await sharp(Buffer.from(source.bytes), {
      limitInputPixels: 40_000_000,
    })
      .resize({ width: maxWidth, height, fit: "inside" })
      .png()
      .toBuffer({ resolveWithObject: true });
    return {
      png: new Uint8Array(data),
      width: info.width,
      height: info.height,
    };
  } catch {
    return null;
  }
}

/** Ce que porte la pastille : le logo de la marque, l'anneau d'Evoly ou une initiale. */
export type Chip =
  | { kind: "logo"; url: string; chip: boolean; opaque?: boolean }
  | { kind: "evoly" }
  | { kind: "initial"; initial: string; ink: string };

/**
 * Pastille du pass Apple (logo.png) : 30 points de haut, coins de la charte, sur une toile transparente de 50 points,
 * la hauteur du haut du pass, pour qu'iOS la garde à sa taille. Le logo y fait 22 points de haut. null : rien à montrer.
 */
export function appleChip(chip: Chip, scale: number) {
  return cached(
    `apple-chip:${scale}:${JSON.stringify(chip)}`,
    async (): Promise<Uint8Array> => {
      if (chip.kind === "logo") {
        const logo = await brandLogo(chip.url, 22 * scale, 146 * scale);
        if (!logo) return new Uint8Array();
        const lw = logo.width / scale;
        const w = chip.chip ? lw + 14 : lw;
        const sharp = (await import("sharp")).default;
        const base = await svgPng(
          svg(
            w,
            50,
            scale,
            chip.chip && !chip.opaque
              ? `<path fill="${WHITE}" d="${squircle(0, 10, w, 30, 8)}"/>`
              : "",
          ),
        );
        // un logo opaque devient la pastille : son fond prolongé jusqu'aux bords, sans cadre blanc autour
        const layer = chip.opaque
          ? {
              input: Buffer.from(
                await opaqueChip(
                  logo.png,
                  7 * scale,
                  (30 * scale - logo.height) / 2,
                  8 * scale,
                ),
              ),
              left: 0,
              top: 10 * scale,
            }
          : {
              input: Buffer.from(logo.png),
              left: Math.round((chip.chip ? 7 : 0) * scale),
              top: Math.round(25 * scale - logo.height / 2),
            };
        return new Uint8Array(
          await sharp(Buffer.from(base))
            .composite([layer])
            .png({ compressionLevel: 9 })
            .toBuffer(),
        );
      }
      const face = `<path fill="${WHITE}" d="${squircle(0, 10, 30, 30, 8)}"/>`;
      if (chip.kind === "evoly")
        return svgPng(svg(30, 50, scale, face + ring(6, 16, 18, ROSE)));
      const st: TextStyle = {
        faces: [await stackFace("headlineMedium")],
        size: 16,
      };
      const w = measure(chip.initial, st);
      return svgPng(
        svg(
          30,
          50,
          scale,
          face +
            svgPaths(
              chip.initial,
              st,
              (30 - w) / 2,
              10 + 7 + baselineIn(16, st),
              chip.ink,
            ),
        ),
      );
    },
  ).then((b) => (b.length ? b : null));
}

/**
 * Logo rond de Google sans favicon : l'initiale ou l'anneau d'Evoly sur un disque blanc de 32 points, comme la maquette,
 * en 660 pixels (Google découpe le cercle).
 */
export function googleChip(
  chip: Exclude<Chip, { kind: "logo" }>,
): Promise<Uint8Array> {
  return cached(`google-chip:${JSON.stringify(chip)}`, async () => {
    const disc = `<rect width="32" height="32" fill="${WHITE}"/>`;
    if (chip.kind === "evoly")
      return svgPng(svg(32, 32, 660 / 32, disc + ring(6, 6, 20, ROSE)));
    const st: TextStyle = {
      faces: [await stackFace("headlineMedium")],
      size: 15,
    };
    const w = measure(chip.initial, st);
    return svgPng(
      svg(
        32,
        32,
        660 / 32,
        disc +
          svgPaths(
            chip.initial,
            st,
            (32 - w) / 2,
            Math.round(8.5 + baselineIn(15, st)),
            chip.ink,
          ),
      ),
    );
  });
}
