import fontkit from "@pdf-lib/fontkit";
import {
  chairCounts,
  hasSheetMarker,
  paginate,
  rowGroups,
  sheetSlots,
  type LabelSeat,
  type RowGroup,
  type SheetFormat,
} from "@evoly/core";
import { PDFDocument, rgb, type PDFImage, type PDFPage } from "pdf-lib";
import {
  ENCRE,
  INK_MUTE,
  INK_SOFT,
  LINE,
  LINE_STRONG,
  SURFACE,
  SURFACE_2,
  WARNING,
  WHITE,
  edgeOn,
  rgbOf,
  zoneFill,
} from "./ticketDesign/colors";
import { PdfText } from "./ticketDesign/pdfText";
import {
  ellipsize,
  measure,
  shape,
  stackFace,
  widthOf,
  wrap,
  type Face,
} from "./ticketDesign/text";
import { opaqueChip } from "./wallet/images";

/**
 * Kit d'installation de salle (section 9.33) : étiquettes de place, page test et guide de pose, en PDF A4, dans la
 * nouvelle charte (maquette `UIUX/etiquettes-et-facture.html`, validée le 22 décembre 2026, reproduite au dixième de
 * millimètre). Les positions des étiquettes viennent du cœur (@evoly/core) ; tout se dessine ici en millimètres depuis
 * le coin en haut à gauche de la feuille, comme la maquette, avec les polices de la charte (Stack Sans).
 */

/** Modèles d'étiquettes (RG-ETIQ-04) : Classique, Contraste (noir sur blanc), Couleur de zone, Économe (sans aplat). */
export type LabelModel = "classique" | "contraste" | "zone" | "econome";
export type LabelWords = {
  /** Langue de l'événement : langue du PDF et des listes (« A et B »). */
  lang: string;
  row: string;
  seat: string;
  table: string;
  reserved: string;
  sheet: string;
  block: string;
  /** Titre du PDF des étiquettes : « Étiquettes de place ». */
  labelsTitle: string;
  guideTitle: string;
  stepPrint: string;
  stepTest: string;
  stepOrder: string;
  summary: (labels: number, sheets: number, chairs: number) => string;
  floorAdvice: string;
  placementTitle: string;
  stage: string;
  checklistTitle: string;
  chairsColumn: string;
  chairsCount: (n: number) => string;
  total: string;
  roadmapTitle: string;
  /** « places 1 à 12 », ou « place 5 » pour une seule. */
  seats: (from: string, to: string) => string;
  rowSeats: (block: string, row: string, seats: string) => string;
  tableSeats: (table: string, seats: string) => string;
  tableNamed: (name: string) => string;
  sheetBlockRows: (block: string, rows: string[]) => string;
  sheetTables: (tables: string[]) => string;
  testTitle: string;
  testHelp: string;
  testEdge: string;
  zone: string;
};
/** Logo de la marque, en PNG, et sa place sur les billets (pastille blanche, à même la couleur, ou opaque). */
export type KitLogo = {
  png: Uint8Array;
  width: number;
  height: number;
  /** Lisible sur le blanc : sur sa pastille blanche ; sinon un logo fait pour un fond foncé. */
  chip: boolean;
  /** Logo opaque (un JPEG, par exemple) : son propre fond fait la pastille. */
  opaque: boolean;
};
export type KitBrand = {
  /** Nom affiché de la marque, sinon de l'organisation (en-tête du guide). */
  name: string;
  /** Bandeau du modèle Classique : la teinte profonde de la couleur de l'événement, celle du bandeau du billet. */
  band: string;
  logo: KitLogo | null;
};
type Zone = { name: string; color: string | null };

const PT = 72 / 25.4; // points par millimètre
const H = 297 * PT;
const PAGE: [number, number] = [210 * PT, H];
/** Points typographiques en millimètres. */
const pt = (v: number) => (v * 25.4) / 72;
const clamp = (lo: number, v: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
const n = (v: number) => (Math.round(v * 1000) / 1000).toString();
const NB = "\u00a0";

type Faces = {
  text: Face;
  textMedium: Face;
  headline: Face;
  headlineMedium: Face;
  notch: Face;
};
const faces = async (): Promise<Faces> => ({
  text: await stackFace("text"),
  textMedium: await stackFace("textMedium"),
  headline: await stackFace("headline"),
  headlineMedium: await stackFace("headlineMedium"),
  notch: await stackFace("notch"),
});

const CAPS = new Map<string, number>();
/** Hauteur des capitales (lettre H), en em : ce que la maquette lit du navigateur. */
function capH(face: Face): number {
  let v = CAPS.get(face.file);
  if (v === undefined) {
    v = face.font.glyphForCodePoint(0x48).bbox.maxY / face.font.unitsPerEm;
    CAPS.set(face.file, v);
  }
  return v;
}
const textW = (t: string, face: Face, size: number) =>
  measure(t, { faces: [face], size });
/** Plus grand corps, jusqu'à `max`, auquel le texte tient dans la largeur. */
const fitSize = (t: string, face: Face, maxW: number, max: number) =>
  Math.min(max, (max * maxW) / Math.max(0.01, textW(t, face, max)));
const lines = (t: string, face: Face, size: number, maxW: number) =>
  wrap(t, { faces: [face], size }, maxW);

const pdfRgb = (hex: string) => {
  const [r, g, b] = rgbOf(hex);
  return rgb(r / 255, g / 255, b / 255);
};

function roundRect(x: number, y: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  if (!r) return `M${n(x)} ${n(y)}H${n(x + w)}V${n(y + h)}H${n(x)}Z`;
  const k = 0.5523 * r;
  return (
    `M${n(x + r)} ${n(y)}H${n(x + w - r)}` +
    `C${n(x + w - r + k)} ${n(y)} ${n(x + w)} ${n(y + r - k)} ${n(x + w)} ${n(y + r)}V${n(y + h - r)}` +
    `C${n(x + w)} ${n(y + h - r + k)} ${n(x + w - r + k)} ${n(y + h)} ${n(x + w - r)} ${n(y + h)}H${n(x + r)}` +
    `C${n(x + r - k)} ${n(y + h)} ${n(x)} ${n(y + h - r + k)} ${n(x)} ${n(y + h - r)}V${n(y + r)}` +
    `C${n(x)} ${n(y + r - k)} ${n(x + r - k)} ${n(y)} ${n(x + r)} ${n(y)}Z`
  );
}
const circlePath = (cx: number, cy: number, r: number) => {
  const k = 0.5523 * r;
  return (
    `M${n(cx + r)} ${n(cy)}C${n(cx + r)} ${n(cy + k)} ${n(cx + k)} ${n(cy + r)} ${n(cx)} ${n(cy + r)}` +
    `C${n(cx - k)} ${n(cy + r)} ${n(cx - r)} ${n(cy + k)} ${n(cx - r)} ${n(cy)}` +
    `C${n(cx - r)} ${n(cy - k)} ${n(cx - k)} ${n(cy - r)} ${n(cx)} ${n(cy - r)}` +
    `C${n(cx + k)} ${n(cy - r)} ${n(cx + r)} ${n(cy - k)} ${n(cx + r)} ${n(cy)}Z`
  );
};

type Paint = {
  fill?: string;
  stroke?: string;
  width?: number;
  dash?: number[];
};
type Anchor = "start" | "middle" | "end";

/**
 * Une page dessinée en millimètres, depuis un coin (celui de la feuille, ou celui d'une étiquette), à l'échelle `k`
 * (1 sauf pour une étiquette basse, dessinée en réduction). Deux supports, un seul dessin : la page du PDF, et l'aperçu
 * de l'écran en SVG (`SvgCanvas`), écrit avec les mêmes glyphes aux mêmes places.
 */
abstract class Canvas {
  constructor(
    protected ox = 0,
    protected oy = 0,
    protected k = 1,
  ) {}

  abstract at(x: number, y: number, k?: number): Canvas;

  abstract text(
    t: string,
    x: number,
    y: number,
    size: number,
    face: Face,
    color: string,
    anchor?: Anchor,
  ): Promise<void>;

  abstract path(d: string, p: Paint): void;

  /** Un pictogramme de 24 unités, posé en (x, y) à l'échelle `scale` (millimètres par unité). */
  abstract icon(
    d: string,
    x: number,
    y: number,
    scale: number,
    fill: string,
  ): void;

  /** Une image PNG de `w` × `h` mm, son coin en haut à gauche en (x, y). */
  abstract image(
    png: Uint8Array,
    x: number,
    y: number,
    w: number,
    h: number,
  ): Promise<void>;

  /** Début du texte selon son ancrage : à gauche, au milieu ou à droite de x. */
  protected startOf(
    t: string,
    x: number,
    size: number,
    face: Face,
    anchor: Anchor,
  ) {
    if (anchor === "start") return x;
    const w = measure(t, { faces: [face], size });
    return anchor === "middle" ? x - w / 2 : x - w;
  }

  rect(x: number, y: number, w: number, h: number, p: Paint & { r?: number }) {
    this.path(roundRect(x, y, w, h, p.r ?? 0), p);
  }

  circle(cx: number, cy: number, r: number, p: Paint) {
    this.path(circlePath(cx, cy, r), p);
  }

  line(x1: number, y1: number, x2: number, y2: number, p: Paint) {
    this.path(`M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`, p);
  }
}

/** Le document PDF : ses polices et ses images, intégrées une seule fois. */
type PdfDoc = {
  pdf: PDFDocument;
  writer: PdfText;
  images: Map<Uint8Array, Promise<PDFImage>>;
};

class PdfCanvas extends Canvas {
  constructor(
    readonly page: PDFPage,
    private doc: PdfDoc,
    ox = 0,
    oy = 0,
    k = 1,
  ) {
    super(ox, oy, k);
  }

  at(x: number, y: number, k = 1) {
    return new PdfCanvas(
      this.page,
      this.doc,
      this.ox + x * this.k,
      this.oy + y * this.k,
      this.k * k,
    );
  }

  async text(
    t: string,
    x: number,
    y: number,
    size: number,
    face: Face,
    color: string,
    anchor: Anchor = "start",
  ) {
    if (!t) return;
    const x0 = this.startOf(t, x, size, face, anchor);
    await this.doc.writer.draw(
      this.page,
      t,
      { faces: [face], size },
      (this.ox + x0 * this.k) * PT,
      H - (this.oy + y * this.k) * PT,
      color,
      { scale: PT * this.k },
    );
  }

  path(d: string, p: Paint) {
    this.page.drawSvgPath(d, {
      x: this.ox * PT,
      y: H - this.oy * PT,
      scale: PT * this.k,
      color: p.fill ? pdfRgb(p.fill) : undefined,
      borderColor: p.stroke ? pdfRgb(p.stroke) : undefined,
      borderWidth: p.stroke ? (p.width ?? 0.25) : undefined,
      borderDashArray: p.dash,
    });
  }

  icon(d: string, x: number, y: number, scale: number, fill: string) {
    this.page.drawSvgPath(d, {
      x: (this.ox + x * this.k) * PT,
      y: H - (this.oy + y * this.k) * PT,
      scale: scale * PT * this.k,
      color: pdfRgb(fill),
    });
  }

  async image(png: Uint8Array, x: number, y: number, w: number, h: number) {
    let img = this.doc.images.get(png);
    if (!img) this.doc.images.set(png, (img = this.doc.pdf.embedPng(png)));
    this.page.drawImage(await img, {
      x: (this.ox + x * this.k) * PT,
      y: H - (this.oy + (y + h) * this.k) * PT,
      width: w * this.k * PT,
      height: h * this.k * PT,
    });
  }
}

/** Valeur d'attribut SVG sûre (couleurs, textes de secours) : jamais de guillemet ni de balise. */
const esc = (v: string) =>
  v.replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ]!,
  );

