/*
 * Le gabarit des e-mails d'Evoly (nouvelle charte, modèle C choisi par le porteur le 22 décembre 2026, avec l'en-tête
 * qu'il a validé le même soir).
 *
 * Un seul modèle de base : un en-tête sombre (l'encre et deux lueurs roses, ou la couleur de l'organisateur, le titre
 * en très grand, l'événement dessous, la marque en bas à droite), puis un corps blanc fait de blocs, puis le pied.
 * Chaque e-mail n'en change que les blocs. Le HTML est celui de la maquette validée (UIUX/emails.html), au caractère près :
 * tableaux, styles en ligne, valeurs en dur ; les règles du téléphone et du thème sombre sont sous @media.
 *
 * Module pur (ni base ni secret) : les e-mails le nourrissent de textes déjà traduits et d'adresses déjà construites.
 */

/* ---------- Jetons de la charte (jour et nuit), écrits en dur ---------- */

export const DAY = {
  outer: "#f5f5f7",
  card: "#ffffff",
  ink: "#121216",
  soft: "#55555f",
  line: "#e4e4e9",
  strong: "#d0d0d7",
  surface: "#f5f5f7",
} as const;
export const NIGHT = {
  outer: "#1b1b20",
  card: "#121216",
  ink: "#f4f4f6",
  soft: "#a6a6b0",
  line: "#2a2a2d",
  strong: "#414145",
  surface: "#1b1b20",
} as const;
const PINK = "#ff3d8b";
const WHITE = "#ffffff";

const STACK =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const FONTS = {
  text: "'Stack Sans Text'," + STACK,
  head: "'Stack Sans Headline'," + STACK,
  notch: "'Stack Sans Notch','Stack Sans Headline'," + STACK,
};
const SYSTEM = { text: STACK, head: STACK, notch: STACK };

/* ---------- Le message ---------- */

/** Une ligne de l'événement : du texte, ou du HTML déjà sûr (un lien d'événement en ligne). */
export type MailLine = string | { html: string };

/** Les blocs du corps. Les champs `html` sont du HTML déjà échappé ; les autres sont du texte, échappé ici. */
export type MailBlock =
  | { t: "title"; text: string }
  | { t: "p"; html: string; align?: "center" | "right" }
  | { t: "btn"; label: string; href: string; kind?: "secondary" }
  | {
      t: "sum";
      key?: string;
      event?: { name: string; lines: MailLine[] } | null;
      /** Libellé (HTML), montant, et une précision en petit sous le libellé (le taux de TVA d'un produit). */
      rows?: Array<[string, string | null, string?]>;
      total?: [string, string];
      totalNote?: string;
    }
  | { t: "facts"; key?: string; rows: Array<[string, string, string?]> }
  | { t: "notice"; lead?: string; html?: string }
  | { t: "code"; value: string }
  | { t: "small"; html: string }
  | { t: "h2"; text: string }
  | { t: "list"; items: string[]; ordered?: boolean }
  | { t: "quote"; html: string }
  | { t: "img"; src: string; alt?: string; border?: boolean }
  | {
      t: "card";
      cover?: string | null;
      coverH?: number;
      name: string;
      when: string;
      where: string;
      cta: string;
      href: string;
    }
  | {
      t: "orders";
      items: Array<{ name: string; when: string; cta: string; href: string }>;
    }
  | { t: "rule" }
  /** Le HTML d'un organisateur (bloc libre de son éditeur), déjà nettoyé : posé tel quel dans le corps. */
  | { t: "raw"; html: string };

/** La police des titres de l'organisateur : chargée (Apple Mail), sinon la police proche (Gmail, Outlook). */
export interface TitleFont {
  face: string;
  near: string;
  weight: number;
  ls: string;
  /** Échelle des tailles (une police étroite grandit, comme sur la page de vente). */
  scale: number;
  upper: boolean;
  /** La règle `@font-face` d'une police prête ou importée (RG-BRD-05), pour les messageries qui la chargent. */
  css?: string;
}

/** Ce que la page d'un événement montre en haut, repris dans ses e-mails (RG-BRD-05). */
export interface MailLook {
  /** La photo, assombrie pour l'en-tête : seulement quand la page l'a en bannière ou en plein écran. */
  image: { dark: string } | null;
  /** L'affiche, en vignette à côté de l'événement dans l'en-tête : quand la page l'a en haut. */
  poster: string | null;
}

/** La marque : celle d'Evoly, ou celle de l'organisateur (RG-BRD-02). Sans couleur, l'e-mail garde celles d'Evoly. */
export type MailBrand =
  | { kind: "evoly"; look?: MailLook }
  | {
      kind: "org";
      name: string;
      initials: string;
      /** La couleur de l'événement, sinon celle de la marque ; null : thème d'Evoly. */
      color: string | null;
      /** Arrondi des boutons, en pixels ; null : 18 px, jamais la pilule. */
      radius: number | null;
      /** Le logo, avec ses dimensions quand on les connaît (il garde ses proportions, 36 px de haut). */
      logo: { src: string; w?: number; h?: number } | null;
      font?: TitleFont | null;
      look?: MailLook;
    };

export interface Mail {
  lang: string;
  subject: string;
  /** Texte d'aperçu, montré par la messagerie après l'objet. */
  preheader?: string;
  brand: MailBrand;
  /** L'image de l'événement, assombrie par le serveur pour le texte blanc (en-tête). */
  image?: { dark: string } | null;
  /** L'affiche de l'événement, en vignette à gauche de son nom et de sa date, dans l'en-tête (RG-BRD-05). */
  poster?: string | null;
  /** L'événement dont parle l'e-mail : il va dans l'en-tête, sous le titre (sinon celui du récapitulatif). */
  event?: { name: string; lines: MailLine[] } | null;
  blocks: MailBlock[];
  /** Les lignes du pied, en HTML déjà sûr. */
  footer: string[];
}

export interface RenderOptions {
  /** Le logo blanc d'Evoly et son symbole blanc à 10 %, coupé comme dans l'en-tête (PNG). */
  logos: { white: string; symbol: string };
  /** Les polices du système seulement (ce que montrent Gmail et Outlook). */
  system?: boolean;
  /** Les @font-face de Stack Sans (adresses https), pour Apple Mail. */
  fontFaces?: string;
}

/* ---------- Échappement et couleurs ---------- */

export const esc = (s: string | number) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );

/* Luminance et contraste (WCAG 2), pour l'encre des couleurs de marque et leur passage de nuit. */
function lum(hex: string): number {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map(
    (i) => parseInt(h.slice(i, i + 2), 16) / 255,
  ) as [number, number, number];
  const f = (c: number) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
export function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}
/** Encre d'une couleur de marque : l'encre de la charte ou le blanc, celle qui contraste le plus (RG-BRD-01). */
export const inkOn = (bg: string) =>
  contrast(bg, "#121216") >= contrast(bg, "#ffffff") ? "#121216" : "#ffffff";

const rgbOf = (h: string) =>
  [0, 2, 4].map((i) => parseInt(h.replace("#", "").slice(i, i + 2), 16));
