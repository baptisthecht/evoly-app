/**
 * Personnalisation de la billetterie (maquette de l'application dans la nouvelle charte, validée le 23 décembre 2026) :
 * un seul jeu de réglages par organisation (sa marque), que chaque événement peut changer réglage par réglage ; sans
 * réglage, toujours Evoly. Règles pures : valeurs permises, réglage effectif d'un événement, ce que prennent les billets.
 * Les couleurs, les coins et les polices déjà réglés avant (BRAND_FONTS de @evoly/ui) restent valables.
 */

/** Haut de la page de vente : en-tête de couleur (celui d'Evoly), bannière, affiche, plein écran. */
export const PAGE_LAYOUTS = ["color", "banner", "poster", "full"] as const;
export type PageLayout = (typeof PAGE_LAYOUTS)[number];

/** Styles de couleurs prêts, chacun mesuré (texte à 4,5:1 au moins) ; Evoly suit le thème de l'appareil. */
export const COLOR_STYLES = [
  "evoly",
  "night",
  "cobalt",
  "yellow",
  "wine",
  "sky",
] as const;
export type ColorStyle = (typeof COLOR_STYLES)[number];

/**
 * Couleur des billets et des pass de chaque style prêt : une couleur de la barre de création, dont le billet prend les
 * teintes profondes (maquette des billets) ; Evoly garde la couleur de l'événement.
 */
export const COLOR_STYLE_TICKET: Readonly<Record<ColorStyle, string | null>> = {
  evoly: null,
  night: "#17171c",
  cobalt: "#1e6bff",
  yellow: "#ffd43b",
  wine: "#7a1f35",
  sky: "#1e6bff",
};

/** La couleur d'une organisation qui n'en a choisi aucune : le bleu de la maquette de l'application (base.py, « celle
 * d'un événement créé sans choisir »), pour la tuile des initiales et la teinte de l'en-tête de sa billetterie. */
export const DEFAULT_ORG_COLOR = "#1e6bff";

/** Couleurs d'une page d'un style prêt (maquette, mesurées) : fond, surfaces, filets, textes, boutons, pastille. */
export interface StylePalette {
  background: string;
  surface: string;
  surface2: string;
  line: string;
  lineStrong: string;
  ink: string;
  inkSoft: string;
  inkMute: string;
  button: string;
  buttonInk: string;
  /** Pastille de l'organisateur (initiales) ; null : la couleur de l'événement. */
  mark: string | null;
  markInk: string | null;
  scheme: "light" | "dark";
}

const LIGHT = {
  background: "#ffffff",
  surface: "#f5f5f7",
  surface2: "#ececf0",
  line: "#e4e4e9",
  lineStrong: "#d0d0d7",
  ink: "#121216",
  inkSoft: "#55555f",
  inkMute: "#85858f",
  scheme: "light",
} as const;

/** Les styles prêts autres qu'Evoly ; Evoly garde les jetons de la charte, de jour comme de nuit. */
export const COLOR_STYLE_PALETTES: Readonly<
  Record<Exclude<ColorStyle, "evoly">, StylePalette>
> = {
  night: {
    background: "#121216",
    surface: "#1b1b20",
    surface2: "#242429",
    line: "rgba(255, 255, 255, 0.1)",
    lineStrong: "rgba(255, 255, 255, 0.2)",
    ink: "#f4f4f6",
    inkSoft: "#a6a6b0",
    inkMute: "#85858f",
    button: "#f4f4f6",
    buttonInk: "#121216",
    mark: null,
    markInk: null,
    scheme: "dark",
  },
  cobalt: {
    ...LIGHT,
    button: "#0056bc",
    buttonInk: "#ffffff",
    mark: "#0056bc",
    markInk: "#ffffff",
  },
  yellow: {
    background: "#fce260",
    surface: "#eed04c",
    surface2: "#e3c43c",
    line: "rgba(18, 18, 22, 0.16)",
    lineStrong: "rgba(18, 18, 22, 0.32)",
    ink: "#121216",
    inkSoft: "#504727",
    inkMute: "#5f5530",
    button: "#121216",
    buttonInk: "#fce260",
    mark: "#121216",
    markInk: "#fce260",
    scheme: "light",
  },
  wine: {
    ...LIGHT,
    button: "#7d1e3a",
    buttonInk: "#ffffff",
    mark: "#7d1e3a",
    markInk: "#ffffff",
  },
  sky: {
    background: "#ddf2ff",
    surface: "#ffffff",
    surface2: "#eef8ff",
    line: "#bcd3e4",
    lineStrong: "#98b6cc",
    ink: "#121216",
    inkSoft: "#485765",
    inkMute: "#55636f",
    button: "#121216",
    buttonInk: "#ffffff",
    mark: "#121216",
    markInk: "#ddf2ff",
    scheme: "light",
  },
};

