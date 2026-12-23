/**
 * Couleurs des billets PDF et des pass Wallet (maquette `UIUX/billets-wallet.html`, validée le 22 décembre 2026) : la
 * couleur de l'événement en teintes profondes, comme le billet du Wallet de la page d'accueil ; sans marque, le thème
 * d'Evoly (encre et rose). Texte et libellés choisis par leur contraste (RG-BRD-01), WCAG et OKLCH calculés comme
 * dans la maquette. Écrites ici, hors des jetons du design system (test design-tokens) tant que la nouvelle charte
 * n'y est pas : à en reprendre quand elle y sera.
 */

export type Rgb = readonly [number, number, number];

export const ROSE = "#ff3d8b";
export const ENCRE = "#121216";
export const WHITE = "#ffffff";
/** Gris de la charte : fond des encadrés, filets, texte secondaire, rouge des alertes. */
export const SURFACE = "#f5f5f7";
export const LINE = "#e4e4e9";
export const INK_SOFT = "#55555f";
export const DANGER_DEEP = "#b02b27";
/**
 * Gris et orange de la charte que le kit d'installation de salle emploie aussi (maquette
 * `UIUX/etiquettes-et-facture.html`, validée le 22 décembre 2026) : texte discret à 3,65:1, filet fort, fond des
 * étapes, point des places réservées.
 */
export const INK_MUTE = "#85858f";
export const LINE_STRONG = "#d0d0d7";
export const SURFACE_2 = "#ececf0";
export const WARNING = "#dd6b20";

const W: Rgb = [255, 255, 255];
/** Texte sombre d'Android sur une carte claire. */
const G_INK: Rgb = [32, 33, 36];

export const rgbOf = (hex: string): Rgb => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
];

export const hexOf = (c: readonly number[]): string =>
  "#" +
  c
    .map((v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

const lin = (v: number) => {
  const x = v / 255;
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
};
const unlin = (v: number) =>
  255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const lum = (c: Rgb) =>
  0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);

/** Contraste WCAG entre deux couleurs. */
export function contrast(a: Rgb, b: Rgb): number {
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** `a` posé sur `b` avec l'opacité `t`. */
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] * t + b[0] * (1 - t),
  a[1] * t + b[1] * (1 - t),
  a[2] * t + b[2] * (1 - t),
];

export function oklch(c: Rgb): [number, number, number] {
  const [r, g, b] = c.map(lin) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), (Math.atan2(B, A) * 180) / Math.PI];
}

/** Couleur OKLCH vers sRGB ; la saturation baisse jusqu'à ce que la couleur existe en sRGB. */
export function fromOklch(L: number, C: number, H: number): Rgb {
  for (let c = C; ; c -= 0.002) {
    const h = (H * Math.PI) / 180;
    const A = c * Math.cos(h);
    const B = c * Math.sin(h);
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    const lr = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    if (c <= 0 || lr.every((v) => v >= -0.0001 && v <= 1.0001))
      return lr.map((v) =>
        unlin(Math.min(1, Math.max(0, v))),
      ) as unknown as Rgb;
  }
}

interface Shades {
  /** Couleur exacte de l'événement. */
  c: string;
  glow: string;
  from: string;
  to: string;
}

/** Les huit couleurs de la barre de création, avec les teintes du billet de l'accueil (section « Votre marque »). */
const PRESETS: Readonly<Record<string, Omit<Shades, "c">>> = {
  "#1e6bff": { glow: "#3b6dff", from: "#1a2a66", to: "#0b1230" },
  "#7c4dff": { glow: "#9a7bff", from: "#2c1a66", to: "#100a29" },
  "#ff4fa3": { glow: "#ff6fb3", from: "#5e1638", to: "#230814" },
  "#7a1f35": { glow: "#c4405f", from: "#4d1222", to: "#1d060c" },
  "#ff5a1f": { glow: "#ff7a45", from: "#6b2410", to: "#250b04" },
  "#ffd43b": { glow: "#ffd43b", from: "#5a4a12", to: "#1f1a06" },
  "#12b76a": { glow: "#2ed18a", from: "#0e4a33", to: "#041a12" },
  "#17171c": { glow: "#55555f", from: "#26262c", to: "#0b0b0e" },
};

/** Sans marque (RG-BRD-03) : le thème d'Evoly ; un fond un peu plus profond que « Noir » garde le rose lisible. */
const EVOLY: Shades = {
  c: ENCRE,
  glow: "#55555f",
  from: "#1c1c22",
  to: "#0b0b0e",
};

