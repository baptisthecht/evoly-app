import {
  appearanceFor,
  COLOR_STYLE_PALETTES,
  COLOR_STYLE_TICKET,
  DEFAULT_ORG_COLOR,
  PALETTE,
  customFontId,
  effectiveLayout,
  isPageFont,
  PAGE_FONTS,
  stylePalette,
  type PageFont,
  type PageLayout,
  type PageSection,
  type StylePalette,
} from "@evoly/core";
import {
  BRAND_FONTS,
  BRAND_RADII,
  brandCssVars,
  contrastRatio,
  isBrandFont,
  isHex,
  mix,
  readableAgainst,
} from "@evoly/ui";
import { ticketColors } from "@/server/ticketDesign/colors";

/**
 * Thème de la billetterie publique (RG-BRD-04, RG-BRD-07 ; maquette de l'application, « La personnalisation ») : les
 * réglages de la marque, remplacés un par un par ceux de l'événement, deviennent des variables de la charte posées à
 * la racine de la page. Sans réglage, rien : la charte d'Evoly, qui suit le thème de l'appareil (« Automatique »). Un
 * style prêt, une couleur de fond ou une couleur des boutons fixent les couleurs, de jour comme de nuit.
 */

/** Plus fort que le thème de nuit du socle (`:root:not([data-theme])` dans sa requête média). */
const ROOT = ":root:root:root";

/** L'encre et le blanc de la charte (miroir des jetons, @evoly/core) ; l'encre de nuit, celle du style « Nuit ». */
const INK = PALETTE.charbon;
const WHITE = PALETTE.blanc;
const INK_NIGHT = COLOR_STYLE_PALETTES.night.ink;

/** Texte posé sur une couleur : l'encre ou le blanc, le plus lisible. */
export function inkFor(color: string): string {
  return contrastRatio(color, INK) >= contrastRatio(color, WHITE) ? INK : WHITE;
}

/** Jetons d'une page d'un style prêt (maquette, perso.py) : fond, surfaces, filets, textes, boutons. */
function paletteVars(p: StylePalette): Record<string, string> {
  return {
    "--surface": p.background,
    "--surface-raised": p.scheme === "dark" ? p.surface : p.background,
    "--surface-sunken": p.surface,
    "--surface-accent": p.surface,
    "--surface-2": p.surface2,
    "--surface-accent-2": p.surface2,
    "--state-bg": p.surface,
    "--line": p.line,
    "--line-strong": p.lineStrong,
    "--ink": p.ink,
    "--ink-hover": p.ink,
    "--ink-muted": p.inkSoft,
    "--ink-subtle": p.inkSoft,
    "--ink-mute": p.inkMute,
    "--surface-inverse": p.ink,
    "--ink-inverse": p.background,
    "--btn-primary-bg": p.button,
    "--btn-primary-ink": p.buttonInk,
    "--btn-primary-hover": `color-mix(in oklab, ${p.button}, ${p.buttonInk} 12%)`,
    "--accent": p.button,
    "--accent-ink": p.buttonInk,
    "color-scheme": p.scheme,
    "--btn-glint": "none",
  };
}

/**
 * Surfaces, filets et textes tirés d'une couleur de fond : le texte reste à 4,5:1, le thème suit un fond foncé (texte
 * clair ; les jetons d'état du thème suivent par l'attribut `data-scheme`, public.css).
 */
export function backgroundVars(background: string): Record<string, string> {
  const bg = background.toLowerCase();
  const dark = inkFor(bg) !== INK;
  const ink = dark ? INK_NIGHT : INK;
  const scheme = dark ? "dark" : "light";
  return {
    "--surface": bg,
    "--surface-raised": dark ? mix(bg, WHITE, 0.07) : bg,
    "--surface-sunken": mix(bg, ink, 0.05),
    "--surface-accent": mix(bg, ink, 0.05),
    "--surface-2": mix(bg, ink, 0.09),
    "--surface-accent-2": mix(bg, ink, 0.09),
    "--state-bg": mix(bg, ink, 0.05),
    "--line": mix(bg, ink, 0.12),
    "--line-strong": mix(bg, ink, 0.22),
    "--ink": ink,
    "--ink-hover": ink,
    "--ink-muted": readableAgainst(mix(ink, bg, 0.3), bg, 4.5),
    "--ink-subtle": readableAgainst(mix(ink, bg, 0.3), bg, 4.5),
    "--ink-mute": readableAgainst(mix(ink, bg, 0.45), bg, 3),
    "--surface-inverse": ink,
    "--ink-inverse": bg,
    "--btn-primary-bg": ink,
    "--btn-primary-ink": bg,
    "--accent": ink,
    "--accent-ink": bg,
    "--btn-glint": dark ? "none" : "inset 0 1px 0 rgba(255, 255, 255, 0.08)",
    "color-scheme": scheme,
  };
}