/**
 * L'aperçu SVG d'une feuille (écran du kit) : chaque glyphe de Stack Sans défini une fois, puis posé aux places que
 * calcule le dessin du PDF ; les images (logo) définies une fois. Aucun texte de la base n'y entre autrement qu'en
 * glyphes : rien à échapper, sauf les textes de secours en Helvetica.
 */
class SvgDoc {
  private glyphs = new Map<string, string>();
  private faces = new Map<string, number>();
  private images = new Map<Uint8Array, string>();
  private defs: string[] = [];
  readonly body: string[] = [];

  glyph(face: Face, id: number, d: string): string {
    let f = this.faces.get(face.file);
    if (f === undefined) this.faces.set(face.file, (f = this.faces.size));
    const key = `g${f}-${id}`;
    if (!this.glyphs.has(key)) {
      this.glyphs.set(key, d);
      this.defs.push(`<path id="${key}" d="${d}"/>`);
    }
    return key;
  }

  image(png: Uint8Array): string {
    let id = this.images.get(png);
    if (!id) {
      id = `i${this.images.size}`;
      this.images.set(png, id);
      this.defs.push(
        `<symbol id="${id}" viewBox="0 0 1 1" preserveAspectRatio="none"><image width="1" height="1" preserveAspectRatio="none" href="data:image/png;base64,${Buffer.from(png).toString("base64")}"/></symbol>`,
      );
    }
    return id;
  }

  svg(): string {
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297" width="100%" aria-hidden="true">` +
      `<defs>${this.defs.join("")}</defs><rect width="210" height="297" fill="${WHITE}"/>${this.body.join("")}</svg>`
    );
  }
}

class SvgCanvas extends Canvas {
  constructor(
    private doc: SvgDoc,
    ox = 0,
    oy = 0,
    k = 1,
  ) {
    super(ox, oy, k);
  }

  at(x: number, y: number, k = 1) {
    return new SvgCanvas(
      this.doc,
      this.ox + x * this.k,
      this.oy + y * this.k,
      this.k * k,
    );
  }

  async text(
    t: string,
    x: number,
    y: number,
    size: number,
    face: Face,
    color: string,
    anchor: Anchor = "start",
  ) {
    if (!t) return;
    const style = { faces: [face], size };
    const pieces = shape(t, style);
    let pen = this.startOf(t, x, size, face, anchor);
    const base = this.oy + y * this.k;
    for (const piece of pieces) {
      const X = this.ox + pen * this.k;
      if (!piece.face) {
        this.doc.body.push(
          `<text x="${n(X)}" y="${n(base)}" font-family="Helvetica, Arial, sans-serif" font-size="${n(size * this.k)}" fill="${esc(color)}">${esc(piece.text)}</text>`,
        );
        pen += piece.width;
        continue;
      }
      const s = (size * this.k) / piece.face.font.unitsPerEm;
      let u = 0; // avance en unités de la police
      const uses: string[] = [];
      piece.glyphs.forEach((g, i) => {
        const p = piece.positions[i]!;
        const d = g.path.toSVG();
        if (d) {
          const id = this.doc.glyph(piece.face!, g.id, d);
          const dy = p.yOffset ? ` y="${n(p.yOffset)}"` : "";
          uses.push(`<use href="#${id}" x="${n(u + p.xOffset)}"${dy}/>`);
        }
        u += p.xAdvance;
      });
      if (uses.length)
        this.doc.body.push(
          `<g fill="${esc(color)}" transform="translate(${n(X)} ${n(base)}) scale(${s.toFixed(6)} ${(-s).toFixed(6)})">${uses.join("")}</g>`,
        );
      pen += piece.width;
    }
  }

  path(d: string, p: Paint) {
    const paint =
      `fill="${p.fill ? esc(p.fill) : "none"}"` +
      (p.stroke
        ? ` stroke="${esc(p.stroke)}" stroke-width="${n(p.width ?? 0.25)}"` +
          (p.dash ? ` stroke-dasharray="${p.dash.map(n).join(" ")}"` : "")
        : "");
    this.doc.body.push(
      `<path transform="translate(${n(this.ox)} ${n(this.oy)}) scale(${n(this.k)})" d="${d}" ${paint}/>`,
    );
  }

