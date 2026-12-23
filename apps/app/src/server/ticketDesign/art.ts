import { contrast, rgbOf, type Rgb, type TicketColors } from "./colors";

/**
 * Formes et fonds des billets : dégradés calculés pixel par pixel comme les dégradés CSS de la maquette (interpolation
 * en sRGB, couches transparentes prémultipliées), coins en super-ellipse de la charte, anneau d'Evoly.
 */

/** Anneau d'Evoly (symbole du logo, `UIUX/logos/final/symbole`), dans un carré de 100. */
export const RING_PATH =
  "M87.79 17.27C103.44 35.33 104.11 61.95 89.4 80.78C74.68 99.61 48.7 105.4 27.38 94.59L44.99 72.05C53.53 73.99 62.42 70.82 67.82 63.92C73.21 57.02 74.13 47.63 70.18 39.81ZM55.01 27.95C46.47 26.01 37.58 29.18 32.18 36.08C26.79 42.98 25.87 52.37 29.82 60.19L12.21 82.73C-3.44 64.67 -4.11 38.05 10.6 19.22C25.32 0.39 51.3 -5.4 72.62 5.41Z";

/** Pictogramme du billet qui ne vaut plus (cercle barré), dans un carré de 24, tracé de 1,75. */
export const VOID_ICON = {
  circle: { cx: 12, cy: 12, r: 9.25 },
  line: [5.5, 18.5, 18.5, 5.5] as const,
  stroke: 1.75,
};

/** Coins de la charte : `corner-shape: superellipse(1.5)`, une super-ellipse d'exposant 2^1,5. */
const EXPONENT = 2 ** 1.5;