/**
 * La lueur ne descend jamais sous 3:1 avec le blanc : aucun grand texte n'y perd sa lisibilité. Elle fonce en gardant
 * sa teinte et sa saturation : une couleur très pâle (un jaune presque blanc) garde une lueur de sa couleur, pas grise.
 */
function capGlow(L: number, C: number, H: number): string {
  let c = fromOklch(L, C, H);
  while (contrast(W, c) < 3 && L > 0.3) c = fromOklch((L -= 0.005), C, H);
  return hexOf(c);
}

/** Une couleur réglée par l'organisateur prend des teintes profondes de la même famille. */
function deepShades(color: string): Shades {
  const c = color.toLowerCase();
  const preset = PRESETS[c];
  if (preset)
    return { c, ...preset, glow: capGlow(...oklch(rgbOf(preset.glow))) };
  const [L, C, H] = oklch(rgbOf(c));
  return {
    c,
    from: hexOf(fromOklch(0.22 + 0.21 * L, Math.min(0.48 * C, 0.13), H)),
    to: hexOf(fromOklch(0.13 + 0.09 * L, Math.min(0.24 * C, 0.06), H)),
    glow: capGlow(Math.max(L + 0.04, 0.56), Math.min(C, 0.2), H),
  };
}

/** Google choisit le blanc ou le noir du texte et pâlit ses libellés : ils doivent rester à 4,5:1 avec l'un ou l'autre. */
const readableOnGoogle = (c: Rgb) =>
  [W, G_INK].some((t) => contrast(mix(t, c, 0.8), c) >= 4.5);

/**
 * Fond de la carte Google : un aplat, la couleur exacte, à peine plus foncée ou plus claire (même teinte) si ses
 * libellés passaient sous 4,5:1 ; le plus petit écart de clarté qui suffit.
 */
export function googleBackground(hex: string): string {
  if (readableOnGoogle(rgbOf(hex))) return hex.toLowerCase();
  const [L, C, H] = oklch(rgbOf(hex));
  for (let d = 0.01; d < 0.6; d += 0.01)
    for (const l of [L - d, L + d]) {
      if (l < 0.15 || l > 0.97) continue;
      const c = fromOklch(l, C, H);
      if (readableOnGoogle(c)) return hexOf(c);
    }
  return hex.toLowerCase();
}

/** Texte attendu d'Android sur la carte : blanc si ses libellés y restent lisibles, sinon son gris presque noir. */
export const googleText = (hex: string) =>
  contrast(mix(W, rgbOf(hex), 0.8), rgbOf(hex)) >= 4.5 ? WHITE : "#202124";

export interface TicketColors {
  /** Sans couleur réglée : le thème d'Evoly. */
  evoly: boolean;
  /** Couleur exacte (encre sans marque). */
  color: string;
  /** Dégradé profond, du haut vers le bas, et sa lueur. */
  from: string;
  to: string;
  glow: string;
  /** Texte sur la couleur : blanc. */
  text: string;
  /**
   * Libellés, mot du bandeau et mois : l'accent s'il reste lisible, le rose sans marque, sinon le blanc atténué juste
   * assez pour garder 4,5:1 (`opacity`).
   */
  label: string;
  labelOpacity: number;
  /** Libellés en une couleur pleine (pass Apple) : le blanc atténué posé sur le haut du dégradé. */
  labelSolid: string;
  /** Le jour en grand : blanc, rose sans marque. */
  day: string;
  /** L'initiale sur la pastille blanche. */
  chipInk: string;
  /** Carte Google : fond en aplat et texte attendu d'Android. */
  google: { background: string; text: string };
}

/** Couleurs d'un billet : celle de l'événement (sinon de la marque), son accent ; null, null : le thème d'Evoly. */
export function ticketColors(
  color: string | null,
  accent: string | null,
): TicketColors {
  const evoly = !color;
  const t = color ? deepShades(color) : EVOLY;
  const from = rgbOf(t.from);
  const to = rgbOf(t.to);
  const readable = (c: string) =>
    [from, to].every((b) => contrast(rgbOf(c), b) >= 4.5);
  let a = 0.7;
  while (contrast(mix(W, from, a), from) < 4.5 && a < 1) a += 0.05;
  const label =
    accent && readable(accent)
      ? accent.toLowerCase()
      : evoly && readable(ROSE)
        ? ROSE
        : null;
  const background = googleBackground(t.c);
  return {
    evoly,
    color: t.c,
    from: t.from,
    to: t.to,
    glow: t.glow,
    text: WHITE,
    label: label ?? WHITE,
    labelOpacity: label ? 1 : Math.min(1, a),
    labelSolid: label ?? hexOf(mix(W, from, Math.min(1, a))),
    day: evoly ? ROSE : WHITE,
    chipInk: t.to,
    google: { background, text: googleText(background) },
  };
}