  icon(d: string, x: number, y: number, scale: number, fill: string) {
    this.doc.body.push(
      `<path transform="translate(${n(this.ox + x * this.k)} ${n(this.oy + y * this.k)}) scale(${n(scale * this.k)})" d="${d}" fill="${esc(fill)}"/>`,
    );
  }

  async image(png: Uint8Array, x: number, y: number, w: number, h: number) {
    this.doc.body.push(
      `<use href="#${this.doc.image(png)}" x="${n(this.ox + x * this.k)}" y="${n(this.oy + y * this.k)}" width="${n(w * this.k)}" height="${n(h * this.k)}"/>`,
    );
  }
}

async function setup(words: LabelWords, title: string) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(title);
  pdf.setLanguage(words.lang);
  pdf.setCreator("Evoly");
  pdf.setProducer("Evoly");
  const doc: PdfDoc = { pdf, writer: new PdfText(pdf), images: new Map() };
  return {
    pdf,
    f: await faces(),
    page: (): Canvas => new PdfCanvas(pdf.addPage(PAGE), doc),
  };
}

/* ---------- Logo ---------- */

/**
 * Où va le logo : sur sa pastille blanche (chip), à même le fond (bare), sur sa propre pastille (own, logo opaque), ou
 * nulle part. Un logo fait pour un fond foncé (un logo blanc) ne se lit que sur le bandeau profond du modèle Classique.
 */
type LogoMode = "chip" | "bare" | "own";
function logoMode(
  logo: KitLogo | null,
  ground: "band" | "color" | "white",
): LogoMode | null {
  if (!logo) return null;
  if (logo.opaque) return "own";
  if (logo.chip) return ground === "white" ? "bare" : "chip";
  return ground === "band" ? "bare" : null;
}

/** Le logo intégré une fois par document, et ses pastilles de logo opaque, une par taille. */
class Logo {
  private owns = new Map<string, Promise<Uint8Array>>();

  constructor(readonly logo: KitLogo) {}

  get ratio() {
    return this.logo.width / this.logo.height;
  }

  /** Pastille d'un logo opaque de `boxW` × `boxH` mm, le logo de `lw` mm de large en son milieu, coins de `r` mm. */
  own(boxW: number, boxH: number, lw: number, r: number) {
    const key = [boxW, boxH, lw, r].map((v) => v.toFixed(3)).join(":");
    let img = this.owns.get(key);
    if (!img) {
      const k = this.logo.width / lw; // pixels de l'image par millimètre
      const lh = lw / this.ratio;
      img = opaqueChip(
        this.logo.png,
        ((boxW - lw) / 2) * k,
        ((boxH - lh) / 2) * k,
        r * k,
      );
      this.owns.set(key, img);
    }
    return img;
  }

  /** Le logo dans une boîte de `boxW` × `boxH` mm en (x, y), sur sa pastille blanche si `mode` le veut. */
  async draw(
    c: Canvas,
    mode: LogoMode,
    x: number,
    y: number,
    boxW: number,
    boxH: number,
    lw: number,
    r: number,
  ) {
    const lh = lw / this.ratio;
    if (mode === "own") {
      await c.image(await this.own(boxW, boxH, lw, r), x, y, boxW, boxH);
      return;
    }
    if (mode === "chip") c.rect(x, y, boxW, boxH, { fill: WHITE, r });
    await c.image(
      this.logo.png,
      x + (boxW - lw) / 2,
      y + (boxH - lh) / 2,
      lw,
      lh,
    );
  }
}

/* ---------- Une étiquette ---------- */

/** Place pour personne à mobilité réduite : le pictogramme de la maquette, ses arcs changés en courbes (pdf-lib les
 * dessine trop petits). */
const PMR =
  "M12 2C13.105 2 14 2.895 14 4C14 5.105 13.105 6 12 6C10.895 6 10 5.105 10 4C10 2.895 10.895 2 12 2Z" +
  "M11 7L13 7L13 12L17 12L20 18L18.2 18.9L15.8 14L11 14Z" +
  "M8.5 9.6L9.4 11.4C7.662 12.189 6.61 13.989 6.777 15.891C6.944 17.793 8.293 19.382 10.142 19.857" +
  "C11.991 20.331 13.938 19.587 15 18L17 18C15.916 20.756 13.106 22.43 10.167 22.072" +
  "C7.227 21.715 4.901 19.416 4.509 16.481C4.116 13.546 5.758 10.717 8.5 9.6Z";

type LabelCtx = {
  model: LabelModel;
  band: string;
  logo: Logo | null;
  logoMode: LogoMode | null;
  eventTitle: string | null;
  words: LabelWords;
  f: Faces;
  /** Largeur du plus long rang ou numéro du document, au corps 1 : tous les chiffres ont le même corps. */
  numW: number;
  /** Marges intérieures minimales : 5 mm d'encre au moins depuis le bord de la feuille. */
  minPX: number;
  minPY: number;
  /** Réduction d'une étiquette basse (1 sinon) : les planchers de lisibilité restent en vraie grandeur. */
  scale: number;
};

/** Marges intérieures d'une étiquette : l'encre reste à 5 mm au moins du bord de la feuille (imprimantes de bureau). */
function inset(format: SheetFormat) {
  const mb =
    297 -
    format.marginTop -
    format.rows * format.labelHeight -
    (format.rows - 1) * format.gapY;
  const mr =
    210 -
    format.marginLeft -
    format.columns * format.labelWidth -
    (format.columns - 1) * format.gapX;
  return {
    minPY: Math.max(0, 5 - Math.min(format.marginTop, mb)),
    minPX: Math.max(0, 5 - Math.min(format.marginLeft, mr)),
  };
}

/** Pastille du logo d'une étiquette : sa largeur, celle du logo, selon le bandeau. */
function labelChip(ratio: number, hm: number, cw: number, fill: boolean) {
  const lh0 = fill ? hm * 0.66 : hm;
  const pad = fill ? hm * 0.3 : 0;
  const lw = Math.max(0.1, Math.min(lh0 * ratio, cw * 0.36 - pad));
  return { lw, w: lw + pad };
}

/** Hauteur sous laquelle une étiquette (grille personnalisée) est le même dessin en réduction ; aucun format proposé. */
const LOW = 30;

/**
 * Une étiquette dans sa case. Une étiquette plus basse que 30 mm ne laisserait presque plus de place aux chiffres :
 * elle reçoit le dessin d'une étiquette de 30 mm, réduit, et l'encre d'une étiquette au bord de la feuille se resserre
 * autour de son centre pour rester à 5 mm du bord.
 */
async function drawLabel(
  c: Canvas,
  slot: { x: number; y: number; width: number; height: number },
  seat: LabelSeat,
  o: LabelCtx,
) {
  if (slot.height >= LOW)
    return paintLabel(c.at(slot.x, slot.y), slot.width, slot.height, seat, o);
  const s = slot.height / LOW;
  const wv = slot.width / s;
  const ix = slot.width / 2 - clamp(4.5, 0.075 * wv, 8) * s;
  const iy = slot.height / 2 - clamp(3.5, 0.11 * LOW, 6.5) * s;
  const cx = slot.x + slot.width / 2;
  const cy = slot.y + slot.height / 2;
  const k =
    s *
    Math.min(
      1,
      Math.min(cx - 5, 205 - cx) / ix,
      Math.min(cy - 5, 292 - cy) / iy,
    );
  await paintLabel(
    c.at(cx - (wv * k) / 2, cy - (LOW * k) / 2, k),
    wv,
    LOW,
    seat,
    { ...o, minPX: 0, minPY: 0, scale: k },
  );
}