/** Couleurs d'un style prêt ; null pour Evoly ou sans style. */
export function stylePalette(
  style: ColorStyle | null | undefined,
): StylePalette | null {
  return style && style !== "evoly" ? COLOR_STYLE_PALETTES[style] : null;
}

/** Ce que la page de vente montre sous les billets, dans l'ordre choisi. */
export const PAGE_SECTIONS = [
  "about",
  "photos",
  "venue",
  "faq",
  "organizer",
] as const;
export type PageSectionKey = (typeof PAGE_SECTIONS)[number];
export interface PageSection {
  key: PageSectionKey;
  visible: boolean;
}
/**
 * Par défaut, dans l'ordre de la maquette, tout ce que la page a sauf l'organisateur : son nom est déjà sous le titre
 * (« 4 sur 5 » dans l'Apparence).
 */
export const DEFAULT_SECTIONS: readonly PageSection[] = PAGE_SECTIONS.map(
  (key) => ({ key, visible: key !== "organizer" }),
);

/** Derrière la page : rien, ou la photo de l'événement, floutée. */
export const PAGE_BACKGROUNDS = ["none", "photo"] as const;
export type PageBackground = (typeof PAGE_BACKGROUNDS)[number];

/** Photos en plus d'un événement, sous la description. */
export const MAX_GALLERY_IMAGES = 12;
/** Texte du bouton d'achat, à la place de « Continuer ». */
export const MAX_BUTTON_LABEL = 24;
/** Polices importées par une organisation. */
export const MAX_CUSTOM_FONTS = 10;
export const FONT_FORMATS = ["woff2", "otf", "ttf"] as const;
export type FontFormat = (typeof FONT_FORMATS)[number];
/** Type servi et indice `format()` de `@font-face` de chaque format importé. */
export const FONT_FILE_TYPES: Readonly<
  Record<FontFormat, { mime: string; css: string }>
> = {
  woff2: { mime: "font/woff2", css: "woff2" },
  otf: { mime: "font/otf", css: "opentype" },
  ttf: { mime: "font/ttf", css: "truetype" },
};
/** Plus lourde police importée : une police latine pèse rarement plus de 500 Ko, et la page la charge. */
export const MAX_FONT_BYTES = 2_000_000;

/**
 * Polices prêtes (licence OFL, hébergées par Evoly) : Stack Sans, celle d'Evoly, puis cinq polices hors de la liste des
 * plus produites. `weight` et `tracking` (interlettrage, en em) : ceux des titres de la maquette ; `family` : la pile
 * CSS, sa dernière police servant là où la police ne se charge pas (Gmail, Outlook) ; `web` : le fichier WOFF des pages
 * et des e-mails, servi à `/fonts/brand/` ; `file` : le TTF du nom de l'événement sur le billet PDF (`assets/fonts`).
 * Gloock s'accompagne de Crimson Pro pour le texte. Stack Sans a ses propres fichiers (`/fonts/stack-sans/`).
 */