const hexOf = (a: number[]) =>
  "#" +
  a
    .map((v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
/* OKLCH : on change la clarté d'une couleur sans toucher à sa teinte ni (dans la gamme sRGB) à sa chroma. Un
 * mélange au noir en sRGB, lui, grise la couleur : un jaune devient kaki, un rose devient lie-de-vin. */
const lin = (v: number) => {
  v /= 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const gam = (v: number) =>
  255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
function okOf(h: string): [number, number, number] {
  const [r, g, b] = rgbOf(h).map(lin) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), Math.atan2(B, A)];
}
function okRgb(L: number, C: number, h: number): [number, number, number] {
  const A = C * Math.cos(h);
  const B = C * Math.sin(h);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}
/** La couleur de clarté L, de la même teinte, avec la chroma demandée ou la plus forte que permet le sRGB. */
function okHex(L: number, C: number, h: number): string {
  for (let c = C; c > 0; c -= 0.004) {
    const x = okRgb(L, c, h);
    if (x.every((v) => v >= -0.0005 && v <= 1.0005)) return hexOf(x.map(gam));
  }
  return hexOf(okRgb(L, 0, h).map(gam));
}
/** La même teinte à une autre clarté (chroma plafonnée par cmax). */
const okShift = (col: string, L: number, cmax?: number) => {
  const [, C, h] = okOf(col);
  return okHex(L, Math.min(C, cmax == null ? C : cmax), h);
};
/** La couleur la plus proche de col, de la même teinte, qui atteint le contraste voulu avec ref : plus sombre si ref
 *  est clair, plus claire si ref est sombre. */
function toward(col: string, ref: string, target: number): string {
  if (contrast(col, ref) >= target) return col;
  const [L, C, h] = okOf(col);
  const dir = contrast(ref, "#ffffff") < contrast(ref, "#121216") ? -1 : 1;
  for (let l = L + dir * 0.01; l > 0 && l < 1; l += dir * 0.01) {
    const x = okHex(l, C, h);
    if (contrast(x, ref) >= target) return x;
  }
  return dir < 0 ? "#121216" : "#ffffff";
}
/** Une couleur de l'organisateur sous du texte : telle quelle si son encre (RG-BRD-01) garde 4,5:1 ; sinon, de la même
 *  teinte, assez sombre pour le blanc à 4,5:1. Le plancher vaut pour toutes les couleurs, pas seulement les exemples. */
function surface(col: string): { bg: string; fg: string } {
  const k = inkOn(col);
  if (contrast(col, k) >= 4.5) return { bg: col, fg: k };
  return { bg: toward(col, "#ffffff", 4.5), fg: "#ffffff" };
}
/** La taille de texte de la charte la plus proche (12, 13, 14, 15, 16, 18, 24, 28, 40, 52 et 56 px). */
const typeStep = (px: number) =>
  [12, 13, 14, 15, 16, 18, 24, 28, 40, 52, 56].reduce((a, b) =>
    Math.abs(b - px) < Math.abs(a - px) ? b : a,
  );
const rgba = (h: string, a: number) =>
  "rgba(" + rgbOf(h).join(",") + "," + a + ")";
/** Mélange de deux couleurs : t est la part de la seconde. */
const mix = (a: string, b: string, t: number) => {
  const x = rgbOf(a);
  const y = rgbOf(b);
  return hexOf(x.map((v, i) => v + (y[i]! - v) * t));
};

/* ---------- La marque ---------- */

type OrgBrand = Extract<MailBrand, { kind: "org" }>;
const orgOf = (b: MailBrand): OrgBrand | null => (b.kind === "org" ? b : null);
/** L'organisateur a choisi une couleur. Sans couleur, même avec son logo, l'e-mail garde celles d'Evoly. */
const colorOf = (b: MailBrand): string | null => orgOf(b)?.color ?? null;
const titleFont = (b: MailBrand): TitleFont | null => orgOf(b)?.font ?? null;
/** Une couleur trop pâle pour un bouton sur le blanc : celle de l'organisateur, sinon rien. */
const paleOf = (b: MailBrand) => {
  const col = colorOf(b);
  return col && contrast(col, "#ffffff") < 1.5 ? col : null;
};
/** Un jaune ou un or (teinte OKLCH de 70 à 115 degrés) : mélangé au noir, il tournerait au kaki ; il prend donc les
 *  teintes profondes du billet. */
function yellowish(b: MailBrand): boolean {
  const col = colorOf(b);
  if (!col) return false;
  const [, ch, h] = okOf(col);
  const deg = ((h * 180) / Math.PI + 360) % 360;
  return ch >= 0.05 && deg >= 70 && deg <= 115;
}
/* La lueur de la couverture, comme celle de la page de vente validée (#3b6dff sur #1a2a66 et #0b1230) : la couleur
 * de l'organisateur, assez sombre pour le texte blanc à 4,5:1 partout, sur la même teinte à 29 % et 19 % de clarté
 * (OKLCH). Une couleur presque noire garde une lueur grise (clarté de 45 % au moins). Sans couleur de
 * l'organisateur : le rose d'Evoly sur l'encre et le gris de nuit de la charte. */
/* Un jaune ou un or garde des teintes profondes et le texte blanc, comme le billet et la page de vente (choix du
 * porteur du 22 décembre 2026) : pour le jaune de la barre de création, celles du billet de l'accueil (#5A4A12 vers
 * #1F1A06), sinon la formule du billet ; la lueur s'arrête où le texte blanc garde 4,5:1 (#8E7405 pour ce jaune). */
const DEEP_YELLOW: Readonly<
  Record<string, { glow: string; d1: string; d2: string }>
> = {
  "#ffd43b": { glow: "#8e7405", d1: "#5a4a12", d2: "#1f1a06" },
};
function deepYellow(col: string): { glow: string; d1: string; d2: string } {
  const preset = DEEP_YELLOW[col.toLowerCase()];
  if (preset) return preset;
  const [L, C] = okOf(col);
  return {
    glow: toward(col, WHITE, 4.5),
    d1: okShift(col, 0.22 + 0.21 * L, Math.min(0.48 * C, 0.13)),
    d2: okShift(col, 0.13 + 0.09 * L, Math.min(0.24 * C, 0.06)),
  };
}
function glow(b: MailBrand): { glow: string; d1: string; d2: string } {
  const col = colorOf(b);
  if (!col)
    return { glow: toward(PINK, WHITE, 4.5), d1: NIGHT.outer, d2: DAY.ink };
  if (yellowish(b)) return deepYellow(col);
  const [L] = okOf(col);
  const base = L < 0.45 ? okShift(col, 0.45) : col;
  return {
    glow: toward(base, WHITE, 4.5),
    d1: okShift(col, 0.29, 0.1),
    d2: okShift(col, 0.19, 0.06),
  };
}

interface Ctx {
  o: RenderOptions;
  f: { text: string; head: string; notch: string };
  head: TitleFont | null;
  b: MailBrand;
  radius: number;
  btnBg: string;
  btnInk: string;
  btnNight: boolean;
  pale: string | null;
  poster: string | null;
}

function ctx(msg: Mail, o: RenderOptions): Ctx {
  const b = msg.brand;
  const tf = titleFont(b);
  const f = { ...(o.system ? SYSTEM : FONTS) };
  if (tf) f.head = o.system ? tf.near : tf.face + "," + tf.near;
  /* Une couleur trop pâle pour un bouton sur le blanc (moins de 1,5:1, comme les palettes Jaune et Ciel) : le bouton
   * reste à l'encre avec son texte dans la couleur, comme sur la page de vente de l'application ; la nuit, l'inverse. */
  const pale = paleOf(b);
  const col = colorOf(b);
  const brandBtn = !!col && !pale;
  const sf = brandBtn ? surface(col!) : null;
  const btnBg = sf ? sf.bg : DAY.ink;
  const btnInk = sf ? sf.fg : pale || "#ffffff";
  /* Une couleur de marque trop sombre disparaîtrait la nuit : le bouton prend alors celui de la charte. */
  const btnNight = !brandBtn || contrast(btnBg, NIGHT.card) < 2;
  const org = orgOf(b);
  return {
    o,
    f,
    head: tf,
    b,
    radius: brandBtn && org && org.radius != null ? org.radius : 18,
    btnBg,
    btnInk,
    btnNight,
    pale,
    poster: msg.poster ?? null,
  };
}

/** Taille d'un titre : celle du modèle, à l'échelle de la police de l'organisateur (une police étroite grandit). */
const hs = (c: Ctx, px: number) => Math.round(px * (c.head ? c.head.scale : 1));
/** Graisse, interlettrage et casse d'un titre : ceux de la police de l'organisateur, sinon ceux du modèle. */
const hst = (c: Ctx, weight: number, ls?: string) =>
  c.head
    ? "font-weight:" +
      c.head.weight +
      ";letter-spacing:" +
      c.head.ls +
      (c.head.upper ? ";text-transform:uppercase" : "")
    : "font-weight:" + weight + (ls ? ";letter-spacing:" + ls : "");
/** Outlook sur Windows (moteur de Word) : la police proche pour les titres, après la règle qui impose Segoe UI. */
const msoHead = (b: MailBrand) => {
  const t = titleFont(b);
  return t ? ".efh{font-family:" + t.near + "!important}" : "";
};

/* ---------- Feuilles de style : téléphone et nuit ---------- */

type Rules = Array<[string, string]>;
function rules(list: Rules): string {
  return list
    .map(
      ([sel, decl]) =>
        sel +
        "{" +
        decl
          .split(";")
          .map((d) => d + " !important")
          .join(";") +
        "}",
    )
    .join("");
}

/* Le téléphone : l'e-mail occupe tout l'écran, sans fond autour ni arrondi, avec 20 px de marge. */
const PHONE: Rules = [
  [".ew", "padding:0"],
  [".eb", "background:" + DAY.card],
  [".ec", "border-radius:0"],
  [".ex", "padding-left:20px;padding-right:20px"],
  [".ez", "padding-bottom:24px"],
];
/* La nuit : les jetons du thème de nuit. */
const DARK: Rules = [
  [".eb", "background:" + NIGHT.outer],
  [".ec", "background:" + NIGHT.card],
  [".ei", "color:" + NIGHT.ink],
  [".es", "color:" + NIGHT.soft],
  [".el", "border-color:" + NIGHT.line],
  [".eL", "border-color:" + NIGHT.strong],
  [".ef", "background:" + NIGHT.surface],
  [".ek", "background:" + NIGHT.ink],
  [".eka", "color:" + NIGHT.card],
];
const DARK_PHONE: Rules = [[".eb", "background:" + NIGHT.card]];
/* La nuit, la carte a l'encre de l'en-tête d'Evoly : un filet clair, en ombre intérieure, marque le bas de l'en-tête. */
const DARK_HEAD: Rules = [
  [".cc", "box-shadow:inset 0 -1px 0 rgba(255,255,255,0.08)"],
];
/** La nuit, le bouton d'une couleur pâle prend la couleur, son texte l'encre : la couleur reste dans l'e-mail. */
const nightBtn = (b: MailBrand): Rules => {
  const p = paleOf(b);
  return p
    ? [
        [".eky", "background:" + p],
        [".ekya", "color:" + DAY.ink],
      ]
    : [];
};

const BASE =
  ":root{color-scheme:light dark;supported-color-schemes:light dark}" +
  "body{margin:0;padding:0;width:100%;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}" +
  "table{border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt}" +
  "img{border:0;text-decoration:none;-ms-interpolation-mode:bicubic}" +
  "a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important}";

/* Gmail pour iOS, en sombre, inverse les couleurs du texte et des fonds, pas les fonds en dégradé ni les images : le
 * texte blanc de la couverture deviendrait foncé sur un fond resté sombre. Deux enveloppes en mode de fusion « screen »
 * et « difference », réservées à Gmail (« u + .body »), le gardent blanc (parade de Rémi Parmentier) ; ailleurs, et dans
 * Gmail de jour, elles ne changent rien. */
const GMAIL =
  "u + .body .gs{background:#000;mix-blend-mode:screen}u + .body .gd{background:#000;mix-blend-mode:difference}";

/** Feuille de style de l'e-mail envoyé : les styles en ligne sont ceux du téléphone ; le corps passe au téléphone sous
 *  600 px, l'en-tête à l'ordinateur dès 601 px ; la nuit sous @media. */
function sentCss(b: MailBrand, h: HeadText, c: Ctx): string {
  return (
    BASE +
    GMAIL +
    "@media (max-width:600px){" +
    rules(PHONE) +
    "}" +
    headSmall(h, c) +
    "@media (min-width:601px){" +
    rules(headDesk(h, c)) +
    "}" +
    "@media (prefers-color-scheme:dark){" +
    rules(DARK.concat(nightBtn(b), DARK_HEAD)) +
    "}@media (prefers-color-scheme:dark) and (max-width:600px){" +
    rules(DARK_PHONE) +
    "}"
  );
}

/* ---------- Les blocs ---------- */

/* Espaces avant et après chaque bloc (comme des marges qui fusionnent) : ceux de la maquette validée. */
const SPACE: Record<MailBlock["t"], [number, number]> = {
  title: [0, 16],
  p: [0, 16],
  btn: [24, 32],
  sum: [0, 24],
  facts: [0, 24],
  notice: [8, 24],
  code: [8, 24],
  small: [0, 16],
  h2: [16, 8],
  list: [0, 16],
  quote: [8, 24],
  img: [8, 24],
  card: [8, 24],
  orders: [0, 24],
  rule: [8, 24],
  raw: [8, 24],
};

const ink = (extra?: string) =>
  ' class="ei" style="color:' + DAY.ink + ";" + (extra || "") + '"';
/**
 * « e-mail » (« E-Mail » en allemand) ne se coupe pas au trait d'union : dans le texte seulement, hors des balises et des
 * mots composés, dans tous les blocs de texte du corps et dans le pied.
 */
const nb = (html: string) =>
  html
    .split(/(<[^>]*>)/)
    .map((part, i) =>
      i % 2
        ? part
        : part.replace(
            /(^|[^\w-])([eE]-[mM]ails?)(?![\w-])/g,
            '$1<span style="white-space:nowrap">$2</span>',
          ),
    )
    .join("");

function para(html: string, c: Ctx, extra?: string): string {
  return (
    '<p class="ei" style="margin:0;font-family:' +
    c.f.text +
    ";font-size:16px;line-height:1.5;color:" +
    DAY.ink +
    ";" +
    (extra || "") +
    '">' +
    html +
    "</p>"
  );
}

function button(
  blk: { label: string; href: string; kind?: "secondary" },
  c: Ctx,
): string {
  const secondary = blk.kind === "secondary";
  const bg = secondary ? DAY.surface : c.btnBg;
  const fg = secondary ? DAY.ink : c.btnInk;
  const tdClass = secondary ? "ef" : c.pale ? "eky" : c.btnNight ? "ek" : "";
  const aClass = secondary ? "ei" : c.pale ? "ekya" : c.btnNight ? "eka" : "";
  /* 50 px de haut, comme la charte : 15 + 20 + 15. */
  const pad = "15px 28px";
  return (
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate"><tr><td' +
    (tdClass ? ' class="' + tdClass + '"' : "") +
    ' bgcolor="' +
    bg +
    '" style="border-radius:' +
    c.radius +
    "px;background:" +
    bg +
    ";mso-padding-alt:" +
    pad +
    '"><a href="' +
    esc(blk.href || "#") +
    '"' +
    (aClass ? ' class="' + aClass + '"' : "") +
    ' style="display:inline-block;padding:' +
    pad +
    ";font-family:" +
    c.f.text +
    ";font-size:16px;line-height:20px;font-weight:500;color:" +
    fg +
    ";text-decoration:none;border-radius:" +
    c.radius +
    'px">' +
    esc(blk.label) +
    "</a></td></tr></table>"
  );
}

const TD = (extra?: string) =>
  'style="padding:12px 0;border-top:1px solid ' +
  DAY.line +
  ";vertical-align:top;" +
  (extra || "") +
  '"';

/** Le récapitulatif : tableau à filets, montants à droite, total en gras (maquette validée). */
function summary(blk: Extract<MailBlock, { t: "sum" }>, c: Ctx): string {
  let h =
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-family:' +
    c.f.text +
    ";font-size:15px;line-height:1.5;color:" +
    DAY.ink +
    '">';
  if (blk.key)
    h +=
      '<tr><td colspan="2" class="es" style="padding:0 0 12px;font-size:13px;font-weight:500;color:' +
      DAY.soft +
      '">' +
      esc(blk.key) +
      "</td></tr>";
  if (blk.event)
    h +=
      '<tr><td colspan="2" class="es el" ' +
      TD("color:" + DAY.soft) +
      "><b" +
      ink("font-weight:500") +
      ">" +
      esc(blk.event.name) +
      "</b>" +
      blk.event.lines
        .map((l) => "<br>" + (typeof l === "string" ? esc(l) : l.html))
        .join("") +
      "</td></tr>";
  /* Une ligne peut porter une précision en petit sous son libellé : le taux de TVA d'un produit (reçu de la boutique). */
  for (const [label, value, note] of blk.rows || [])
    h +=
      '<tr><td class="ei el" ' +
      TD() +
      ">" +
      label +
      (note
        ? '<span class="es" style="display:block;font-size:13px;line-height:1.5;color:' +
          DAY.soft +
          '">' +
          esc(note) +
          "</span>"
        : "") +
      '</td><td class="ei el" align="right" ' +
      TD(
        "padding-left:16px;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums",
      ) +
      ">" +
      (value == null ? "" : esc(value)) +
      "</td></tr>";
  if (blk.total) {
    const st =
      'style="padding:12px 0;border-top:1px solid ' +
      DAY.strong +
      ";vertical-align:top;font-weight:600;";
    h +=
      '<tr><td class="ei eL" ' +
      st +
      '">' +
      esc(blk.total[0]) +
      '</td><td class="ei eL" align="right" ' +
      st +
      'padding-left:16px;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums">' +
      esc(blk.total[1]) +
      "</td></tr>";
    /* La TVA comprise, sous le total, comme sur un reçu. */
    if (blk.totalNote)
      h +=
        '<tr><td colspan="2" class="es" align="right" style="padding:0;text-align:right;font-size:13px;line-height:1.5;color:' +
        DAY.soft +
        '">' +
        esc(blk.totalNote) +
        "</td></tr>";
  }
  return h + "</table>";
}

/** Une fiche : chaque information sous son libellé, séparées par des filets (lisible au téléphone). */
function facts(blk: Extract<MailBlock, { t: "facts" }>, c: Ctx): string {
  let h =
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-family:' +
    c.f.text +
    '">';
  if (blk.key)
    h +=
      '<tr><td class="es" style="padding:0 0 12px;font-size:13px;line-height:1.5;font-weight:500;color:' +
      DAY.soft +
      '">' +
      esc(blk.key) +
      "</td></tr>";
  for (const [label, value, was] of blk.rows)
    h +=
      '<tr><td class="el" ' +
      TD() +
      '><span class="es" style="display:block;font-size:13px;line-height:1.5;font-weight:500;color:' +
      DAY.soft +
      '">' +
      esc(label) +
      '</span><span class="ei" style="display:block;font-size:15px;line-height:1.5;color:' +
      DAY.ink +
      '">' +
      nb(value) +
      "</span>" +
      (was
        ? '<span class="es" style="display:block;font-size:13px;line-height:1.5;color:' +
          DAY.soft +
          '">' +
          nb(was) +
          "</span>"
        : "") +
      "</td></tr>";
  return h + "</table>";
}

/** Un avis : le composant Avis de la charte (14 × 16 px, 15 px, interligne 1,45, intitulé en 500), sans icône. */
function notice(blk: Extract<MailBlock, { t: "notice" }>, c: Ctx): string {
  return (
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate"><tr><td class="ef ei" bgcolor="' +
    DAY.surface +
    '" style="padding:14px 16px;border-radius:9px;background:' +
    DAY.surface +
    ";font-family:" +
    c.f.text +
    ";font-size:15px;line-height:1.45;color:" +
    DAY.ink +
    '">' +
    (blk.lead
      ? '<b style="font-weight:500">' +
        esc(blk.lead) +
        "</b>" +
        (blk.html ? " " : "")
      : "") +
    nb(blk.html || "") +
    "</td></tr></table>"
  );
}

/** Un code à saisir, sur fond gris : six chiffres en deux groupes de trois. L'écart entre les groupes est un
 *  interlettrage, pas un caractère : copié ou lu par le remplissage automatique, le code reste d'un seul tenant. */
function code(blk: Extract<MailBlock, { t: "code" }>, c: Ctx): string {
  const v = String(blk.value);
  const shown = /^\d{6}$/.test(v)
    ? v.slice(0, 2) +
      '<span style="letter-spacing:16px">' +
      v[2] +
      "</span>" +
      v.slice(3)
    : esc(v);
  return (
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate"><tr><td class="ef ei" bgcolor="' +
    DAY.surface +
    '" style="padding:16px 20px 16px 24px;border-radius:9px;background:' +
    DAY.surface +
    ";font-family:" +
    c.f.notch +
    ";font-size:40px;line-height:48px;font-weight:600;letter-spacing:4px;white-space:nowrap;color:" +
    DAY.ink +
    ';font-variant-numeric:tabular-nums">' +
    shown +
    "</td></tr></table>"
  );
}

function small(blk: Extract<MailBlock, { t: "small" }>, c: Ctx): string {
  return (
    '<p class="es" style="margin:0;font-family:' +
    c.f.text +
    ";font-size:13px;line-height:1.5;color:" +
    DAY.soft +
    '">' +
    nb(blk.html) +
    "</p>"
  );
}

/* Contenus écrits par l'organisateur (éditeur visuel) : intertitre, liste, citation, image, carte d'événement. */
function h2(blk: Extract<MailBlock, { t: "h2" }>, c: Ctx): string {
  return (
    '<h2 class="ei" style="margin:0;font-family:' +
    c.f.head +
    ";font-size:18px;line-height:1.3;font-weight:500;letter-spacing:-0.005em;color:" +
    DAY.ink +
    '">' +
    esc(blk.text) +
    "</h2>"
  );
}
function list(blk: Extract<MailBlock, { t: "list" }>, c: Ctx): string {
  const tag = blk.ordered ? "ol" : "ul";
  return (
    "<" +
    tag +
    ' style="margin:0;padding:0 0 0 24px;font-family:' +
    c.f.text +
    ";font-size:16px;line-height:1.5;color:" +
    DAY.ink +
    '">' +
    blk.items
      .map(
        (i, n) =>
          '<li class="ei" style="margin:' +
          (n < blk.items.length - 1 ? "0 0 4px" : "0") +
          ";color:" +
          DAY.ink +
          '">' +
          nb(i) +
          "</li>",
      )
      .join("") +
    "</" +
    tag +
    ">"
  );
}
function quote(blk: Extract<MailBlock, { t: "quote" }>, c: Ctx): string {
  const bar = colorOf(c.b) || DAY.strong;
  return (
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="ei" style="padding:4px 0 4px 16px;border-left:3px solid ' +
    bar +
    ";font-family:" +
    c.f.text +
    ";font-size:16px;line-height:1.5;color:" +
    DAY.ink +
    '">' +
    nb(blk.html) +
    "</td></tr></table>"
  );
}
/** Une image ; claire, elle prend le filet de la charte pour ne pas se fondre dans la carte blanche. */
function image(blk: Extract<MailBlock, { t: "img" }>): string {
  return (
    "<img" +
    (blk.border ? ' class="el"' : "") +
    ' src="' +
    esc(blk.src) +
    '" width="520" alt="' +
    esc(blk.alt || "") +
    '" style="display:block;width:100%;max-width:520px;height:auto;' +
    (blk.border
      ? "box-sizing:border-box;border:1px solid " + DAY.line
      : "border:0") +
    ';border-radius:12px">'
  );
}
function eventCard(blk: Extract<MailBlock, { t: "card" }>, c: Ctx): string {
  return (
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="ef" bgcolor="' +
    DAY.surface +
    '" style="border-collapse:separate;border-radius:12px;background:' +
    DAY.surface +
    '">' +
    (blk.cover
      ? '<tr><td><img src="' +
        esc(blk.cover) +
        '" width="520"' +
        (blk.coverH ? ' height="' + blk.coverH + '"' : "") +
        ' alt="' +
        esc(blk.name) +
        '" style="display:block;width:100%;max-width:520px;height:auto;border:0;border-radius:12px 12px 0 0"></td></tr>'
      : "") +
    '<tr><td style="padding:24px">' +
    '<p class="ei" style="margin:0 0 4px;font-family:' +
    c.f.head +
    ";font-size:18px;line-height:1.3;font-weight:500;letter-spacing:-0.005em;color:" +
    DAY.ink +
    '">' +
    esc(blk.name) +
    "</p>" +
    '<p class="es" style="margin:0 0 24px;font-family:' +
    c.f.text +
    ";font-size:15px;line-height:1.5;color:" +
    DAY.soft +
    '">' +
    esc(blk.when) +
    "<br>" +
    esc(blk.where) +
    "</p>" +
    button({ label: blk.cta, href: blk.href }, c) +
    "</td></tr></table>"
  );
}

/** Une liste de commandes (Retrouver mes billets) : l'événement, sa date, et son lien. */
function orders(blk: Extract<MailBlock, { t: "orders" }>, c: Ctx): string {
  let h =
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-family:' +
    c.f.text +
    ";font-size:15px;line-height:1.5;color:" +
    DAY.ink +
    '">';
  for (const it of blk.items)
    h +=
      '<tr><td class="el" ' +
      TD() +
      "><b" +
      ink("font-weight:500") +
      ">" +
      esc(it.name) +
      '</b><br><span class="es" style="color:' +
      DAY.soft +
      '">' +
      esc(it.when) +
      '</span><br><a href="' +
      esc(it.href || "#") +
      '"' +
      ink("font-weight:500;text-decoration:underline") +
      ">" +
      esc(it.cta) +
      "</a></td></tr>";
  return h + "</table>";
}

function rule(): string {
  return (
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="el" style="border-top:1px solid ' +
    DAY.line +
    ';font-size:0;line-height:0">&nbsp;</td></tr></table>'
  );
}

function block(blk: MailBlock, c: Ctx): string {
  switch (blk.t) {
    case "title":
      return "";
    case "p":
      return para(
        nb(blk.html),
        c,
        blk.align ? "text-align:" + blk.align : undefined,
      );
    case "btn":
      return button(blk, c);
    case "sum":
      return summary(blk, c);
    case "facts":
      return facts(blk, c);
    case "notice":
      return notice(blk, c);
    case "code":
      return code(blk, c);
    case "small":
      return small(blk, c);
    case "h2":
      return h2(blk, c);
    case "list":
      return list(blk, c);
    case "quote":
      return quote(blk, c);
    case "img":
      return image(blk);
    case "card":
      return eventCard(blk, c);
    case "orders":
      return orders(blk, c);
    case "rule":
      return rule();
    case "raw":
      return blk.html;
  }
}

/* ---------- L'en-tête (validé par le porteur le 22 décembre 2026) ---------- */

/** Initiales de l'organisation, en carré très arrondi (jamais de cercle). */
function mark(b: OrgBrand, size: number, c: Ctx): string {
  /* La taille des initiales de la charte (36 px × 0,36 = 13 px), arrondie à une taille de la charte. */
  const fs = typeStep(size * 0.36);
  const col = b.color || DAY.ink;
  const fg = inkOn(col);
  /* Un filet intérieur (24 % de blanc mêlé à la couleur) : le carré se détache d'une lueur de la même couleur. */
  const ring = mix(col, WHITE, 0.24);
  const inner = size - 2;
  return (
    /* La cellule et le petit tableau ont la largeur du carré : sans elle, un long nom à côté le rétrécirait ; le carré
     * est dans son propre tableau pour ne pas s'étirer quand le nom passe à la ligne. */
    '<td width="' +
    size +
    '" style="width:' +
    size +
    'px;padding:0;vertical-align:middle"><table role="presentation" width="' +
    size +
    '" cellpadding="0" cellspacing="0" border="0" style="width:' +
    size +
    'px;border-collapse:separate"><tr><td width="' +
    inner +
    '" height="' +
    inner +
    '" align="center" bgcolor="' +
    col +
    '" style="width:' +
    inner +
    "px;height:" +
    inner +
    "px;border:1px solid " +
    ring +
    ";border-radius:" +
    (size >= 48 ? 9 : 6) +
    "px;background:" +
    col +
    ";color:" +
    fg +
    ";font-family:" +
    c.f.text +
    ";font-size:" +
    fs +
    "px;line-height:" +
    inner +
    'px;font-weight:600;text-align:center">' +
    esc(b.initials) +
    "</td></tr></table></td>"
  );
}

/** Ce que dit l'en-tête : le titre (texte et HTML sûr), sa taille et son nombre de lignes, l'événement. */
interface HeadText {
  /** Sans le symbole (marque d'un organisateur), le titre prend toute la largeur. */
  full: boolean;
  text: string;
  html: string;
  event: boolean;
  name: string;
  lines: MailLine[];
  size: { desk: number; phone: number; small: number };
  rows: { desk: number; phone: number };
}

/** Les coupures d'un titre : « à », « au », « aux », « la », « le » et « les » ne finissent pas une ligne, un nombre
 *  reste avec son mot (pas celui d'une référence), « mot de passe » et « Evoly Pro » ne se coupent pas. */
const breaks = (t: string) =>
  t
    .replace(/ (à|au|aux) /g, " $1\u00a0")
    .replace(/(^|[ \u00a0])(la|le|les|La|Le|Les) (?=\S)/g, "$1$2\u00a0")
    .replace(/(^|[ \u00a0])(\d+) (?=\p{L})/gu, "$1$2\u00a0")
    .replace(/mot de passe/g, "mot\u00a0de\u00a0passe")
    .replace(/Evoly Pro/g, "Evoly\u00a0Pro");
/** Un dernier mot court (« là ! » compris) reste avec le précédent, dans un titre de trois mots au moins. */
const orphan = (t: string) =>
  t.split(" ").filter(Boolean).length >= 3
    ? t.replace(/ ([^ ]{1,6})$/, "\u00a0$1")
    : t;
/** Une référence (EV-2026-0042, la place B-204) ne se coupe pas. */
const refs = (h: string) =>
  h.replace(
    /\b([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+)\b/g,
    '<span style="white-space:nowrap">$1</span>',
  );

/** Largeur des caractères du titre (Stack Sans Headline, graisse 500), en em, mesurée dans Chromium ; un caractère
 *  absent compte 0,62 em. L'interlettrage du titre (-0,02 em) s'y ajoute. */
const TW_CHARS =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZÀÂÄÁÃÅÆÇÉÈÊËÍÌÎÏÑÓÒÔÖÕŒØÚÙÛÜÝŸabcdefghijklmnopqrstuvwxyzàâäáãåæçéèêëíìîïñóòôöõœøúùûüýÿß   !?¡¿.,;:'’-«»()&/+";
const TW_EM = [
  0.65, 0.504, 0.58, 0.606, 0.582, 0.595, 0.606, 0.523, 0.593, 0.606, 0.66,
  0.61, 0.723, 0.677, 0.581, 0.56, 0.729, 0.671, 0.234, 0.328, 0.628, 0.492,
  0.821, 0.678, 0.75, 0.619, 0.754, 0.643, 0.64, 0.609, 0.663, 0.66, 1.003,
  0.652, 0.615, 0.6, 0.66, 0.66, 0.66, 0.66, 0.66, 0.66, 0.919, 0.723, 0.581,
  0.581, 0.581, 0.581, 0.234, 0.234, 0.241, 0.257, 0.678, 0.75, 0.75, 0.75,
  0.75, 0.75, 1.076, 0.761, 0.663, 0.663, 0.663, 0.663, 0.615, 0.615, 0.567,
  0.626, 0.6, 0.626, 0.597, 0.364, 0.627, 0.588, 0.236, 0.259, 0.541, 0.224,
  0.889, 0.586, 0.625, 0.626, 0.626, 0.376, 0.526, 0.363, 0.587, 0.56, 0.8,
  0.547, 0.56, 0.494, 0.567, 0.567, 0.569, 0.567, 0.569, 0.567, 0.968, 0.6,
  0.597, 0.597, 0.597, 0.597, 0.232, 0.233, 0.236, 0.254, 0.586, 0.625, 0.625,
  0.625, 0.625, 0.625, 1.041, 0.625, 0.588, 0.588, 0.588, 0.588, 0.56, 0.56,
  0.65, 0.203, 0.203, 0.101, 0.236, 0.528, 0.236, 0.537, 0.197, 0.199, 0.211,
  0.21, 0.199, 0.199, 0.399, 0.519, 0.519, 0.228, 0.228, 0.667, 0.285, 0.553,
];
const TW = new Map([...TW_CHARS].map((ch, i) => [ch, TW_EM[i]!] as const));
const widthEm = (w: string) =>
  [...w].reduce((a, ch) => a + (TW.get(ch) ?? 0.62) - 0.02, 0);
/* Les crans du titre et la colonne qu'il a : 600 px moins 40 + 216 sur ordinateur ; au téléphone, 361 px (le plus
 * étroit sans la règle des petits écrans) moins 20 + 132 ; aux petits écrans (320 px), 168. Les quatre premiers crans
 * sont ceux de l'essai validé ; les suivants servent aux titres longs (une langue, un nom d'événement). */
const LADDER = {
  desk: [68, 60, 52, 44, 40, 36, 32],
  phone: [42, 38, 34, 30, 28, 26, 24],
  small: [34, 30, 26, 24, 22, 20],
};
/* Le téléphone se vérifie aussi à 390 px de large (238 px de colonne), la largeur la plus courante. */
const COLS = { desk: 344, phone: 209, phone390: 238, small: 168 };
/* Sans le symbole (marque d'un organisateur), le titre prend toute la largeur : 520, 321 et 280 px. */
const COLS_FULL = { desk: 520, phone: 321, phone390: 350, small: 280 };
/** Les lignes du titre à une taille donnée, mot par mot (coupures aux espaces seulement). */
function lineWords(t: string, s: number, col: number): string[][] {
  const sp = (TW.get(" ") ?? 0.2) - 0.02;
  const out: string[][] = [];
  let cur: string[] = [];
  let w0 = 0;
  for (const w of t.split(" ").filter(Boolean)) {
    const ww = widthEm(w) * s;
    if (cur.length && w0 + sp * s + ww > col) {
      out.push(cur);
      cur = [w];
      w0 = ww;
    } else {
      w0 = cur.length ? w0 + sp * s + ww : ww;
      cur.push(w);
    }
  }
  if (cur.length) out.push(cur);
  return out;
}
const linesAt = (t: string, s: number, col: number) =>
  lineWords(t, s, col).length;
/** Un petit mot (quatre lettres au plus) seul sur une ligne qui n'est pas la dernière : « Les ventes / sont /
 *  ouvertes ». */
const lonely = (ls: string[][]) =>
  ls
    .slice(0, -1)
    .some((l) => l.length === 1 && /^[\p{L}'’]{1,4}$/u.test(l[0]!));
/** La taille du titre : le plus grand cran où chaque mot tient dans la colonne (6 % de marge), où le titre tient en
 *  trois lignes et où aucun petit mot ne reste seul (aux largeurs données) ; sinon le plus grand cran en trois lignes ;
 *  sinon le plus petit cran où chaque mot tient (le moins de lignes) ; sinon le plus petit. */
function fitTitle(t: string, ladder: number[], cols: number[]): number {
  const col = cols[0]!;
  const words = t.split(" ").filter(Boolean);
  let three: number | null = null;
  let fallback: number | null = null;
  for (const s of ladder) {
    if (!words.every((w) => widthEm(w) * s * 1.06 <= col)) continue;
    if (linesAt(t, s, col) <= 3) {
      if (!cols.some((x) => lonely(lineWords(t, s, x)))) return s;
      if (three == null) three = s;
    } else fallback = s;
  }
  return three ?? fallback ?? ladder[ladder.length - 1]!;
}
/** À côté du symbole d'Evoly, au plus petit cran du téléphone et des petits écrans, chaque mot tient, le titre tient en
 *  trois lignes et aucun petit mot n'y reste seul ; sinon le titre prend toute la largeur (mots composés allemands,
 *  titres très longs). */
const besideSymbol = (t: string) =>
  (
    [
      [LADDER.phone, COLS.phone],
      [LADDER.small, COLS.small],
    ] as const
  ).every(([ladder, col]) => {
    const s = ladder[ladder.length - 1]!;
    return (
      t
        .split(" ")
        .filter(Boolean)
        .every((w) => widthEm(w) * s * 1.06 <= col) &&
      linesAt(t, s, col) <= 3 &&
      !lonely(lineWords(t, s, col))
    );
  });
/** L'interligne du titre : serré dans les grands crans, un peu plus ouvert dans les petits, pour que les jambages d'une
 *  ligne ne touchent pas les accents de la suivante. */
const titleLead = (px: number) => (px > 30 ? 1 : 1.05);

function headOf(msg: Mail): HeadText {
  const t = msg.blocks.find(
    (b): b is Extract<MailBlock, { t: "title" }> => b.t === "title",
  );
  const s = msg.blocks.find(
    (b): b is Extract<MailBlock, { t: "sum" }> => b.t === "sum" && !!b.event,
  );
  const ev = msg.event || (s && s.event) || null;
  const loose = breaks(t ? t.text : msg.subject);
  /* Le titre prend toute la largeur pour un organisateur (sa marque, sans le symbole) et quand il ne tient pas à côté
   * du symbole. */
  const full = msg.brand.kind === "org" || !besideSymbol(loose);
  const cols = full ? COLS_FULL : COLS;
  const sizeOf = (x: string) => ({
    desk: fitTitle(x, LADDER.desk, [cols.desk]),
    phone: fitTitle(x, LADDER.phone, [cols.phone, cols.phone390]),
    small: fitTitle(x, LADDER.small, [cols.small]),
  });
  /* Le dernier mot reste avec le précédent seulement si le titre garde sa taille. */
  const tight = orphan(loose);
  const a = sizeOf(tight);
  const b = sizeOf(loose);
  const keep = a.desk === b.desk && a.phone === b.phone && a.small === b.small;
  const text = keep ? tight : loose;
  const size = keep ? a : b;
  return {
    full,
    text,
    html: refs(esc(text)),
    event: !!ev,
    name: ev ? ev.name : "",
    lines: ev ? ev.lines : [],
    size,
    /* Le téléphone est compté à 370 px de large, comme le cadre de l'aperçu de la maquette. */
    rows: {
      desk: linesAt(text, size.desk, cols.desk),
      phone: linesAt(text, size.phone, full ? 330 : 218),
    },
  };
}
/**
 * La mise en page du titre de l'en-tête, pour les tests : pleine largeur ou non, tailles, lignes à chaque largeur
 * (ordinateur, téléphone de 361 et 390 px, petit écran de 320 px), mots plus larges que leur colonne et petits mots
 * seuls sur une ligne.
 */
export function titleLayout(msg: Mail) {
  const h = headOf(msg);
  const cols = h.full ? COLS_FULL : COLS;
  const at: Record<string, [number, number]> = {
    desk: [h.size.desk, cols.desk],
    phone: [h.size.phone, cols.phone],
    phone390: [h.size.phone, cols.phone390],
    small: [h.size.small, cols.small],
  };
  const where = (bad: (s: number, col: number) => boolean) =>
    Object.keys(at).filter((k) => bad(...at[k]!));
  return {
    full: h.full,
    size: h.size,
    lines: Object.fromEntries(
      Object.entries(at).map(([k, [s, col]]) => [
        k,
        lineWords(h.text, s, col).map((l) => l.join(" ")),
      ]),
    ),
    tooWide: where((s, col) =>
      h.text.split(" ").some((w) => widthEm(w) * s > col),
    ),
    lonely: where((s, col) => lonely(lineWords(h.text, s, col))),
  };
}
/** La hauteur de l'en-tête, calculée comme le rendu : 48 px, le titre, puis la rangée de l'événement et du logo. */
function headHeight(h: HeadText, c: Ctx, desk: boolean): number {
  const info = h.event
    ? 18 * 1.4 + (h.lines.length ? 4 + h.lines.length * 15 * 1.5 : 0)
    : 0;
  const top = desk ? 24 : 16;
  const row2 = Math.max(
    top + info + (desk ? 32 : 24),
    top + (desk ? 21 : 17) + (h.event ? (desk ? 38 : 30) : desk ? 32 : 24),
  );
  const px = hs(c, desk ? h.size.desk : h.size.phone);
  return 48 + (desk ? h.rows.desk : h.rows.phone) * px * titleLead(px) + row2;
}
/** Le symbole blanc d'Evoly, à 10 %, coupé par le coin haut droit : il dépasse de 3/8 de son diamètre, qui vaut la
 *  moitié de la hauteur de l'en-tête ; on en voit 5/8. Pas dans les e-mails d'un organisateur (sa marque), ni quand le
 *  titre prend toute la largeur. */
const symbolOf = (h: HeadText, c: Ctx) =>
  h.full
    ? null
    : {
        phone: Math.round((headHeight(h, c, false) * 5) / 16),
        desk: Math.round((headHeight(h, c, true) * 5) / 16),
      };
/** L'ordinateur, à part (@media (min-width:601px) et bloc de l'ancien Outlook) : les styles en ligne sont ceux du
 *  téléphone, pour que Gmail sans feuille de style reste lisible. */
function headDesk(h: HeadText, c: Ctx): Rules {
  const sym = symbolOf(h, c);
  return ([[".cc", "border-radius:12px 12px 0 0"]] as Rules)
    .concat(
      h.full
        ? [[".wlf", "padding:48px 40px 0"]]
        : [
            [".wl", "padding:48px 0 0 40px"],
            [".wr", "width:200px;padding:0 0 0 16px"],
          ],
    )
    .concat(
      sym
        ? [[".wsym", "width:" + sym.desk + "px;height:" + sym.desk + "px"]]
        : [],
    )
    .concat([
      [".wl2", "padding:24px 0 32px 40px"],
      [
        ".wr2",
        (h.full ? "width:176px;" : "") +
          "padding:24px 40px " +
          (h.event ? 38 : 32) +
          "px 0",
      ],
    ])
    .concat(sym ? [[".wlogo", "width:112px;height:21px"]] : [])
    .concat([
      [
        ".wt",
        "font-size:" +
          hs(c, h.size.desk) +
          "px;line-height:" +
          titleLead(hs(c, h.size.desk)),
      ],
    ]);
}
/** Les plus petits téléphones (320 px de large) : un cran de moins quand le titre ne tiendrait pas. */
const headSmall = (h: HeadText, c: Ctx) =>
  h.size.small === h.size.phone
    ? ""
    : "@media (max-width:360px){" +
      rules([
        [
          ".wt",
          "font-size:" +
            hs(c, h.size.small) +
            "px;line-height:" +
            titleLead(hs(c, h.size.small)),
        ],
      ]) +
      "}";

/** La marque en bas à droite : le logo blanc d'Evoly ; pour un organisateur, son logo, sinon ses initiales. */
function headMark(c: Ctx): string {
  const b = orgOf(c.b);
  const alt =
    ";color:" +
    WHITE +
    ";font-family:" +
    c.f.text +
    ";font-size:13px;line-height:17px;font-weight:600";
  if (!b)
    return (
      '<img class="wlogo" src="' +
      esc(c.o.logos.white) +
      '" width="112" height="21" alt="Evoly" style="display:block;width:90px;height:17px;border:0;margin-left:auto' +
      alt +
      '">'
    );
  if (!b.logo)
    return (
      '<table role="presentation" align="right" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate"><tr>' +
      mark(b, 36, c) +
      "</tr></table>"
    );
  /* Sans dimensions connues (fichier illisible), la hauteur seule : la messagerie garde les proportions. */
  if (!b.logo.w || !b.logo.h)
    return (
      '<img src="' +
      esc(b.logo.src) +
      '" height="36" alt="' +
      esc(b.name) +
      '" style="display:block;height:36px;width:auto;max-width:144px;border:0;margin-left:auto' +
      alt +
      '">'
    );
  /* Le logo garde ses proportions : 36 px de haut, 144 px de large au plus. */
  const r = b.logo.w / b.logo.h;
  const lw = Math.min(144, Math.round(36 * r));
  const lh = Math.min(36, Math.round(lw / r));
  return (
    '<img src="' +
    esc(b.logo.src) +
    '" width="' +
    lw +
    '" height="' +
    lh +
    '" alt="' +
    esc(b.name) +
    '" style="display:block;width:' +
    lw +
    "px;height:" +
    lh +
    "px;border:0;margin-left:auto" +
    alt +
    '">'
  );
}
/** Le symbole blanc d'Evoly, à 10 %, coupé par le coin haut droit (sa taille sur ordinateur dans les attributs). */
function headSymbol(
  c: Ctx,
  sym: { phone: number; desk: number } | null,
): string {
  return sym
    ? '<img class="wsym" src="' +
        esc(c.o.logos.symbol) +
        '" width="' +
        sym.desk +
        '" height="' +
        sym.desk +
        '" alt="" style="display:block;width:' +
        sym.phone +
        "px;height:" +
        sym.phone +
        'px;border:0;margin-left:auto">'
    : "";
}

/** L'en-tête : les lueurs sur l'encre (à la couleur de l'organisateur, ou l'image de l'événement sous un voile), le
 *  titre très grand, l'événement dessous, la marque en bas à droite et, pour Evoly, le symbole coupé en haut à droite.
 *  Ses couleurs ne changent pas la nuit : il est déjà sombre. */
function head(msg: Mail, c: Ctx, h: HeadText): string {
  const b = c.b;
  const col = colorOf(b);
  const g = glow(b);
  const base = g.d2;
  /* Le rose de la charte tel quel pour Evoly (validé) ; la couleur d'un organisateur, assez sombre pour le blanc. */
  const gc = col ? g.glow : PINK;
  const img = msg.image || null;
  const paint = img
    ? /* L'image assombrie par le serveur (le blanc y garde 4,6:1), sous un voile de la couleur sombre. */
      "linear-gradient(" +
      rgba(base, 0.45) +
      "," +
      rgba(base, 0.45) +
      "),url(" +
      esc(img.dark) +
      ") center/cover no-repeat " +
      base
    : "radial-gradient(75% 55% at 20% -18%," +
      rgba(gc, 0.95) +
      " 0%," +
      rgba(gc, 0.45) +
      " 42%," +
      rgba(gc, 0) +
      " 100%),radial-gradient(44% 46% at 86% 106%," +
      rgba(gc, 1) +
      " 0%," +
      rgba(gc, 0.9) +
      " 30%," +
      rgba(gc, 0.5) +
      " 60%," +
      rgba(gc, 0) +
      " 100%)" +
      /* Une dernière couche de la couleur du fond : si Gmail éclaircit le fond de nuit, elle le recouvre. */
      ",linear-gradient(" +
      base +
      "," +
      base +
      ") " +
      base;
  /* Le texte secondaire, en dur : Outlook ignore l'opacité. */
  const soft = col ? mix(WHITE, g.d2, 0.2) : DAY.strong;
  /* Le texte clair passe dans les enveloppes de Gmail. */
  const gm = (x: string) =>
    '<span class="gs" style="display:block"><span class="gd" style="display:block">' +
    x +
    "</span></span>";
  /* Une ligne de l'événement peut porter un lien (événement en ligne) : il prend la couleur du texte secondaire, et une
   * adresse se coupe après « / », jamais à un trait d'union (morceaux courts insécables). */
  const urlText = (u: string) =>
    /^[^\s<>]+\.[^\s<>]+$/.test(u)
      ? u
          .split("/")
          .map((x) =>
            x && x.length <= 18
              ? '<span style="white-space:nowrap">' + x + "</span>"
              : x,
          )
          .join("/&#8203;")
      : u;
  const line = (l: MailLine) =>
    typeof l === "string"
      ? esc(l)
      : l.html
          .replace(/ class="ei"/g, "")
          .replace(/color:#121216/g, "color:" + soft)
          .replace(
            /(<a\b[^>]*>)([^<]*)(<\/a>)/g,
            (_m, a: string, u: string, z: string) => a + urlText(u) + z,
          );
  /* Un mot trop long pour la colonne se coupe plutôt que d'élargir l'e-mail. */
  const wrap = "word-break:break-word;overflow-wrap:anywhere";
  const title =
    '<h1 class="wt' +
    (c.head ? " efh" : "") +
    '" style="margin:0;font-family:' +
    c.f.head +
    ";font-size:" +
    hs(c, h.size.phone) +
    "px;line-height:" +
    titleLead(hs(c, h.size.phone)) +
    ";" +
    hst(c, 500, "-0.02em") +
    ";color:" +
    WHITE +
    ";" +
    wrap +
    '">' +
    gm(h.html) +
    "</h1>";
  /* L'événement : son nom en 18 px, graisse 500, puis la date et le lieu. */
  const info = h.event
    ? '<p style="margin:0;font-family:' +
      c.f.text +
      ";font-size:18px;line-height:1.4;font-weight:500;color:" +
      WHITE +
      ";" +
      wrap +
      '">' +
      gm(esc(h.name)) +
      "</p>" +
      (h.lines.length
        ? '<p style="margin:4px 0 0;font-family:' +
          c.f.text +
          ";font-size:15px;line-height:1.5;color:" +
          soft +
          ";" +
          wrap +
          '">' +
          gm(h.lines.map(line).join("<br>")) +
          "</p>"
        : "")
    : "";
  /* L'affiche en vignette (RG-BRD-05, « l'affiche en vignette » de la maquette de l'application) : 64 × 80 pixels, à
   * gauche du nom et de la date ; l'image porte ses coins arrondis et son fond transparent. */
  const event =
    info && c.poster
      ? '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="64" style="width:64px;padding:0 12px 0 0;vertical-align:middle"><img src="' +
        esc(c.poster) +
        '" width="64" height="80" alt="" style="display:block;width:64px;height:80px;border:0"></td><td style="vertical-align:middle">' +
        info +
        "</td></tr></table>"
      : info;
  const sym = symbolOf(h, c);
  return (
    '<tr><td class="cc" bgcolor="' +
    base +
    '" style="padding:0;border-radius:0;background-color:' +
    base +
    ";background:" +
    paint +
    '"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' +
    (h.full
      ? /* Sans le symbole, le titre prend toute la largeur. */
        '<td class="wlf" colspan="2" style="padding:48px 20px 0;vertical-align:bottom">' +
        title +
        "</td>"
      : '<td class="wl" style="padding:48px 0 0 20px;vertical-align:bottom">' +
        title +
        "</td>" +
        /* Les attributs donnent la taille de l'ordinateur à l'ancien Outlook ; le style, celle du téléphone. */
        '<td class="wr" width="200" align="right" style="width:124px;padding:0 0 0 8px;vertical-align:top">' +
        headSymbol(c, sym) +
        "</td>") +
    "</tr><tr>" +
    '<td class="wl2" style="padding:16px 0 24px 20px;vertical-align:bottom">' +
    event +
    "</td>" +
    /* Avec l'événement, la marque remonte de 6 px : son bas sur la ligne de base de la dernière ligne. */
    '<td class="wr2"' +
    /* En pleine largeur, la colonne de la marque garde la largeur de celle du logo d'Evoly (132 px au téléphone, 216 sur
     * ordinateur) : la date et le lieu passent à la ligne avant la lueur. */
    (h.full ? ' width="176"' : "") +
    ' align="right" style="' +
    (h.full ? "width:112px;" : "") +
    "padding:16px 20px " +
    (h.event ? 30 : 24) +
    'px 0;vertical-align:bottom">' +
    headMark(c) +
    "</td></tr></table></td></tr>"
  );
}

/* ---------- Le corps et le document ---------- */

function body(msg: Mail, c: Ctx, k: HeadText): string {
  let rows = head(msg, c, k);
  let prev = 32;
  let last: MailBlock["t"] | null = null;
  for (const blk0 of msg.blocks) {
    if (blk0.t === "title") continue;
    /* L'événement est dans l'en-tête : le récapitulatif ne le répète pas. */
    const blk: MailBlock =
      blk0.t === "sum" && blk0.event && k.event
        ? { ...blk0, event: null }
        : blk0;
    /* Un récapitulatif qui n'a plus que l'événement (passé dans l'en-tête) ne laisse rien dans le corps. */
    if (blk.t === "sum" && !blk.event && !blk.rows?.length && !blk.total)
      continue;
    const [before, after] = SPACE[blk.t];
    /* 32 px sous l'en-tête ; 8 px entre deux mentions en petit (modèle C). */
    const gap = !last
      ? 32
      : last === "small" && blk.t === "small"
        ? 8
        : Math.max(prev, before);
    rows +=
      '<tr><td class="ex" style="padding:' +
      gap +
      'px 40px 0">' +
      block(blk, c) +
      "</td></tr>";
    prev = after;
    last = blk.t;
  }
  /* Le pied : 32 px au moins après le dernier bloc, un filet, puis 24 px (maquette validée). */
  rows +=
    '<tr><td class="ex ez" style="padding:' +
    Math.max(prev, 32) +
    'px 40px 40px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="es el" style="padding-top:24px;border-top:1px solid ' +
    DAY.line +
    ";font-family:" +
    c.f.text +
    ";font-size:13px;line-height:1.5;color:" +
    DAY.soft +
    '">' +
    msg.footer.map(nb).join("<br>") +
    "</td></tr></table></td></tr>";

  return (
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="eb" bgcolor="' +
    DAY.outer +
    '" style="background:' +
    DAY.outer +
    '"><tr><td class="ew" align="center" style="padding:32px 16px">' +
    '<!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="ec" bgcolor="' +
    DAY.card +
    '" style="max-width:600px;border-collapse:separate;border-radius:12px;background:' +
    DAY.card +
    '">' +
    rows +
    "</table>" +
    "<!--[if mso]></td></tr></table><![endif]-->" +
    "</td></tr></table>"
  );
}

/** Le texte d'aperçu (préheader), caché dans l'e-mail ouvert ; les espaces invisibles écartent le reste du texte. */
function preheader(text: string): string {
  return (
    '<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:' +
    DAY.outer +
    ';opacity:0">' +
    esc(text) +
    "&#847;&zwnj;&nbsp;".repeat(60) +
    "</div>"
  );
}

/** L'e-mail en HTML, document complet. */
export function renderMailHtml(msg: Mail, o: RenderOptions): string {
  const lang = msg.lang || "fr";
  const k = headOf(msg);
  const c = ctx(msg, o);
  return (
    "<!DOCTYPE html>" +
    '<html lang="' +
    lang +
    '" dir="ltr" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">' +
    '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>' +
    esc(msg.subject) +
    "</title>" +
    "<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><style>body,table,td,p,a,h1,h2,li{font-family:'Segoe UI',Arial,sans-serif!important}" +
    msoHead(msg.brand) +
    rules(headDesk(k, c)) +
    "</style><![endif]-->" +
    "<style>" +
    (o.fontFaces || "") +
    sentCss(msg.brand, k, c) +
    "</style></head>" +
    '<body class="eb body" style="margin:0;padding:0;background:' +
    DAY.outer +
    '">' +
    (msg.preheader ? preheader(msg.preheader) : "") +
    '<div role="article" aria-roledescription="email" aria-label="' +
    esc(msg.subject) +
    '" lang="' +
    lang +
    '" dir="ltr">' +
    body(msg, c, k) +
    "</div></body></html>"
  );
}

/* ---------- La version texte ---------- */

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  "#39": "'",
  nbsp: "\u00a0",
};
/** Du HTML sûr en texte : les liens gardent leur adresse (« libellé : adresse »), les retours à la ligne restent. */
export function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(
      /<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi,
      (_m, href: string, label: string) => {
        const l = label.replace(/<[^>]+>/g, "");
        const u = href.replace(/&amp;/g, "&").replace(/^mailto:/, "");
        /* Le libellé se compare décodé : une adresse avec « & » (« ?token=…&callbackURL=… ») y est reconnue. */
        const seen = l.replace(
          /&(amp|lt|gt|quot|#39|nbsp);/g,
          (_e, e: string) => ENTITIES[e]!,
        );
        return u && u !== "#" && !seen.includes(u) ? l + " (" + u + ")" : l;
      },
    )
    .replace(/<[^>]+>/g, "")
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_m, e: string) => ENTITIES[e]!)
    .replace(/[ \t]+\n/g, "\n");
}

/** La version texte de l'e-mail, dans le même ordre que le HTML : le titre, l'événement, les blocs, puis le pied. */
export function renderMailText(msg: Mail): string {
  const k = headOf(msg);
  const out: string[] = [];
  /* Les deux-points du français ont leur espace ; les autres langues, non (« Total paid: 46.30 € »). */
  const colon = msg.lang === "fr" ? " : " : ": ";
  const brand = orgOf(msg.brand);
  if (brand) out.push(brand.name, "");
  out.push(k.text.replace(/\u00a0/g, " "));
  if (k.event) out.push("", k.name);
  for (const l of k.lines)
    out.push(typeof l === "string" ? l : htmlToText(l.html));
  for (const b0 of msg.blocks) {
    if (b0.t === "title") continue;
    const b: MailBlock =
      b0.t === "sum" && b0.event && k.event ? { ...b0, event: null } : b0;
    if (b.t === "sum" && !b.event && !b.rows?.length && !b.total) continue;
    out.push("");
    switch (b.t) {
      case "p":
      case "small":
      case "quote":
        out.push(htmlToText(b.html));
        break;
      case "btn":
        out.push(b.href ? b.label + colon + b.href : b.label);
        break;
      case "sum":
        if (b.key) out.push(b.key);
        if (b.event)
          out.push(
            b.event.name,
            ...b.event.lines.map((l) =>
              typeof l === "string" ? l : htmlToText(l.html),
            ),
          );
        for (const [label, value, note] of b.rows || []) {
          /* « Billets : 2 × Normal (44,00 €) » : un libellé qui a déjà ses deux-points garde le montant entre parenthèses ;
           * la précision suit le libellé (« 1 × Sweat, TVA 21 % : 35,00 € »). */
          const l = htmlToText(label) + (note ? ", " + note : "");
          out.push(
            value == null
              ? l
              : /:\s/.test(l)
                ? l + " (" + value + ")"
                : l + colon + value,
          );
        }
        if (b.total) out.push(b.total[0] + colon + b.total[1]);
        if (b.totalNote) out.push(b.totalNote);
        break;
      case "facts":
        if (b.key) out.push(b.key);
        for (const [label, value, was] of b.rows)
          out.push(
            label +
              colon +
              htmlToText(value).replace(/\n/g, ", ") +
              (was ? " (" + htmlToText(was).replace(/\n/g, ", ") + ")" : ""),
          );
        break;
      case "notice":
        out.push(
          [b.lead, b.html ? htmlToText(b.html) : ""].filter(Boolean).join(" "),
        );
        break;
      case "code":
        /* Deux groupes de trois, séparés par une espace insécable, comme dans l'objet. */
        out.push(
          /^\d{6}$/.test(b.value)
            ? b.value.slice(0, 3) + "\u00a0" + b.value.slice(3)
            : b.value,
        );
        break;
      case "h2":
        out.push(b.text);
        break;
      case "list":
        out.push(
          ...b.items.map(
            (i, n) => (b.ordered ? n + 1 + ". " : "- ") + htmlToText(i),
          ),
        );
        break;
      case "img":
        if (b.alt) out.push(b.alt);
        else out.pop();
        break;
      case "card":
        out.push(b.name, b.when, b.where, b.cta + colon + b.href);
        break;
      case "orders":
        for (const it of b.items)
          out.push(it.name + ", " + it.when + colon + it.href);
        break;
      case "rule":
        out.pop();
        break;
      case "raw": {
        const t = htmlToText(b.html).trim();
        if (t) out.push(t);
        else out.pop();
        break;
      }
    }
  }
  out.push("", "--", ...msg.footer.map(htmlToText));
  return out
    .join("\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
