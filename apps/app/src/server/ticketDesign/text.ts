import { readFile } from "node:fs/promises";
import { join } from "node:path";
import fontkit, {
  type Font,
  type Glyph,
  type GlyphPosition,
  type TypeFeatures,
} from "@pdf-lib/fontkit";
import { isBrandFont } from "@evoly/ui";
import { StandardFontEmbedder, StandardFonts } from "pdf-lib";

/**
 * Texte des billets PDF et des images des pass, mesuré et coupé comme le navigateur de la maquette : crénage de la
 * police, interlettrage, coupure aux espaces et après un trait d'union, mot coupé n'importe où s'il ne tient pas seul
 * sur sa ligne (`overflow-wrap: anywhere`), lignes équilibrées (`text-wrap: balance`). Chaque caractère prend la
 * première police qui l'a ; sinon Helvetica s'il s'y écrit, sinon il est retiré.
 */

/** Polices de la charte (assets/fonts, licence OFL) : fichiers statiques de Stack Sans. */
const STACK = {
  headline: "StackSansHeadline-Regular.ttf",
  headlineMedium: "StackSansHeadline-Medium.ttf",
  text: "StackSansText-Regular.ttf",
  textMedium: "StackSansText-Medium.ttf",
  notch: "StackSansNotch-SemiBold.ttf",
} as const;
export type StackFace = keyof typeof STACK;

export interface Face {
  file: string;
  bytes: Uint8Array;
  font: Font;
  /** Hauteurs au-dessus et au-dessous de la ligne de base, en em (comme le navigateur les lit). */
  ascent: number;
  descent: number;
}

const loaded = new Map<string, Promise<Face | null>>();

/** Une police de assets/fonts, lue une fois ; null si le fichier manque. */
export function loadFace(file: string): Promise<Face | null> {
  let face = loaded.get(file);
  if (!face) {
    face = readFile(join(process.cwd(), "assets/fonts", file)).then(
      (b) => {
        const bytes = new Uint8Array(b);
        const font = fontkit.create(bytes);
        return {
          file,
          bytes,
          font,
          ascent: font.ascent / font.unitsPerEm,
          descent: -font.descent / font.unitsPerEm,
        };
      },
      () => null,
    );
    loaded.set(file, face);
  }
  return face;
}

export async function stackFace(key: StackFace): Promise<Face> {
  const face = await loadFace(STACK[key]);
  if (!face) throw new Error(`Police absente : ${STACK[key]}`);
  return face;
}

/** Police du nom de l'événement (réglage de la marque ou de l'événement), en graisse 400 comme les titres. */
export function eventFontFile(key: string | null | undefined): string | null {
  if (!isBrandFont(key)) return null;
  if (key === "archivo-black") return "ArchivoBlack-Regular.ttf";
  if (key === "poppins") return "Poppins-Regular.ttf";
  return `${key}-400.ttf`;
}

export interface TextStyle {
  /** Polices dans l'ordre : la première qui a le caractère l'écrit. */
  faces: Face[];
  /** Taille en pixels de la maquette (1 px = 0,75 pt). */
  size: number;
  letterSpacing?: number;
  features?: (keyof TypeFeatures)[];
}

/** Un morceau de texte écrit dans une seule police (null : Helvetica). */
export interface Piece {
  face: Face | null;
  text: string;
  glyphs: Glyph[];
  positions: GlyphPosition[];
  width: number;
}

const HELVETICA = StandardFontEmbedder.for(
  StandardFonts.Helvetica as unknown as Parameters<
    typeof StandardFontEmbedder.for
  >[0],
);
const helveticaHas = (c: number) =>
  HELVETICA.encoding.canEncodeUnicodeCodePoint(c);

/** Espaces que Stack Sans n'a pas : l'espace insécable, qui garde le même rôle. */
const normalize = (s: string) => s.replace(/[\u202f\u2009\u2007]/g, "\u00a0");

function faceFor(c: number, faces: Face[]): Face | null | undefined {
  for (const f of faces) if (f.font.hasGlyphForCodePoint(c)) return f;
  return helveticaHas(c) ? null : undefined;
}