/** Boutons d'une couleur : son texte lisible, un survol un peu plus sombre (ou plus clair sur une couleur foncée). */
function buttonVars(color: string): Record<string, string> {
  const on = inkFor(color);
  return {
    "--btn-primary-bg": color,
    "--btn-primary-ink": on,
    "--btn-primary-hover": `color-mix(in oklab, ${color}, ${on} 12%)`,
    "--accent": color,
    "--accent-ink": on,
  };
}

/** Les formes (maquette) : coins des boutons et des images ; « Arrondi », ceux d'Evoly (aucune variable). */
const SHAPES: Record<string, { button: string; image: string }> = {
  square: { button: "0px", image: "0px" },
  soft: { button: "0.375rem", image: "0.25rem" },
  medium: { button: "0.75rem", image: "0.5rem" },
};

const FONT_ID = /^[a-z0-9]{8,40}$/i;

interface Face {
  family: string;
  css: string[];
  weight: number;
  tracking: number;
}

/** Une police prête (fichier WOFF d'Evoly) ou importée (`custom:<id>`, servie par l'adresse de la page). */
function face(key: string | null | undefined): Face | null {
  const id = customFontId(key);
  if (id) {
    if (!FONT_ID.test(id)) return null;
    const family = `"Evoly ${id}"`;
    return {
      family,
      css: [
        `@font-face{font-family:${family};src:url(/api/public/fonts/${id});font-display:swap}`,
      ],
      weight: 400,
      tracking: 0,
    };
  }
  if (!isPageFont(key) || key === "stack-sans") return null;
  const f = PAGE_FONTS[key as Exclude<PageFont, "stack-sans">];
  const name = f.family.split(",")[0]!;
  const css = [
    `@font-face{font-family:${name};src:url(/fonts/brand/${f.web}) format("woff");font-weight:${f.weight};font-display:swap}`,
  ];
  if ("webBold" in f)
    css.push(
      `@font-face{font-family:${name};src:url(/fonts/brand/${f.webBold}) format("woff");font-weight:700;font-display:swap}`,
    );
  return { family: f.family, css, weight: f.weight, tracking: f.tracking };
}

export interface ThemeBrand {
  primaryColor?: string | null;
  accentColor?: string | null;
  backgroundColor?: string | null;
  radius?: string | null;
  headingFont?: string | null;
  bodyFont?: string | null;
  layout?: string | null;
  colorStyle?: string | null;
  pageSections?: unknown;
}

/** Teinte de l'en-tête de la page de vente : la couleur de l'en-tête, sinon du style prêt, sinon le bleu par défaut. */
export function headTint(b: ThemeBrand) {
  const colorStyle = appearanceFor(b).colorStyle;
  return ticketColors(
    isHex(b.primaryColor)
      ? b.primaryColor
      : ((colorStyle ? COLOR_STYLE_TICKET[colorStyle] : null) ??
          DEFAULT_ORG_COLOR),
    null,
  );
}

export interface ThemeImages {
  coverImageUrl?: string | null;
  posterImageUrl?: string | null;
  pageBackground?: string | null;
}

export interface PublicTheme {
  /** Règles à poser dans la page : variables à la racine (au moins la teinte de l'en-tête), polices. */
  css: string;
  /** Haut de page effectif (sans photo ni affiche : l'en-tête de couleur). */
  layout: PageLayout;
  sections: PageSection[];
  /** Photo de l'événement derrière la page, floutée. */
  backdrop: string | null;
  /** Attributs de la page : disposition, police des titres et du texte (tailles propres à certaines polices). */
  attrs: Record<string, string>;
}

/**
 * Thème d'une page publique. `brand` : la marque, déjà remplacée par l'événement (withEventTheme) ; `images` : celles
 * de l'événement (sa page de vente), absentes pour la page de l'organisation.
 */