export const PAGE_FONTS = {
  "stack-sans": {
    label: "Stack Sans",
    heading: true,
    body: true,
    weight: 400,
    tracking: -0.02,
    family: '"Stack Sans Headline", Arial, sans-serif',
    bodyFamily: '"Stack Sans Text", Arial, sans-serif',
    file: null,
    web: null,
  },
  "young-serif": {
    label: "Young Serif",
    heading: true,
    body: false,
    weight: 400,
    tracking: -0.01,
    family: '"Young Serif", Georgia, serif',
    file: "YoungSerif-Regular.ttf",
    web: "YoungSerif-Regular.woff",
  },
  "big-shoulders": {
    label: "Big Shoulders",
    heading: true,
    body: false,
    weight: 700,
    tracking: 0,
    family: '"Big Shoulders", "Arial Narrow", Arial, sans-serif',
    file: "BigShoulders-Bold.ttf",
    web: "BigShoulders-Bold.woff",
  },
  gloock: {
    label: "Gloock",
    heading: true,
    body: false,
    weight: 400,
    tracking: 0,
    family: "Gloock, Georgia, serif",
    file: "Gloock-Regular.ttf",
    web: "Gloock-Regular.woff",
    pairBody: "crimson-pro",
  },
  "national-park": {
    label: "National Park",
    heading: true,
    body: false,
    weight: 700,
    tracking: -0.01,
    family: '"National Park", "Stack Sans Headline", Arial, sans-serif',
    file: "NationalPark-Bold.ttf",
    web: "NationalPark-Bold.woff",
  },
  "crimson-pro": {
    label: "Crimson Pro",
    heading: true,
    body: true,
    weight: 400,
    tracking: 0,
    family: '"Crimson Pro", Georgia, serif',
    bodyFamily: '"Crimson Pro", Georgia, serif',
    file: "CrimsonPro-Regular.ttf",
    web: "CrimsonPro-Regular.woff",
    webBold: "CrimsonPro-Bold.woff",
  },
} as const;
export type PageFont = keyof typeof PAGE_FONTS;

const has = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === "string" && (list as readonly string[]).includes(v);

export const isPageLayout = (v: unknown): v is PageLayout =>
  has(PAGE_LAYOUTS, v);
export const isColorStyle = (v: unknown): v is ColorStyle =>
  has(COLOR_STYLES, v);
export const isPageBackground = (v: unknown): v is PageBackground =>
  has(PAGE_BACKGROUNDS, v);
export const isPageFont = (v: unknown): v is PageFont =>
  typeof v === "string" && Object.hasOwn(PAGE_FONTS, v);
export const isFontFormat = (v: unknown): v is FontFormat =>
  has(FONT_FORMATS, v);

/** Une police importée se choisit par la clé `custom:<identifiant>`. */
export const CUSTOM_FONT_PREFIX = "custom:";
export const customFontKey = (id: string) => `${CUSTOM_FONT_PREFIX}${id}`;
/** Identifiant d'une police importée, d'après sa clé ; null pour une police prête. */
export function customFontId(key: string | null | undefined): string | null {
  if (!key?.startsWith(CUSTOM_FONT_PREFIX)) return null;
  return key.slice(CUSTOM_FONT_PREFIX.length) || null;
}

/**
 * Format d'une police importée, lu dans ses premiers octets (jamais d'après son nom) : WOFF2, OpenType (CFF) ou
 * TrueType ; null sinon (un WOFF 1 aussi : les navigateurs ont tous le WOFF2).
 */
export function sniffFont(bytes: Uint8Array): FontFormat | null {
  if (bytes.length < 12) return null;
  const tag = String.fromCharCode(...bytes.slice(0, 4));
  if (tag === "wOF2") return "woff2";
  if (tag === "OTTO") return "otf";
  if (
    tag === "true" ||
    (bytes[0] === 0 && bytes[1] === 1 && bytes[2] === 0 && bytes[3] === 0)
  )
    return "ttf";
  return null;
}

/**
 * Sections d'une page, contrôlées : chaque section une fois, dans l'ordre donné, les autres ajoutées à la fin
 * (comme par défaut) ; une valeur qui n'est pas une liste de sections : null.
 */
export function normalizeSections(input: unknown): PageSection[] | null {
  if (!Array.isArray(input)) return null;
  const out: PageSection[] = [];
  for (const item of input) {
    const key = (item as { key?: unknown } | null)?.key;
    if (!has(PAGE_SECTIONS, key) || out.some((s) => s.key === key)) continue;
    out.push({
      key,
      visible: (item as { visible?: unknown }).visible !== false,
    });
  }
  for (const s of DEFAULT_SECTIONS)
    if (!out.some((o) => o.key === s.key)) out.push({ ...s });
  return out;
}