/** Le texte en morceaux d'une même police, avec leurs glyphes et leurs largeurs (crénage et interlettrage compris). */
export function shape(text: string, style: TextStyle): Piece[] {
  const runs: { face: Face | null; text: string }[] = [];
  for (const ch of normalize(text)) {
    const face = faceFor(ch.codePointAt(0)!, style.faces);
    if (face === undefined) continue;
    const last = runs.at(-1);
    if (last && last.face === face) last.text += ch;
    else runs.push({ face, text: ch });
  }
  const ls = style.letterSpacing ?? 0;
  return runs.map(({ face, text }) => {
    if (!face) {
      const n = [...text].length;
      return {
        face,
        text,
        glyphs: [],
        positions: [],
        width: HELVETICA.widthOfTextAtSize(text, style.size) + n * ls,
      };
    }
    const run = face.font.layout(text, style.features);
    const k = style.size / face.font.unitsPerEm;
    const width =
      run.positions.reduce((w, p) => w + p.xAdvance, 0) * k +
      run.glyphs.length * ls;
    return {
      face,
      text,
      glyphs: run.glyphs,
      positions: run.positions,
      width,
    };
  });
}

export const widthOf = (pieces: Piece[]) =>
  pieces.reduce((w, p) => w + p.width, 0);

export const measure = (text: string, style: TextStyle) =>
  widthOf(shape(text, style));

/**
 * Bord droit de l'encre d'un texte posé en x : la dernière lettre peut dépasser sa largeur mesurée, qui compte
 * l'interlettrage (négatif) qui la suit.
 */
export function inkRight(text: string, style: TextStyle, x: number): number {
  const ls = style.letterSpacing ?? 0;
  let pen = x;
  let right = x;
  for (const piece of shape(text, style)) {
    if (!piece.face) {
      pen += piece.width;
      right = Math.max(right, pen);
      continue;
    }
    const k = style.size / piece.face.font.unitsPerEm;
    piece.glyphs.forEach((g, i) => {
      const p = piece.positions[i]!;
      const box = g.path.bbox;
      if (box.maxX > box.minX)
        right = Math.max(right, pen + (p.xOffset + box.maxX) * k);
      pen += p.xAdvance * k + ls;
    });
  }
  return right;
}

/**
 * Hauteur de la ligne de base sous le haut d'une ligne de hauteur `lineHeight` : la moitié de l'interligne, puis la
 * hauteur au-dessus de la ligne de base de la première police, arrondies au pixel comme le navigateur.
 */
export function baselineIn(lineHeight: number, style: TextStyle): number {
  const f = style.faces[0]!;
  const ascent = Math.round(f.ascent * style.size);
  const descent = Math.round(f.descent * style.size);
  // le demi-interlignage est arrondi au pixel inférieur, comme dans Chrome (CalculateLeadingSpace)
  return Math.floor((lineHeight - (ascent + descent)) / 2) + ascent;
}

/** Morceaux insécables du texte : chacun finit là où la ligne peut se couper (après une espace ou un trait d'union). */
function units(text: string): string[] {
  const out: string[] = [];
  let cur = "";
  const chars = [...normalize(text)];
  chars.forEach((ch, i) => {
    cur += ch;
    const next = chars[i + 1];
    const prev = chars[i - 1];
    if (ch === " " && next !== " ") {
      out.push(cur);
      cur = "";
    } else if (
      ch === "-" &&
      prev &&
      next &&
      /\p{L}/u.test(prev) &&
      /\p{L}/u.test(next)
    ) {
      out.push(cur);
      cur = "";
    }
  });
  if (cur) out.push(cur);
  return out;
}

/** Largeur d'une ligne : les espaces de fin ne comptent pas (elles pendent hors de la ligne). */
const lineWidth = (s: string, style: TextStyle) =>
  measure(s.replace(/ +$/, ""), style);

/**
 * Une ligne tient dans `max` : les fichiers statiques de Stack Sans avancent d'un rien plus que les polices variables
 * de la maquette (moins de 0,07 %), la marge garde les mêmes coupures.
 */
const fits = (width: number, max: number) => width <= max * 1.0007 + 0.01;