async function paintLabel(
  c: Canvas,
  w: number,
  h: number,
  seat: LabelSeat,
  o: LabelCtx,
) {
  const { f, words } = o;
  const m = o.model;
  const fill = m === "classique" || m === "zone";
  const pX = Math.max(clamp(4.5, 0.075 * w, 8), o.minPX);
  const pY = Math.max(clamp(3.5, 0.11 * h, 6.5), o.minPY);
  const cw = w - 2 * pX;
  const hb = clamp(5.8, 0.2 * h, 12);
  // bandeau : la teinte profonde de la marque (Classique), la couleur de la zone (Couleur de zone), un filet sinon
  let headInk = ENCRE;
  if (m === "classique") {
    c.rect(pX, pY, cw, hb, { fill: o.band, r: 0.25 * hb });
    headInk = WHITE;
  }
  if (m === "zone") {
    const z = zoneFill(seat.category.color);
    c.rect(pX, pY, cw, hb, { fill: z.background, r: 0.25 * hb });
    headInk = z.ink;
  }
  // à droite du bandeau : « Réservé », la place pour personne à mobilité réduite, puis le logo ; le nom du bloc passe
  // avant le logo, qui cède sa place sur l'étiquette où le nom ne tiendrait pas
  const hm = fill ? hb - 1.6 : hb * 0.78;
  const my = pY + (hb - hm) / 2;
  const edgeR = pX + cw - (fill ? 0.8 : 0);
  const resTs = 0.46 * hm;
  const nameX = pX + (fill ? 0.3 * hb : 0);
  const side = fill ? 0.3 * hb : 1;
  const name = seat.block.name;
  const maxN = 0.42 * hb;
  const minN = 0.3 * hb;
  const fits = (room: number) => textW(name, f.textMedium, minN) <= room;
  // sur deux lignes, le nom se coupe à l'espace qui équilibre le mieux les deux lignes
  const parts = name.split(" ");
  let best = { a: "", z: "", wmax: Infinity };
  for (let i = 1; i < parts.length; i++) {
    const a = parts.slice(0, i).join(" ");
    const z = parts.slice(i).join(" ");
    const wmax = Math.max(textW(a, f.textMedium, 1), textW(z, f.textMedium, 1));
    if (wmax < best.wmax) best = { a, z, wmax };
  }
  const oneLine = (room: number) => fits(room) || parts.length < 2;
  // corps du nom dans une largeur : sur une ligne s'il y tient au corps minimal, sinon sur deux
  const nameSize = (room: number) =>
    oneLine(room)
      ? fitSize(name, f.textMedium, Math.max(room, 1), maxN)
      : Math.min(0.36 * hb, Math.max(room, 1) / best.wmax);
  const accW = seat.accessible ? hm + 1.2 : 0;
  let resW = seat.blocked
    ? 0.9 * hm + textW(words.reserved, f.textMedium, resTs) + 0.42 * hm
    : 0;
  // « Réservé » se réduit à son point plutôt que d'écraser le nom du bloc : sur une étiquette très étroite (grille
  // personnalisée), ou quand le nom passerait sous son corps minimal (un nom d'un seul long mot, un mot plus long que
  // « Réservé » dans une autre langue, comme « Gereserveerd »)
  const nameRoom = edgeR - nameX - side - accW - resW - 1.2;
  const compact =
    seat.blocked && (nameRoom < 0.4 * cw || nameSize(nameRoom) < minN);
  if (compact) resW = hm;
  const free = edgeR - (seat.blocked ? resW + 1.2 : 0) - accW - nameX - side;
  const chip =
    o.logo && o.logoMode ? labelChip(o.logo.ratio, hm, cw, fill) : null;
  const showLogo = !!chip && fits(free - chip.w - 1.2);
  const room = free - (showLogo ? chip!.w + 1.2 : 0);
  let right = edgeR;
  if (showLogo) {
    right -= chip!.w;
    await o.logo!.draw(
      c,
      o.logoMode!,
      right,
      my,
      chip!.w,
      hm,
      chip!.lw,
      0.24 * hm,
    );
    right -= 1.2;
  }
  if (seat.accessible) {
    right -= hm;
    if (fill) c.rect(right, my, hm, hm, { fill: WHITE, r: 0.24 * hm });
    else if (m === "econome")
      c.rect(right + 0.15, my + 0.15, hm - 0.3, hm - 0.3, {
        stroke: ENCRE,
        width: 0.3,
        r: 0.24 * hm,
      });
    else c.rect(right, my, hm, hm, { fill: ENCRE, r: 0.24 * hm });
    c.icon(
      PMR,
      right + hm * 0.13,
      my + hm * 0.13,
      (hm * 0.74) / 24,
      m === "contraste" ? WHITE : ENCRE,
    );
    right -= 1.2;
  }
  if (seat.blocked) {
    right -= resW;
    if (fill) c.rect(right, my, resW, hm, { fill: WHITE, r: hm / 2 });
    else if (m === "econome")
      c.rect(right + 0.15, my + 0.15, resW - 0.3, hm - 0.3, {
        stroke: LINE_STRONG,
        width: 0.3,
        r: hm / 2,
      });
    else
      c.rect(right + 0.2, my + 0.2, resW - 0.4, hm - 0.4, {
        stroke: ENCRE,
        width: 0.4,
        r: hm / 2,
      });
    const dot = m === "contraste" ? ENCRE : WARNING;
    if (compact)
      c.circle(right + hm / 2, my + hm / 2, 0.14 * hm, { fill: dot });
    else {
      c.circle(right + 0.54 * hm, my + hm / 2, 0.14 * hm, { fill: dot });
      await c.text(
        words.reserved,
        right + 0.9 * hm,
        my + hm / 2 + (capH(f.textMedium) * resTs) / 2,
        resTs,
        f.textMedium,
        ENCRE,
      );
    }
  }
  // le nom du bloc : sur une ligne s'il y tient au corps minimal, sinon sur deux ; jamais coupé
  const nameInk = fill ? headInk : ENCRE;
  const nameSz = nameSize(room);
  if (oneLine(room))
    await c.text(
      name,
      nameX,
      pY + hb / 2 + (capH(f.textMedium) * nameSz) / 2,
      nameSz,
      f.textMedium,
      nameInk,
    );
  else {
    const lead = nameSz * 1.08;
    const y1 = pY + hb / 2 + (capH(f.textMedium) * nameSz - lead) / 2;
    await c.text(best.a, nameX, y1, nameSz, f.textMedium, nameInk);
    await c.text(best.z, nameX, y1 + lead, nameSz, f.textMedium, nameInk);
  }
  if (!fill) {
    const t = m === "contraste" ? 0.5 : 0.25;
    c.rect(pX, pY + hb - t, cw, t, {
      fill: m === "contraste" ? ENCRE : LINE_STRONG,
    });
  }
  // rang et place : le chiffre suit son libellé dans tous les formats, l'ensemble au milieu de la hauteur libre
  const capMm = pt(clamp(6.5, 0.2 * h, 11));
  const capHt = capH(f.textMedium) * capMm;
  const gapCN = clamp(1.4, 0.05 * h, 3);
  const es = o.eventTitle ? clamp(pt(7), 0.07 * h, pt(10)) : 0;
  const top0 = pY + hb + clamp(1.8, 0.065 * h, 4.5);
  const bottom0 =
    h - pY - (o.eventTitle ? es * 1.25 + clamp(1.2, 0.04 * h, 2.5) : 0);
  const half = cw / 2;
  const gap = clamp(3, 0.06 * w, 6);
  const colR = pX + half + gap;
  const colW = half - gap;
  const numCap = capH(f.notch);
  const size = Math.max(
    1,
    Math.min((bottom0 - top0 - capHt - gapCN) / numCap, colW / o.numW),
  );
  const groupH = capHt + gapCN + numCap * size;
  const capTop = top0 + Math.max(0, (bottom0 - top0 - groupH) / 2);
  const capBase = capTop + capHt;
  const numBase = capBase + gapCN + numCap * size;
  const capInk = m === "contraste" ? ENCRE : INK_SOFT;
  await c.text(
    seat.row.table ? words.table : words.row,
    pX,
    capBase,
    capMm,
    f.textMedium,
    capInk,
  );
  await c.text(words.seat, colR, capBase, capMm, f.textMedium, capInk);
  await c.text(seat.row.name, pX - 0.03 * size, numBase, size, f.notch, ENCRE);
  await c.text(seat.label, colR - 0.03 * size, numBase, size, f.notch, ENCRE);
  c.rect(pX + half - 0.125, capTop, 0.25, numBase - capTop, {
    fill: m === "contraste" ? ENCRE : LINE_STRONG,
  });
  // pied, seulement avec le nom de l'événement : 7 points au moins, réduit plutôt que coupé ; un nom très long ne
  // descend pas sous 5 points (en vraie grandeur) et se termine alors par « … »
  if (o.eventTitle) {
    const sz = Math.min(
      es,
      Math.max(fitSize(o.eventTitle, f.text, cw, es), pt(5) / o.scale),
    );
    const title = ellipsize(o.eventTitle, { faces: [f.text], size: sz }, cw);
    await c.text(title, pX, h - pY - 0.25 * sz, sz, f.text, INK_SOFT);
  }
}