/**
 * Couleurs du texte sur la photo voilée de l'événement (`veil` : la part la plus faible de la teinte profonde). Sur
 * le fond le plus clair possible, celui d'une photo toute blanche, libellés, mot du bandeau, mois et jour gardent leur
 * couleur s'ils y restent à 4,5:1, sinon ils passent au blanc, atténué juste assez.
 */
export function photoColors(c: TicketColors, veil: number): TicketColors {
  const ground = mix(rgbOf(c.to), W, veil);
  const readable = (hex: string) => contrast(rgbOf(hex), ground) >= 4.5;
  let a = 0.7;
  while (contrast(mix(W, ground, a), ground) < 4.5 && a < 1) a += 0.05;
  const label = c.labelOpacity === 1 && readable(c.label) ? c.label : null;
  return {
    ...c,
    label: label ?? WHITE,
    labelOpacity: label ? 1 : Math.min(1, a),
    labelSolid: label ?? hexOf(mix(W, ground, Math.min(1, a))),
    day: readable(c.day) ? c.day : WHITE,
  };
}

/** Une couleur en gris, comme le filtre `grayscale(1)` de la maquette. */
export function gray(hex: string): string {
  const [r, g, b] = rgbOf(hex);
  const v = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return hexOf([v, v, v]);
}

/** Billet qui ne vaut plus : les mêmes couleurs, en gris. */
export function grayColors(c: TicketColors): TicketColors {
  const background = googleBackground(gray(c.google.background));
  return {
    ...c,
    color: gray(c.color),
    from: gray(c.from),
    to: gray(c.to),
    glow: gray(c.glow),
    text: gray(c.text),
    label: gray(c.label),
    labelSolid: gray(c.labelSolid),
    day: gray(c.day),
    chipInk: gray(c.chipInk),
    google: { background, text: googleText(background) },
  };
}

/** Couleur pour le pass Apple : « rgb(r, g, b) ». */
export const appleRgb = (hex: string) => {
  const [r, g, b] = rgbOf(hex);
  return `rgb(${r}, ${g}, ${b})`;
};

const INK: Rgb = rgbOf(ENCRE);

/**
 * Couleur d'une zone sur les étiquettes et les panneaux du kit : la couleur exacte, avec l'encre ou le blanc, le plus
 * lisible des deux ; à peine plus foncée ou plus claire (même teinte) si aucun des deux n'y atteint 4,5:1.
 */
export function zoneFill(hex: string): { background: string; ink: string } {
  const best = (c: Rgb) => (contrast(W, c) >= contrast(INK, c) ? WHITE : ENCRE);
  const ok = (c: Rgb) => contrast(rgbOf(best(c)), c) >= 4.5;
  let c = /^#[0-9a-f]{6}$/i.test(hex) ? rgbOf(hex) : INK;
  if (!ok(c)) {
    const [L, C, H] = oklch(c);
    search: for (let d = 0.01; d < 0.6; d += 0.01)
      for (const l of [L - d, L + d]) {
        if (l < 0.15 || l > 0.97) continue;
        const t = fromOklch(l, C, H);
        if (ok(t)) {
          c = t;
          break search;
        }
      }
  }
  return { background: hexOf(c), ink: best(c) };
}

/** Liseré d'une pastille trop pâle pour son fond (un jaune sur le blanc) : la même teinte, plus foncée, à 3:1 au moins. */
export function edgeOn(hex: string, ground: string): string | null {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return null;
  const g = rgbOf(ground);
  if (contrast(rgbOf(hex), g) >= 3) return null;
  const [L, C, H] = oklch(rgbOf(hex));
  for (let l = L; l > 0.1; l -= 0.01) {
    const t = fromOklch(l, C, H);
    if (contrast(t, g) >= 3) return hexOf(t);
  }
  return ENCRE;
}