/** Lignes du texte dans `maxWidth`, coupées au plus tard possible (et dans un mot qui ne tient pas seul, si `anywhere`). */
function greedy(
  text: string,
  style: TextStyle,
  maxWidth: number,
  anywhere: boolean,
): string[] {
  const lines: string[] = [];
  let line = "";
  for (const unit of units(text)) {
    if (fits(lineWidth(line + unit, style), maxWidth)) {
      line += unit;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    if (fits(lineWidth(unit, style), maxWidth) || !anywhere) {
      line = unit;
      continue;
    }
    // le mot ne tient pas seul sur une ligne : coupé entre deux lettres
    for (const ch of unit) {
      if (line && !fits(lineWidth(line + ch, style), maxWidth)) {
        lines.push(line);
        line = "";
      }
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines.map((l) => l.replace(/ +$/, ""));
}

export interface WrapOptions {
  anywhere?: boolean;
  /** Lignes aussi égales que possible, sans en ajouter (`text-wrap: balance`). */
  balance?: boolean;
  /** Au-delà, la dernière ligne gardée finit par « … » (`line-clamp`). */
  maxLines?: number;
}

export function wrap(
  text: string,
  style: TextStyle,
  maxWidth: number,
  o: WrapOptions = {},
): string[] {
  const anywhere = o.anywhere ?? false;
  let lines = greedy(text, style, maxWidth, anywhere);
  if (o.maxLines && lines.length > o.maxLines) {
    // comme le navigateur : la dernière ligne gardée, raccourcie jusqu'à ce que « … » y tienne
    const kept = lines.slice(0, o.maxLines);
    const chars = [...kept[o.maxLines - 1]!];
    for (let n = chars.length; n >= 0; n--) {
      const cut = chars
        .slice(0, n)
        .join("")
        .replace(/[ \u00a0]+$/, "");
      if (n === 0 || fits(lineWidth(`${cut}…`, style), maxWidth)) {
        kept[o.maxLines - 1] = `${cut}…`;
        break;
      }
    }
    return kept;
  }
  if (o.balance && lines.length > 1) {
    // la largeur la plus étroite qui garde le même nombre de lignes, cherchée par dichotomie
    let lo = 0;
    let hi = maxWidth;
    for (let i = 0; i < 24 && hi - lo > 0.25; i++) {
      const mid = (lo + hi) / 2;
      if (greedy(text, style, mid, anywhere).length <= lines.length) hi = mid;
      else lo = mid;
    }
    lines = greedy(text, style, hi, anywhere);
  }
  return lines;
}

/** Le texte sur une ligne, coupé avec « … » s'il dépasse (`text-overflow: ellipsis`). */
export function ellipsize(
  text: string,
  style: TextStyle,
  maxWidth: number,
): string {
  if (fits(lineWidth(text, style), maxWidth)) return text;
  const chars = [...normalize(text)];
  let n = chars.length;
  while (n > 0) {
    const cut = chars
      .slice(0, n)
      .join("")
      .replace(/[ \u00a0]+$/, "");
    if (fits(lineWidth(`${cut}…`, style), maxWidth)) return `${cut}…`;
    n--;
  }
  return "…";
}

/** Le texte en tracés SVG (images des pass) : glyphes posés depuis (x, ligne de base), en pixels de l'image. */
export function svgPaths(
  text: string,
  style: TextStyle,
  x: number,
  baseline: number,
  fill: string,
): string {
  const ls = style.letterSpacing ?? 0;
  let pen = x;
  const out: string[] = [];
  for (const piece of shape(text, style)) {
    if (!piece.face) {
      pen += piece.width;
      continue;
    }
    const k = style.size / piece.face.font.unitsPerEm;
    piece.glyphs.forEach((g, i) => {
      const p = piece.positions[i]!;
      const d = g.path.toSVG();
      if (d)
        out.push(
          `<path fill="${fill}" transform="translate(${(pen + p.xOffset * k).toFixed(3)} ${(baseline - p.yOffset * k).toFixed(3)}) scale(${k.toFixed(6)} ${(-k).toFixed(6)})" d="${d}"/>`,
        );
      pen += p.xAdvance * k + ls;
    });
  }
  return out.join("");
}