/* ---------- Feuilles ---------- */

/** Une seule grille de traits : un trait par bord commun à deux étiquettes, jamais deux pointillés côte à côte. */
function gridLines(format: SheetFormat): [number, number, number, number][] {
  const hz = new Map<string, [number, number][]>();
  const vt = new Map<string, [number, number][]>();
  const add = (
    map: Map<string, [number, number][]>,
    k: number,
    a: number,
    z: number,
  ) => {
    const key = k.toFixed(2);
    map.set(key, [...(map.get(key) ?? []), [a, z]]);
  };
  for (const s of sheetSlots(format)) {
    add(hz, s.y, s.x, s.x + s.width);
    add(hz, s.y + s.height, s.x, s.x + s.width);
    add(vt, s.x, s.y, s.y + s.height);
    add(vt, s.x + s.width, s.y, s.y + s.height);
  }
  const out: [number, number, number, number][] = [];
  for (const [map, horizontal] of [
    [hz, true],
    [vt, false],
  ] as const)
    for (const [key, segs] of map) {
      segs.sort((p, q) => p[0] - q[0]);
      let cur: [number, number] | null = null;
      const push = (s: [number, number]) =>
        out.push(
          horizontal ? [s[0], +key, s[1], +key] : [+key, s[0], +key, s[1]],
        );
      for (const [a, z] of segs) {
        if (cur && a <= cur[1] + 0.01) cur[1] = Math.max(cur[1], z);
        else {
          if (cur) push(cur);
          cur = [a, z];
        }
      }
      if (cur) push(cur);
    }
  return out;
}

/** Ce que porte une feuille, en mots : « Parterre, rangs A et B · Table 12 ». */
function sheetRows(seats: LabelSeat[], words: LabelWords) {
  const parts: { block: string; table: boolean; rows: string[] }[] = [];
  for (const g of rowGroups(seats)) {
    const last = parts[parts.length - 1];
    if (last && last.block === g.block && last.table === g.table) {
      if (!last.rows.includes(g.row)) last.rows.push(g.row);
    } else parts.push({ block: g.block, table: g.table, rows: [g.row] });
  }
  return parts
    .map((p) =>
      p.table
        ? words.sheetTables(p.rows)
        : words.sheetBlockRows(p.block, p.rows),
    )
    .join(`${NB}· `);
}

const rangeOf = (g: RowGroup, words: LabelWords) =>
  words.seats(g.first, g.last);

type LabelsInput = {
  seats: LabelSeat[];
  format: SheetFormat;
  model: LabelModel;
  brand: KitBrand | null;
  words: LabelWords;
  eventTitle: string | null;
};

function labelsCtx(o: LabelsInput, f: Faces): LabelCtx {
  const logo =
    o.brand?.logo && o.model !== "contraste" ? new Logo(o.brand.logo) : null;
  return {
    model: o.model,
    band: o.brand?.band ?? ENCRE,
    logo,
    logoMode: logo
      ? logoMode(
          logo.logo,
          o.model === "classique"
            ? "band"
            : o.model === "zone"
              ? "color"
              : "white",
        )
      : null,
    eventTitle: o.eventTitle,
    words: o.words,
    f,
    numW: o.seats.reduce(
      (m, s) =>
        Math.max(m, textW(s.row.name, f.notch, 1), textW(s.label, f.notch, 1)),
      0.01,
    ),
    ...inset(o.format),
    scale: 1,
  };
}

/** Une feuille d'étiquettes : repère de feuille, traits de coupe, étiquettes. */
async function drawSheet(
  c: Canvas,
  sheet: ReturnType<typeof paginate>[number],
  count: number,
  F: SheetFormat,
  ctx: LabelCtx,
) {
  const f = ctx.f;
  if (hasSheetMarker(F)) {
    // repère de feuille : « Feuille 1/5 · Parterre, rangs A et B », dans la marge du haut, à 5 mm au moins du bord
    // de la feuille ; réduit jusqu'à 6 points pour tenir, puis la liste des rangs se termine par « … »
    const x =
      F.marginLeft + Math.max(clamp(4.5, 0.075 * F.labelWidth, 8), ctx.minPX);
    const a = `${ctx.words.sheet} ${sheet.index}/${count}`;
    let b = `·${NB}${sheetRows(
      sheet.slots.map((s) => s.seat),
      ctx.words,
    )}`;
    const avail = 210 - 2 * x;
    const width = (size: number) =>
      textW(a + NB, f.textMedium, size) + textW(b, f.text, size);
    const { ascent, descent, unitsPerEm } = f.textMedium.font;
    const up = ascent / unitsPerEm;
    const down = -descent / unitsPerEm;
    const size = Math.max(
      pt(6),
      Math.min(
        pt(8),
        (pt(8) * avail) / width(pt(8)),
        (F.marginTop - 5.3) / (up + down),
      ),
    );
    if (width(size) > avail)
      b = ellipsize(
        b,
        { faces: [f.text], size },
        avail - textW(a + NB, f.textMedium, size),
      );
    const y = Math.min(
      Math.max(
        F.marginTop / 2 + (size * capH(f.textMedium)) / 2,
        5 + up * size,
      ),
      F.marginTop - 0.3 - down * size,
    );
    await c.text(a, x, y, size, f.textMedium, ENCRE);
    await c.text(
      b,
      x + textW(a + NB, f.textMedium, size),
      y,
      size,
      f.text,
      INK_SOFT,
    );
  }
  if (F.cutMarks)
    for (const [x1, y1, x2, y2] of gridLines(F))
      c.line(x1, y1, x2, y2, {
        stroke: INK_MUTE,
        width: 0.2,
        dash: [1.2, 1.2],
      });
  for (const { slot, seat } of sheet.slots) await drawLabel(c, slot, seat, ctx);
}

/** Étiquettes de place (RG-ETIQ-03 à 06), dans l'ordre de pose déjà calculé par le cœur. */
export async function buildLabelsPdf(o: LabelsInput & { title: string }) {
  const { pdf, f, page } = await setup(o.words, o.title);
  const ctx = labelsCtx(o, f);
  const sheets = paginate(o.seats, o.format);
  for (const sheet of sheets)
    await drawSheet(page(), sheet, sheets.length, o.format, ctx);
  return pdf.save();
}

/**
 * Aperçu de l'écran du kit : la première feuille, au dessin exact du PDF, en SVG (millimètres de la feuille A4). Sans
 * place, la grille seule, pour voir le format.
 */
export async function buildLabelsSvg(o: LabelsInput): Promise<string> {
  const doc = new SvgDoc();
  const c = new SvgCanvas(doc);
  const sheets = paginate(o.seats, o.format);
  const first = sheets[0];
  if (first)
    await drawSheet(
      c,
      first,
      sheets.length,
      o.format,
      labelsCtx(o, await faces()),
    );
  else
    for (const [x1, y1, x2, y2] of gridLines(o.format))
      c.line(x1, y1, x2, y2, {
        stroke: INK_MUTE,
        width: 0.2,
        dash: [1.2, 1.2],
      });
  return doc.svg();
}