export function publicTheme(
  brand: ThemeBrand | null | undefined,
  images?: ThemeImages | null,
  /** Où poser les variables : la racine de la page, ou un bloc (l'aperçu dans l'espace organisateur). */
  scope: string = ROOT,
): PublicTheme {
  const b = brand ?? {};
  const a = appearanceFor(b);
  const vars: Record<string, string> = {};
  const palette = stylePalette(a.colorStyle);
  const header = isHex(b.primaryColor) ? b.primaryColor : null;
  const buttons = isHex(b.accentColor) ? b.accentColor : null;
  if (a.colorStyle) {
    // réglages de la maquette : un style prêt, puis fond, boutons et en-tête ; vide, « Automatique »
    if (palette) Object.assign(vars, paletteVars(palette));
    if (isHex(b.backgroundColor))
      Object.assign(vars, backgroundVars(b.backgroundColor));
    if (buttons) Object.assign(vars, buttonVars(buttons));
  } else {
    // réglés avant les styles prêts (RG-BRD-07) : la couleur des boutons, sinon celle de l'en-tête, et le fond
    if (isHex(b.backgroundColor))
      Object.assign(vars, backgroundVars(b.backgroundColor));
    const accent = buttons ?? header;
    if (accent) Object.assign(vars, buttonVars(accent));
  }
  // l'en-tête : la teinte de l'événement, comme le billet et le pass (billets.py : --tg, --tf, --tt)
  const tint = headTint(b);
  Object.assign(vars, {
    "--head-glow": tint.glow,
    "--head-from": tint.from,
    "--head-to": tint.to,
    // la tuile des initiales : la couleur de l'organisation, sinon le bleu par défaut (maquette, « NM » en bleu)
    "--mark": palette?.mark ?? header ?? DEFAULT_ORG_COLOR,
    "--mark-ink": palette?.markInk ?? inkFor(header ?? DEFAULT_ORG_COLOR),
  });
  // formes : celles de la maquette ; « Arrondi » et l'ancien « Très arrondi » gardent leur rendu d'avant
  const shape = b.radius ? SHAPES[b.radius] : undefined;
  if (shape)
    Object.assign(vars, {
      "--btn-r-sm": shape.button,
      "--btn-r-md": shape.button,
      "--btn-r-lg": shape.button,
      "--control-radius": shape.button,
      "--r-sm": shape.image,
      "--r-md": shape.image,
      "--r-lg": shape.image,
      "--r-xl": shape.image,
      "--r-card": shape.image,
      "--r-panel": shape.image,
      "--r-image": shape.image,
    });
  else if (b.radius && (BRAND_RADII as readonly string[]).includes(b.radius)) {
    const legacy = brandCssVars({ radius: b.radius });
    const control = legacy["--control-radius"]!;
    Object.assign(vars, legacy, {
      "--btn-r-sm": control,
      "--btn-r-md": control,
      "--btn-r-lg": control,
      "--r-image": legacy["--r-lg"]!,
    });
  }
  // polices : celle des titres, celle du texte (sinon celle qui accompagne la police des titres)
  const css: string[] = [];
  const attrs: Record<string, string> = {};
  // couleurs fixées (style prêt, fond) : les jetons d'état de leur thème, quel que soit celui de l'appareil
  if (vars["color-scheme"]) attrs["data-scheme"] = vars["color-scheme"];
  const head = face(b.headingFont);
  if (head) {
    css.push(...head.css);
    Object.assign(vars, {
      "--type-headline": head.family,
      "--head-weight": String(head.weight),
      "--head-tracking": `${head.tracking}em`,
    });
    attrs["data-head"] = isPageFont(b.headingFont) ? b.headingFont : "custom";
  } else if (isBrandFont(b.headingFont))
    vars["--type-headline"] = BRAND_FONTS[b.headingFont].family;
  const pair =
    isPageFont(b.headingFont) && "pairBody" in PAGE_FONTS[b.headingFont]
      ? (PAGE_FONTS[b.headingFont] as { pairBody: PageFont }).pairBody
      : null;
  // « Stack Sans (Evoly) », écrit pour un événement, vaut le choix par défaut de la marque (vide)
  const bodyKey = (b.bodyFont !== "stack-sans" && b.bodyFont) || pair;
  const body =
    bodyKey === "crimson-pro" || customFontId(bodyKey) ? face(bodyKey) : null;
  if (body) {
    for (const rule of body.css) if (!css.includes(rule)) css.push(rule);
    vars["--type-text"] = body.family;
    attrs["data-body"] = bodyKey === "crimson-pro" ? "crimson-pro" : "custom";
  } else if (isBrandFont(b.bodyFont) && BRAND_FONTS[b.bodyFont].body)
    vars["--type-text"] = BRAND_FONTS[b.bodyFont].family;
  const layout = effectiveLayout(a.layout, {
    photo: images?.coverImageUrl ?? null,
    poster: images?.posterImageUrl ?? null,
  });
  attrs["data-layout"] = layout;
  const backdrop =
    images?.pageBackground === "photo" ? (images.coverImageUrl ?? null) : null;
  const declarations = Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(";");
  return {
    css: `${scope}{${declarations}}${css.join("")}`,
    layout,
    sections: a.sections,
    backdrop,
    attrs,
  };
}