/** Rectangle aux coins en super-ellipse, en tracé SVG (y vers le bas). */
export function squircle(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  steps = 16,
): string {
  const rad = Math.min(r, w / 2, h / 2);
  const e = 2 / EXPONENT;
  const pts: [number, number][] = [];
  // centres des quatre coins, dans le sens des aiguilles d'une montre depuis le haut à droite
  const corners: [number, number, number][] = [
    [x + w - rad, y + rad, -90],
    [x + w - rad, y + h - rad, 0],
    [x + rad, y + h - rad, 90],
    [x + rad, y + rad, 180],
  ];
  for (const [cx, cy, start] of corners)
    for (let i = 0; i <= steps; i++) {
      const a = ((start + (90 * i) / steps) * Math.PI) / 180;
      const c = Math.cos(a);
      const s = Math.sin(a);
      pts.push([
        cx + rad * Math.sign(c) * Math.abs(c) ** e,
        cy + rad * Math.sign(s) * Math.abs(s) ** e,
      ]);
    }
  return (
    pts
      .map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(3)} ${py.toFixed(3)}`)
      .join("") + "Z"
  );
}

interface Stop {
  color: Rgb;
  alpha: number;
  at: number;
}
export type Layer =
  | { kind: "linear"; angle: number; stops: Stop[] }
  /** Ellipse de rayons rx × ry (parts de la largeur et de la hauteur), centrée en (cx, cy) (mêmes parts). */
  | {
      kind: "radial";
      rx: number;
      ry: number;
      cx: number;
      cy: number;
      stops: Stop[];
    }
  /** Image opaque (RVB) qui couvre tout le fond, déjà à la taille du dessin (une photo en `cover`). */
  | { kind: "image"; width: number; height: number; data: Uint8Array };

const stop = (hex: string, at: number, alpha = 1): Stop => ({
  color: rgbOf(hex),
  alpha,
  at,
});

/** Couleur prémultipliée d'un dégradé à la position t. */
function sample(stops: Stop[], t: number): [number, number, number, number] {
  const first = stops[0]!;
  const last = stops.at(-1)!;
  const pre = (s: Stop): [number, number, number, number] => [
    s.color[0] * s.alpha,
    s.color[1] * s.alpha,
    s.color[2] * s.alpha,
    s.alpha,
  ];
  if (t <= first.at) return pre(first);
  if (t >= last.at) return pre(last);
  for (let i = 1; i < stops.length; i++) {
    const b = stops[i]!;
    if (t > b.at) continue;
    const a = stops[i - 1]!;
    const f = b.at === a.at ? 1 : (t - a.at) / (b.at - a.at);
    const pa = pre(a);
    const pb = pre(b);
    return [0, 1, 2, 3].map((k) => pa[k]! + (pb[k]! - pa[k]!) * f) as [
      number,
      number,
      number,
      number,
    ];
  }
  return pre(last);
}

/** Bandeau du billet PDF : la lueur en haut à droite sur le dégradé profond (comme le billet de l'accueil). */
export const bandLayers = (c: TicketColors): Layer[] => [
  {
    kind: "radial",
    rx: 1.2,
    ry: 1.2,
    cx: 0.9,
    cy: 0,
    stops: [stop(c.glow, 0), stop(c.glow, 0.6, 0)],
  },
  { kind: "linear", angle: 160, stops: [stop(c.from, 0), stop(c.to, 1)] },
];

/**
 * Bandeau du billet avec la photo de l'événement (maquette de la personnalisation, quand la page l'a en bannière ou en
 * plein écran) : la photo sous la teinte la plus profonde, à 82 % en haut, 72 % au milieu et 86 % en bas.
 */
export const photoBandLayers = (c: TicketColors, photo: Layer): Layer[] => [
  {
    kind: "linear",
    angle: 180,
    stops: [stop(c.to, 0, 0.82), stop(c.to, 0.5, 0.72), stop(c.to, 1, 0.86)],
  },
  photo,
];
/** Part la plus faible du voile sur la photo : le bandeau du billet, le fond du pass Apple. */
export const PHOTO_VEIL = { band: 0.72, apple: 0.76 } as const;

/** Fond du pass Apple avec la photo : sous la teinte la plus profonde à 76 % ; l'iPhone floute le tout. */
export const applePhotoLayers = (c: TicketColors, photo: Layer): Layer[] => [
  {
    kind: "linear",
    angle: 180,
    stops: [stop(c.to, 0, PHOTO_VEIL.apple), stop(c.to, 1, PHOTO_VEIL.apple)],
  },
  photo,
];

/** Une photo toute blanche, le pire fond d'un texte clair : la lisibilité sous le voile se vérifie dessus. */
export const WHITE_PHOTO: Layer = {
  kind: "linear",
  angle: 180,
  stops: [stop("#ffffff", 0), stop("#ffffff", 1)],
};

/** La photo si elle se lit (une image abîmée ne doit pas changer les couleurs du texte prévues pour la photo). */
export async function readablePhoto(
  bytes: Uint8Array,
): Promise<Uint8Array | null> {
  const sharp = (await import("sharp")).default;
  try {
    await sharp(Buffer.from(bytes), { limitInputPixels: 60_000_000 })
      .resize(8, 8)
      .raw()
      .toBuffer();
    return bytes;
  } catch {
    return null;
  }
}

/** Une photo à la taille du dessin (`cover`, centrée), en pixels RVB ; null si elle ne se lit pas. */
export async function photoLayer(
  bytes: Uint8Array,
  width: number,
  height: number,
  scale: number,
): Promise<Layer | null> {
  const W = Math.round(width * scale);
  const H = Math.round(height * scale);
  const sharp = (await import("sharp")).default;
  try {
    const data = await sharp(Buffer.from(bytes), {
      limitInputPixels: 60_000_000,
    })
      .rotate()
      .resize({ width: W, height: H, fit: "cover" })
      .removeAlpha()
      .raw()
      .toBuffer();
    return { kind: "image", width: W, height: H, data: new Uint8Array(data) };
  } catch {
    return null;
  }
}

/** Fond du pass Apple : deux lueurs en bas, sur le même dégradé (le billet du Wallet de l'accueil). */
export const appleLayers = (c: TicketColors): Layer[] => [
  {
    kind: "radial",
    rx: 0.85,
    ry: 0.42,
    cx: 1,
    cy: 1,
    stops: [stop(c.glow, 0), stop(c.glow, 0.38, 0.38), stop(c.glow, 0.78, 0)],
  },
  {
    kind: "radial",
    rx: 0.9,
    ry: 0.4,
    cx: 0,
    cy: 1,
    stops: [stop(c.glow, 0, 0.35), stop(c.glow, 0.7, 0)],
  },
  { kind: "linear", angle: 168, stops: [stop(c.from, 0), stop(c.to, 1)] },
];

/** Tramage léger et toujours le même (le fichier ne change pas d'un appel à l'autre) : pas de bandes dans le dégradé. */
function noise(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296 - 0.5;
  };
}

/**
 * Couleur du fond de `width` × `height` pixels CSS au point (x, y), avant arrondi ; couches de la plus haute à la plus
 * basse (comme `background` en CSS). `gray` : le filtre `grayscale(1)` des billets qui ne valent plus.
 */
export function colorAt(
  width: number,
  height: number,
  layers: Layer[],
  x: number,
  y: number,
  gray = false,
): [number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i]!;
    if (l.kind === "image") {
      const ix = Math.min(l.width - 1, Math.floor((x / width) * l.width));
      const iy = Math.min(l.height - 1, Math.floor((y / height) * l.height));
      const at = (Math.max(0, iy) * l.width + Math.max(0, ix)) * 3;
      r = l.data[at]!;
      g = l.data[at + 1]!;
      b = l.data[at + 2]!;
      continue;
    }
    let t: number;
    if (l.kind === "linear") {
      const a = (l.angle * Math.PI) / 180;
      const dx = Math.sin(a);
      const dy = -Math.cos(a);
      const len =
        Math.abs(width * Math.sin(a)) + Math.abs(height * Math.cos(a));
      t = ((x - width / 2) * dx + (y - height / 2) * dy) / len + 0.5;
    } else {
      t = Math.hypot(
        (x - l.cx * width) / (l.rx * width),
        (y - l.cy * height) / (l.ry * height),
      );
    }
    const [pr, pg, pb, pa] = sample(l.stops, t);
    r = pr + r * (1 - pa);
    g = pg + g * (1 - pa);
    b = pb + b * (1 - pa);
  }
  if (gray) r = g = b = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return [r, g, b];
}

/** Pixels RVB du fond (`colorAt`) dessiné à l'échelle `scale`. */
export function paint(
  width: number,
  height: number,
  scale: number,
  layers: Layer[],
  o: { gray?: boolean; dither?: boolean } = {},
): { data: Uint8Array; width: number; height: number } {
  const W = Math.round(width * scale);
  const H = Math.round(height * scale);
  const data = new Uint8Array(W * H * 3);
  const rand = noise(0x9e3779b9);
  const d = o.dither ? rand : () => 0;
  for (let py = 0; py < H; py++) {
    const y = (py + 0.5) / scale;
    for (let px = 0; px < W; px++) {
      const c = colorAt(width, height, layers, (px + 0.5) / scale, y, o.gray);
      const i = (py * W + px) * 3;
      for (let k = 0; k < 3; k++)
        data[i + k] = Math.min(255, Math.max(0, Math.round(c[k]! + d())));
    }
  }
  return { data, width: W, height: H };
}

/**
 * Abscisse où un texte de couleur `color`, posé entre `top` et `bottom` à partir de `x0`, passerait sous 4,5:1 sur le
 * fond (plancher, WCAG 1.4.3) ; `x1` s'il reste lisible jusque-là. Marge de 0,1 pour la compression de l'image.
 */
export function legibleUntil(
  width: number,
  height: number,
  layers: Layer[],
  color: string,
  x0: number,
  x1: number,
  top: number,
  bottom: number,
  gray = false,
): number {
  const c = rgbOf(color);
  for (let x = Math.floor(x0); x < x1; x++)
    for (const y of [top, (top + bottom) / 2, bottom])
      if (contrast(c, colorAt(width, height, layers, x + 0.5, y, gray)) < 4.6)
        return x;
  return x1;
}

/** Le fond en image : JPEG (PDF) ou PNG (pass Apple). */
export async function paintImage(
  width: number,
  height: number,
  scale: number,
  layers: Layer[],
  format: "jpeg" | "png",
  o: { gray?: boolean } = {},
): Promise<Uint8Array> {
  const px = paint(width, height, scale, layers, {
    gray: o.gray,
    dither: format === "jpeg",
  });
  const sharp = (await import("sharp")).default;
  const img = sharp(Buffer.from(px.data), {
    raw: { width: px.width, height: px.height, channels: 3 },
  });
  const out =
    format === "jpeg"
      ? img.jpeg({ quality: 92, chromaSubsampling: "4:4:4" })
      : img.png({ compressionLevel: 9 });
  return new Uint8Array(await out.toBuffer());
}