/** Un bloc de texte centré dans un cadre ; null s'il n'y tient pas. */
type TextItem = {
  t: string;
  face: Face;
  size: number;
  ink: string;
  /** Espace au-dessus du paragraphe, après le précédent. */
  before: number;
};
function textBlock(w: number, h: number, items: TextItem[]) {
  const out: { l: string; adv: number; it: TextItem }[] = [];
  let total = 0;
  items.forEach((it, i) =>
    lines(it.t, it.face, it.size, w).forEach((l, k) => {
      const adv = out.length
        ? (k === 0 && i > 0 ? it.before : 0) + it.size * 1.4
        : capH(it.face) * it.size;
      total += adv;
      out.push({ l, adv, it });
    }),
  );
  const last = items[items.length - 1]!;
  if (
    total + 0.3 * last.size > h ||
    out.some(({ l, it }) => textW(l, it.face, it.size) > w + 0.01)
  )
    return null;
  return { out, total };
}
async function drawBlock(
  c: Canvas,
  x0: number,
  y0: number,
  h: number,
  b: NonNullable<ReturnType<typeof textBlock>>,
) {
  let y = y0 + (h - b.total) / 2;
  for (const { l, adv, it } of b.out) {
    y += adv;
    await c.text(l, x0, y, it.size, it.face, it.ink);
  }
}

/** Page test d'alignement : les contours des étiquettes, à imprimer sur papier normal et à superposer à une planche. */
export async function buildTestPagePdf(
  format: SheetFormat,
  words: LabelWords,
  formatName: string,
) {
  const { pdf, f, page } = await setup(words, words.testTitle);
  const c = page();
  const slots = sheetSlots(format);
  for (const [x1, y1, x2, y2] of gridLines(format))
    c.line(x1, y1, x2, y2, { stroke: INK_MUTE, width: 0.3, dash: [2, 1.5] });
  // le titre et le format dans le cadre 1, la consigne dans le cadre 2 : aucun texte sur un trait, ni à moins de 5 mm
  // du bord de la feuille
  const name = formatName.replace(/ (?=×)|(?<=×) | (?=mm\b)/g, NB);
  const pad = Math.min(5, format.labelWidth * 0.08);
  const frame = (i: number) => {
    const s = slots[i]!;
    const l = Math.max(pad, 5 - s.x);
    const r = Math.max(pad, 5 - (210 - s.x - s.width));
    const t = Math.max(pad, 5 - s.y);
    const b = Math.max(pad, 5 - (297 - s.y - s.height));
    return { x: s.x + l, y: s.y + t, w: s.width - l - r, h: s.height - t - b };
  };
  const title = (k: number): TextItem[] => [
    {
      t: words.testTitle,
      face: f.headline,
      size: pt(13) * k,
      ink: ENCRE,
      before: 0,
    },
    { t: name, face: f.textMedium, size: pt(8.5) * k, ink: ENCRE, before: 1.4 },
  ];
  const help = (k: number): TextItem[] => [
    {
      t: words.testHelp,
      face: f.text,
      size: pt(8.5) * k,
      ink: INK_SOFT,
      before: 0,
    },
    {
      t: words.testEdge,
      face: f.text,
      size: pt(8.5) * k,
      ink: INK_SOFT,
      before: 1.4,
    },
  ];
  const SCALES = [1, 0.92, 0.85, 0.78, 0.72, 0.66, 0.6];
  const f1 = frame(0);
  const f2 = slots.length > 1 ? frame(1) : null;
  let one: ReturnType<typeof textBlock> = null;
  let two: ReturnType<typeof textBlock> = null;
  for (const k of SCALES) {
    if (f2) {
      one = textBlock(f1.w, f1.h, title(k));
      two = textBlock(f2.w, f2.h, help(k));
    } else one = textBlock(f1.w, f1.h, [...title(k), ...help(k)]); // une seule étiquette par feuille : tout dans son cadre
    if (one && (two || !f2)) break;
  }
  // des cadres trop petits (grille personnalisée) : tout le texte au-dessus de la grille, s'il tient dans la marge
  let above: ReturnType<typeof textBlock> = null;
  const ax = Math.max(format.marginLeft, 5);
  if (!one || (f2 && !two))
    for (const k of SCALES) {
      above = textBlock(210 - 2 * ax, format.marginTop - 6.5, [
        ...title(k),
        ...help(k),
      ]);
      if (above) break;
    }
  const number = (i: number) =>
    c.text(
      String(i + 1),
      slots[i]!.x + format.labelWidth / 2,
      slots[i]!.y + format.labelHeight / 2 + (capH(f.textMedium) * pt(12)) / 2,
      pt(12),
      f.textMedium,
      INK_SOFT,
      "middle",
    );
  if (above) {
    await drawBlock(c, ax, 5, format.marginTop - 6.5, above);
    for (let i = 0; i < slots.length; i++) await number(i);
    return pdf.save();
  }
  // sinon, un cadre trop petit pour son texte garde son numéro
  if (one) await drawBlock(c, f1.x, f1.y, f1.h, one);
  else await number(0);
  if (f2) {
    if (two) await drawBlock(c, f2.x, f2.y, f2.h, two);
    else await number(1);
  }
  for (let i = 2; i < slots.length; i++) await number(i);
  return pdf.save();
}

/* ---------- Guide de pose (A4, millimètres) ---------- */

const GM = 18;
/** Fond qui porte le plan de pose : le gris clair de la charte. */
const GROUND = SURFACE;

type Guide = {
  f: Faces;
  words: LabelWords;
  logo: Logo | null;
  logoMode: LogoMode | null;
  subtitle: string;
};

/** Le logo sur le blanc d'une page du guide, de `maxH` mm de haut et `maxW` de large au plus ; sa largeur. */
function guideLogoW(g: Guide, maxH: number, maxW: number) {
  return g.logo && g.logoMode ? Math.min(maxH * g.logo.ratio, maxW) : 0;
}
async function guideLogo(
  c: Canvas,
  g: Guide,
  x: number,
  y: number,
  lw: number,
) {
  if (!g.logo || !g.logoMode || !lw) return;
  const lh = lw / g.logo.ratio;
  await g.logo.draw(c, g.logoMode, x, y, lw, lh, lw, 0.2 * lh);
}

async function guideHeader(c: Canvas, g: Guide, title: string) {
  const lw = guideLogoW(g, 12, 46);
  const room = 174 - (lw ? lw + 6 : 0);
  await c.text(
    title,
    GM,
    30,
    fitSize(title, g.f.headline, room, pt(24)),
    g.f.headline,
    ENCRE,
  );
  const sub = fitSize(g.subtitle, g.f.text, room, pt(10));
  const subSize = Math.max(pt(7), sub);
  await c.text(
    ellipsize(g.subtitle, { faces: [g.f.text], size: subSize }, room),
    GM,
    38,
    subSize,
    g.f.text,
    INK_SOFT,
  );
  await guideLogo(c, g, 210 - GM - lw, 20, lw);
  c.rect(GM, 45, 210 - 2 * GM, 0.25, { fill: LINE });
}

async function stepChip(c: Canvas, g: Guide, i: number, x: number, y: number) {
  c.rect(x, y, 8, 8, { fill: SURFACE_2, r: 2.6 });
  await c.text(
    String(i),
    x + 4,
    y + 4 + (capH(g.f.textMedium) * pt(11)) / 2,
    pt(11),
    g.f.textMedium,
    ENCRE,
    "middle",
  );
}

type Plan = {
  seats: LabelSeat[];
  focus: { x: number; y: number } | null;
};