export interface AppearanceSource {
  layout?: string | null;
  colorStyle?: string | null;
  pageSections?: unknown;
}

export interface Appearance {
  layout: PageLayout;
  /** null : aucun style prêt choisi (Evoly, ou les couleurs réglées avant les styles). */
  colorStyle: ColorStyle | null;
  sections: PageSection[];
}

/** Réglages effectifs d'un événement : chacun de l'événement, sinon de la marque, sinon Evoly. */
export function appearanceFor(
  brand: AppearanceSource | null | undefined,
  event?: AppearanceSource | null,
): Appearance {
  const pick = <T>(test: (v: unknown) => v is T, key: keyof AppearanceSource) =>
    [event?.[key], brand?.[key]].find(test) ?? null;
  return {
    layout: pick(isPageLayout, "layout") ?? "color",
    colorStyle: pick(isColorStyle, "colorStyle"),
    sections:
      normalizeSections(event?.pageSections) ??
      normalizeSections(brand?.pageSections) ??
      DEFAULT_SECTIONS.map((s) => ({ ...s })),
  };
}

/** Ce que la personnalisation enregistre (RG-BRD-04), sur l'événement ou sur la marque ; vide : la page d'Evoly. */
export interface CustomizationSource extends AppearanceSource {
  primaryColor?: string | null;
  accentColor?: string | null;
  backgroundColor?: string | null;
  radius?: string | null;
  headingFont?: string | null;
  bodyFont?: string | null;
  buttonLabel?: string | null;
  /** La marque : son logo. */
  logoUrl?: string | null;
  /** L'événement : ses images et ce qu'il montre derrière sa page. */
  coverImageUrl?: string | null;
  posterImageUrl?: string | null;
  galleryImageUrls?: readonly string[] | null;
  pageBackground?: string | null;
}

const CUSTOMIZATION = [
  "layout",
  "colorStyle",
  "pageSections",
  "primaryColor",
  "accentColor",
  "backgroundColor",
  "radius",
  "headingFont",
  "bodyFont",
  "buttonLabel",
  "logoUrl",
  "coverImageUrl",
  "posterImageUrl",
  "pageBackground",
] as const satisfies readonly (keyof CustomizationSource)[];

/**
 * RG-EVT-15 : une page est personnalisée dès qu'un seul réglage ou une seule image vient de l'organisateur, sur
 * l'événement ou sur sa marque ; sinon elle a encore l'apparence d'Evoly, et la billetterie propose de la personnaliser.
 */
export function isCustomized(
  ...sources: readonly (CustomizationSource | null | undefined)[]
): boolean {
  return sources.some(
    (s) =>
      !!s &&
      (CUSTOMIZATION.some((key) => !!s[key]) || !!s.galleryImageUrls?.length),
  );
}

/**
 * Haut de page effectif : l'affiche demande une affiche, la bannière et le plein écran une photo ; sans elles,
 * l'en-tête de couleur (« Sans affiche : l'en-tête de couleur », maquette de la marque).
 */
export function effectiveLayout(
  layout: PageLayout,
  images: { photo: string | null; poster: string | null },
): PageLayout {
  if (layout === "poster") return images.poster ? "poster" : "color";
  if (layout === "banner" || layout === "full")
    return images.photo ? layout : "color";
  return "color";
}

/**
 * Ce que le billet PDF et les pass prennent de la personnalisation (leur dessin validé ne change pas) : la couleur
 * réglée, sinon celle du style prêt, sinon aucune (le thème d'Evoly) ; la photo de l'événement en haut, seulement
 * quand la page l'a en bannière ou en plein écran.
 */
export function ticketLook(o: {
  layout: PageLayout;
  colorStyle: ColorStyle | null;
  color: string | null;
  photo: string | null;
}): { color: string | null; photo: string | null } {
  return {
    color: o.color ?? (o.colorStyle ? COLOR_STYLE_TICKET[o.colorStyle] : null),
    photo: o.layout === "banner" || o.layout === "full" ? o.photo : null,
  };
}