/** Plan de pose en petit : les places à leurs vraies positions, la scène, et au besoin les rangs et les tables. */
async function miniPlan(
  c: Canvas,
  g: Guide,
  plan: Plan,
  box: { x: number; y: number; w: number; h: number },
  o: {
    highlight?: Set<string>;
    color?: string;
    names?: boolean;
    ground?: string;
    stage?: number;
  },
) {
  const placed = plan.seats.filter((s) => s.x !== null && s.y !== null);
  if (!placed.length) return;
  const xs = placed.map((s) => s.x!).concat(plan.focus ? [plan.focus.x] : []);
  const ys = placed.map((s) => s.y!).concat(plan.focus ? [plan.focus.y] : []);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const spanX = Math.max(1, Math.max(...xs) - minX);
  const spanY = Math.max(1, Math.max(...ys) - minY);
  const k = Math.min(box.w / spanX, box.h / spanY);
  const ox = box.x + (box.w - spanX * k) / 2;
  const oy = box.y + (box.h - spanY * k) / 2;
  const px = (v: number) => ox + (v - minX) * k;
  const py = (v: number) => oy + (v - minY) * k;
  const r = Math.max(0.55, Math.min(1.3, k * 5));
  for (const s of placed) {
    if (o.highlight) {
      c.circle(px(s.x!), py(s.y!), r, {
        fill: o.highlight.has(s.id) ? o.color! : LINE_STRONG,
      });
      continue;
    }
    // une pastille trop pâle pour le fond (un jaune) prend un liseré plus foncé de sa teinte
    const edge = edgeOn(s.category.color, o.ground ?? WHITE);
    c.circle(px(s.x!), py(s.y!), edge ? r - 0.15 : r, {
      fill: s.category.color,
      ...(edge ? { stroke: edge, width: 0.3 } : {}),
    });
  }
  if (plan.focus) {
    const st = Math.max(pt(7), o.stage ?? pt(8));
    const stw = textW(g.words.stage, g.f.textMedium, st) + st * 1.6;
    const sth = st * 1.9;
    const fx = px(plan.focus.x);
    const fy = py(plan.focus.y);
    c.rect(fx - stw / 2, fy - sth / 2, stw, sth, { fill: ENCRE, r: sth / 2 });
    await c.text(
      g.words.stage,
      fx,
      fy + (capH(g.f.textMedium) * st) / 2,
      st,
      g.f.textMedium,
      WHITE,
      "middle",
    );
  }
  if (!o.names) return;
  const lab = pt(7);
  const lc = (capH(g.f.textMedium) * lab) / 2;
  const groups = new Map<string, LabelSeat[]>();
  for (const s of placed) {
    const key = `${s.block.name}\u0000${s.row.name}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  for (const seats of groups.values()) {
    const cx = px(seats.reduce((a, s) => a + s.x!, 0) / seats.length);
    const cy = py(seats.reduce((a, s) => a + s.y!, 0) / seats.length);
    const first = seats[0]!;
    if (first.row.table) {
      // le numéro de la table en son centre, et le numéro de sa première place devant elle : on sait par où commencer
      await c.text(
        first.row.name,
        cx,
        cy + lc,
        lab,
        g.f.textMedium,
        ENCRE,
        "middle",
      );
      const dx = px(first.x!) - cx;
      const dy = py(first.y!) - cy;
      const d = Math.hypot(dx, dy) || 1;
      await c.text(
        first.label,
        px(first.x!) + (dx / d) * (r + 1.8),
        py(first.y!) + (dy / d) * (r + 1.8) + lc,
        lab,
        g.f.textMedium,
        INK_SOFT,
        "middle",
      );
      continue;
    }
    // la lettre du rang devant sa première place, du côté où le rang commence
    let dx = px(first.x!) - cx;
    let dy = py(first.y!) - cy;
    const d = Math.hypot(dx, dy);
    if (seats.length < 2 || d < 0.01) [dx, dy] = [-1, 0];
    else [dx, dy] = [dx / d, dy / d];
    const tx = px(first.x!) + dx * (r + 1.6);
    const ty = py(first.y!) + dy * (r + 1.6);
    const anchor: Anchor =
      Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? "end" : "start") : "middle";
    const yOff = anchor === "middle" ? (dy > 0 ? 2 * lc : 0) : lc;
    await c.text(
      first.row.name,
      tx,
      ty + yOff,
      lab,
      g.f.textMedium,
      INK_SOFT,
      anchor,
    );
  }
}

/** Guide de pose (RG-ETIQ-06 et 07) : démarrage, plan de pose et chaises par rang, feuille de route, panneaux. */
export async function buildGuidePdf(o: {
  seats: LabelSeat[];
  format: SheetFormat;
  brand: KitBrand | null;
  words: LabelWords;
  /** Nom de l'événement. */
  title: string;
  focus: { x: number; y: number } | null;
  zones: Zone[];
  zoneShape: "rond" | "rectangle";
}) {
  const w = o.words;
  const { pdf, f, page } = await setup(w, `${w.guideTitle} · ${o.title}`);
  const logo = o.brand?.logo ? new Logo(o.brand.logo) : null;
  const g: Guide = {
    f,
    words: w,
    logo,
    logoMode: logo ? logoMode(logo.logo, "white") : null,
    subtitle: o.brand ? `${o.title} · ${o.brand.name}` : o.title,
  };
  const band = o.brand?.band ?? ENCRE;
  const sheets = paginate(o.seats, o.format);
  const counts = chairCounts(o.seats);
  const plan: Plan = { seats: o.seats, focus: o.focus };
  const placed = o.seats.some((s) => s.x !== null && s.y !== null);

  // 1. démarrage : le résumé, les trois étapes dans l'ordre des gestes (la page test d'abord), le conseil pour le sol
  let c = page();
  await guideHeader(c, g, w.guideTitle);
  let y = 60;
  for (const l of lines(
    w.summary(o.seats.length, sheets.length, counts.total),
    f.headline,
    pt(16),
    174,
  )) {
    await c.text(l, GM, y, pt(16), f.headline, ENCRE);
    y += pt(16) * 1.3;
  }
  y += 8;
  for (const [i, t] of [w.stepTest, w.stepPrint, w.stepOrder].entries()) {
    await stepChip(c, g, i + 1, GM, y - 5.4);
    const ls = lines(t, f.text, pt(11), 174 - 13);
    for (const [k, l] of ls.entries())
      await c.text(l, GM + 13, y + k * pt(11) * 1.45, pt(11), f.text, ENCRE);
    y += Math.max(8, ls.length * pt(11) * 1.45) + 6;
  }
  y += 2;
  const adv = lines(w.floorAdvice, f.text, pt(10), 174 - 12);
  c.rect(GM, y, 174, 12 + (adv.length - 1) * pt(10) * 1.45 + 2, {
    fill: SURFACE,
    r: 4,
  });
  for (const [k, l] of adv.entries())
    await c.text(
      l,
      GM + 6,
      y + 8 + k * pt(10) * 1.45,
      pt(10),
      f.text,
      INK_SOFT,
    );

  // 2. plan de pose, avec la lettre de chaque rang, le numéro de chaque table et sa place 1, puis les chaises par rang ;
  // une salle sans plan commence directement par les chaises par rang
  c = page();
  await guideHeader(c, g, placed ? w.placementTitle : w.checklistTitle);
  y = 54;
  if (placed) {
    c.rect(GM, 54, 174, 100, { fill: GROUND, r: 4 });
    await miniPlan(
      c,
      g,
      plan,
      { x: GM + 10, y: 60, w: 154, h: 88 },
      {
        names: true,
        ground: GROUND,
      },
    );
    // légende des catégories du plan
    const cats = new Map<string, string>();
    for (const s of o.seats)
      if (!cats.has(s.category.name))
        cats.set(s.category.name, s.category.color);
    let lx = GM;
    let ly = 163;
    for (const [name, color] of cats) {
      const tw = textW(name, f.text, pt(9));
      if (lx > GM && lx + 4 + tw > 210 - GM) {
        lx = GM;
        ly += 6;
      }
      const e = edgeOn(color, WHITE);
      c.circle(lx + 1.3, ly, e ? 1.15 : 1.3, {
        fill: color,
        ...(e ? { stroke: e, width: 0.3 } : {}),
      });
      await c.text(
        name,
        lx + 4,
        ly + (capH(f.text) * pt(9)) / 2,
        pt(9),
        f.text,
        INK_SOFT,
      );
      lx += 4 + tw + 8;
    }
    y = ly + 19;
  }
  const colB = GM + 9;
  const colR = GM + 70;
  const colN = 210 - GM;
  const hs = pt(9);
  const rs = pt(10);
  const heads = async (title: boolean) => {
    if (title) {
      await c.text(w.checklistTitle, GM, y, pt(15), f.headline, ENCRE);
      y += 8;
    }
    const hy = y + 4 + (capH(f.textMedium) * hs) / 2;
    await c.text(w.block, colB, hy, hs, f.textMedium, INK_SOFT);
    await c.text(w.row, colR, hy, hs, f.textMedium, INK_SOFT);
    await c.text(w.chairsColumn, colN, hy, hs, f.textMedium, INK_SOFT, "end");
    y += 8;
    c.rect(GM, y - 0.125, 174, 0.25, { fill: LINE });
  };
  await heads(placed);
  const BOTTOM = 297 - GM;
  for (const r of counts.rows) {
    if (y + 7.2 > BOTTOM) {
      // la liste continue sur une autre page, qui porte son titre
      c = page();
      await guideHeader(c, g, w.checklistTitle);
      y = 54;
      await heads(false);
    }
    const mid = y + 3.6;
    const base = mid + (capH(f.text) * rs) / 2;
    // case à cocher : contour à 3,65:1, visible même en mode économie d'encre
    c.rect(GM + 0.2, mid - 1.9, 3.8, 3.8, {
      stroke: INK_MUTE,
      width: 0.35,
      r: 1,
    });
    await c.text(
      r.block,
      colB,
      base,
      fitSize(r.block, f.text, colR - colB - 4, rs),
      f.text,
      ENCRE,
    );
    const rowName = r.table ? w.tableNamed(r.row) : r.row;
    const count = String(r.chairs);
    await c.text(
      rowName,
      colR,
      base,
      fitSize(rowName, f.text, colN - colR - textW(count, f.text, rs) - 6, rs),
      f.text,
      ENCRE,
    );
    await c.text(count, colN, base, rs, f.text, ENCRE, "end");
    y += 7.2;
    c.rect(GM, y - 0.125, 174, 0.25, { fill: LINE });
  }
  if (y + 10 > 297 - 12) {
    c = page();
    await guideHeader(c, g, w.checklistTitle);
    y = 54;
  }
  const ts = pt(11);
  const tb = y + 5 + (capH(f.textMedium) * ts) / 2;
  await c.text(w.total, colB, tb, ts, f.textMedium, ENCRE);
  await c.text(
    w.chairsCount(counts.total),
    colN,
    tb,
    ts,
    f.textMedium,
    ENCRE,
    "end",
  );

  // 3. feuille de route : chaque feuille d'étiquettes, ses rangs et ses places, surlignés sur le plan (6 par page ;
  // sans plan, des cartes plus basses, 8 par page)
  const cw = (174 - 6) / 2;
  const ch = placed ? 72 : 50;
  const perPage = placed ? 6 : 8;
  for (const [i, sheet] of sheets.entries()) {
    if (i % perPage === 0) {
      c = page();
      await guideHeader(c, g, w.roadmapTitle);
    }
    const cx = GM + (i % 2) * (cw + 6);
    const cy = 54 + Math.floor((i % perPage) / 2) * (ch + 6);
    c.rect(cx + 0.125, cy + 0.125, cw - 0.25, ch - 0.25, {
      stroke: LINE,
      width: 0.25,
      r: 4,
    });
    await c.text(
      `${w.sheet} ${sheet.index}`,
      cx + 6,
      cy + 12,
      pt(15),
      f.headline,
      ENCRE,
    );
    // un rang par ligne avec ses places (« Parterre, rang A : places 1 à 12 », « Table 12 : places 1 à 4 ») ; au-delà
    // de trois rangs, les rangs en une phrase : le plan montre le reste ; un texte plus long que la carte finit par « … »
    const seats = sheet.slots.map((s) => s.seat);
    const groups = rowGroups(seats);
    const texts =
      groups.length <= 3
        ? groups.map((gr) =>
            gr.table
              ? w.tableSeats(gr.row, rangeOf(gr, w))
              : w.rowSeats(gr.block, gr.row, rangeOf(gr, w)),
          )
        : [sheetRows(seats, w)];
    let ty = cy + 19.5;
    const lh = pt(9) * 1.45;
    let all = texts.flatMap((t) => lines(t, f.text, pt(9), cw - 12));
    const most = Math.floor((ch - 24.5) / lh) + 1;
    if (all.length > most)
      all = [
        ...all.slice(0, most - 1),
        ellipsize(
          `${all[most - 1]} ${all[most]}`,
          { faces: [f.text], size: pt(9) },
          cw - 12,
        ),
      ];
    for (const l of all) {
      await c.text(l, cx + 6, ty, pt(9), f.text, INK_SOFT);
      ty += lh;
    }
    const planTop = Math.max(cy + 36, ty + 2);
    if (placed && cy + ch - 6 - planTop >= 8)
      await miniPlan(
        c,
        g,
        plan,
        { x: cx + 6, y: planTop, w: cw - 12, h: cy + ch - 6 - planTop },
        {
          highlight: new Set(seats.map((s) => s.id)),
          color: band,
          stage: pt(7),
        },
      );
  }

  // 4. panneaux de rang : deux par feuille A4, à poser au bout de chaque rang
  for (const [i, r] of counts.rows.entries()) {
    if (i % 2 === 0) {
      c = page();
      c.line(8, 148.5, 202, 148.5, {
        stroke: INK_MUTE,
        width: 0.25,
        dash: [2, 2],
      });
    }
    const y0 = (i % 2) * 148.5;
    await c.text(
      r.table ? w.table : w.row,
      GM,
      y0 + 34,
      pt(28),
      f.textMedium,
      INK_SOFT,
    );
    const size = Math.min(
      70 / capH(f.notch),
      fitSize(r.row, f.notch, 174, 999),
    );
    await c.text(r.row, GM - 0.06 * size, y0 + 112, size, f.notch, ENCRE);
    const lw = guideLogoW(g, 12, 46);
    const line = `${r.block}, ${rangeOf(r, w)}`;
    await c.text(
      line,
      GM,
      y0 + 128,
      fitSize(line, f.text, 174 - (lw ? lw + 6 : 0), pt(16)),
      f.text,
      INK_SOFT,
    );
    if (lw) await guideLogo(c, g, 210 - GM - lw, y0 + 128 - 12 + 1, lw);
  }

  // 5. panneaux de zone : une feuille A4 par bloc, ronde ou rectangulaire, à la couleur de la zone ; affichés au
  // public, ils ne portent que ce qui sert au public (le conseil pour le sol reste dans le guide)
  const zoneLogo = logo ? logoMode(logo.logo, "color") : null;
  for (const zone of o.zones) {
    c = page();
    const z = zoneFill(zone.color ?? ENCRE);
    if (o.zoneShape === "rond")
      c.circle(105, 148.5, 84, { fill: z.background });
    else c.rect(GM, 48.5, 174, 200, { fill: z.background, r: 12 });
    const cy = 148.5;
    await c.text(w.zone, 105, cy - 22, pt(18), f.textMedium, z.ink, "middle");
    const size = fitSize(zone.name, f.headlineMedium, 128, pt(64));
    await c.text(
      zone.name,
      105,
      cy + (capH(f.headlineMedium) * size) / 2,
      size,
      f.headlineMedium,
      z.ink,
      "middle",
    );
    if (logo && zoneLogo) {
      const chH = 16;
      const lw = Math.min(chH * 0.66 * logo.ratio, 60);
      const chW = lw + chH * 0.3;
      await logo.draw(
        c,
        zoneLogo,
        105 - chW / 2,
        cy + 22,
        chW,
        chH,
        lw,
        chH * 0.24,
      );
    }
  }
  return pdf.save();
}
