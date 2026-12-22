import "server-only";
import fontkit, { type Glyph } from "@pdf-lib/fontkit";
import {
  LineCapStyle,
  PDFDocument,
  PDFHexString,
  PDFOperator,
  PDFOperatorNames,
  StandardFonts,
  beginText,
  endText,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  setCharacterSpacing,
  setFillingRgbColor,
  setFontAndSize,
  setGraphicsState,
  setTextMatrix,
  type PDFFont,
  type PDFImage,
  type PDFName,
  type PDFPage,
} from "pdf-lib";
import QRCode from "qrcode";
import type { Locale } from "@evoly/i18n";
import {
  bandLayers,
  legibleUntil,
  paintImage,
  RING_PATH,
  squircle,
  VOID_ICON,
} from "./ticketDesign/art";
import {
  DANGER_DEEP,
  ENCRE,
  INK_SOFT,
  LINE,
  ROSE,
  SURFACE,
  WHITE,
  gray,
  grayColors,
  rgbOf,
  ticketColors,
  type TicketColors,
} from "./ticketDesign/colors";
import { ticketCopy, type VoidReason } from "./ticketDesign/copy";
import { ticketDayMonth, ticketTime, ticketWhen } from "./ticketDesign/format";
import { eyebrow, groupCode, seatLong } from "./ticketDesign/model";
import { opaqueChip } from "./wallet/images";
import {
  baselineIn,
  ellipsize,
  eventFontFile,
  loadFace,
  measure,
  shape,
  stackFace,
  wrap,
  type Face,
  type TextStyle,
} from "./ticketDesign/text";

/**
 * Billets en PDF (section 9.12), dans la nouvelle charte : maquette `UIUX/billets-wallet.html`, validée le 22 décembre
 * 2026, reproduite au pixel. La page est dessinée en pixels de la maquette (A4 de 794 × 1123 px, 1 px = 0,75 pt) : un
 * bandeau aux couleurs de l'événement (pastille, nom, jour en grand), les champs, le QR code, les informations, le pied.
 */

export interface TicketsPdfPage {
  kind: "ticket" | "options";
  code: string;
  shortCode: string;
  /** Tarif et prix : « Normal · 22,00 € ». */
  type?: string | null;
  /** Billet gratuit : pas de ligne sur le remboursement. */
  free?: boolean;
  /** Options à retirer : « 2 × Boisson, 1 × Vestiaire ». */
  options?: string | null;
  holder: string | null;
  seat?: { row: string; label: string } | null;
  table?: string | null;
  /** Billet qui ne vaut plus : sa raison (celle du scanner). */
  void?: VoidReason | null;
  /** Billet i sur n. */
  index?: [number, number] | null;
}

export interface TicketsPdfInput {
  locale: Locale;
  brand: {
    /** Nom affiché de la marque, sinon de l'organisation. */
    name: string;
    /** Couleur de l'événement, sinon de la marque ; null : le thème d'Evoly. */
    color: string | null;
    accent: string | null;
    /**
     * Logo de la marque en PNG, sur sa pastille blanche (chip) ou à même la couleur (logo blanc) ; un logo opaque
     * devient lui-même la pastille, son fond prolongé (opaque).
     */
    logo: {
      png: Uint8Array;
      width: number;
      height: number;
      chip: boolean;
      opaque?: boolean;
    } | null;
    initial: string | null;
    /** Sans marque : l'anneau d'Evoly dans la pastille (RG-BRD-03). */
    evoly: boolean;
    /** Police du nom de l'événement (réglage de l'événement, sinon de la marque). */
    headingFont?: string | null;
    poweredBy: boolean;
    contact?: string | null;
  };
  event: {
    title: string;
    startsAt: Date;
    timezone: string;
    doorsOpenAt?: Date | null;
    /** Lieu court : « Salle des fêtes, Namur ». */
    venue: string | null;
    /** Adresse complète, si elle dit plus que le lieu. */
    address: string | null;
    /** Conditions de remboursement (billets payants). */
    refund: string | null;
  };
  reference: string;
  pages: TicketsPdfPage[];
}

const A4: [number, number] = [595.28, 841.89];
/** Points par pixel de la maquette : 0,75, comme le navigateur (96 px pour 72 pt). */
const K = 0.75;
const X = (px: number) => px * K;
const Y = (px: number) => A4[1] - px * K;
const PAGE_W = 794;
const PAGE_H = 1123;
const SIDE = 56;
const INNER = PAGE_W - SIDE * 2;
/** Hauteurs de ligne au 1/64 de pixel, comme le navigateur. */
const lu = (v: number) => Math.floor(v * 64) / 64;
const LH = {
  row: lu(22.4),
  eyebrow: lu(20.8),
  day: lu(84 * 0.78),
  label: lu(18.2),
  value: lu(22.95),
  note: lu(19.6),
  code: lu(25.2),
  voidTitle: lu(27.5),
  dd: lu(18.85),
  foot: lu(16.8),
};
/** Pied : 24 + 16,8 + 34 px, posé en bas de la page. */
const FOOT_H = 24 + LH.foot + 34;

type TextOp = {
  t: "text";
  text: string;
  style: TextStyle;
  x: number;
  top: number;
  lh: number;
  color: string;
  opacity?: number;
};
type Op =
  | TextOp
  | { t: "fill"; d: string; color: string }
  | { t: "rect"; x: number; y: number; w: number; h: number; color: string }
  | { t: "ring"; x: number; y: number; size: number; color: string }
  | {
      t: "logo";
      x: number;
      y: number;
      w: number;
      h: number;
      /** Logo opaque : la pastille faite de son image, ses marges et son rayon en px de la maquette. */
      chip?: { x: number; y: number; r: number };
    }
  | { t: "band"; h: number }
  | { t: "qr"; x: number; y: number; size: number; code: string }
  | { t: "voidIcon"; x: number; y: number };

/** Réglages de la page ; les suivants servent si le contenu ne tient pas (le dernier coupe les textes à deux lignes). */
interface Fit {
  qr: number;
  head: number;
  gapQr: number;
  gapInfo: number;
  bandBottom: number;
  clamp: number | undefined;
}
const FITS: Fit[] = [
  {
    qr: 252,
    head: 52,
    gapQr: 30,
    gapInfo: 30,
    bandBottom: 40,
    clamp: undefined,
  },
  // `.is-serre` de la maquette
  {
    qr: 216,
    head: 36,
    gapQr: 22,
    gapInfo: 22,
    bandBottom: 32,
    clamp: undefined,
  },
  {
    qr: 196,
    head: 36,
    gapQr: 22,
    gapInfo: 22,
    bandBottom: 32,
    clamp: undefined,
  },
  { qr: 180, head: 36, gapQr: 22, gapInfo: 22, bandBottom: 32, clamp: 2 },
];

interface Faces {
  headline: Face;
  headlineMedium: Face;
  text: Face;
  textMedium: Face;
  notch: Face;
  event: Face | null;
}

const style = (
  face: Face,
  size: number,
  more: Partial<TextStyle> = {},
): TextStyle => ({ faces: [face], size, ...more });

function planPage(
  o: TicketsPdfInput,
  p: TicketsPdfPage,
  f: Faces,
  fit: Fit,
): { ops: Op[]; bottom: number } {
  const c = ticketCopy(o.locale);
  const valid = !p.void;
  const base = ticketColors(o.brand.color, o.brand.accent);
  const col: TicketColors = valid ? base : grayColors(base);
  const ops: Op[] = [];
  const text = (
    s: string,
    st: TextStyle,
    x: number,
    top: number,
    lh: number,
    color: string,
    opacity?: number,
  ) => ops.push({ t: "text", text: s, style: st, x, top, lh, color, opacity });

  // ---------- Bandeau ----------
  const band = { t: "band" as const, h: 0 };
  ops.push(band);
  const top = 44;
  const logo = o.brand.logo;
  const rowH = logo ? 48 : 36;
  let chipW = 0;
  if (logo) {
    const aspect = logo.width / logo.height;
    const lw = Math.min(340, 34 * aspect);
    const lh = lw / aspect;
    chipW = lw + 24;
    if (logo.opaque)
      // un logo opaque devient la pastille : son fond prolongé jusqu'aux bords, sans cadre blanc autour
      ops.push({
        t: "logo",
        x: SIDE,
        y: top,
        w: chipW,
        h: 48,
        chip: { x: 12, y: (48 - lh) / 2, r: 12 },
      });
    else {
      if (logo.chip)
        ops.push({
          t: "fill",
          d: squircle(SIDE, top, chipW, 48, 12),
          color: WHITE,
        });
      ops.push({
        t: "logo",
        x: logo.chip ? SIDE + 12 : SIDE,
        y: top + (48 - lh) / 2,
        w: lw,
        h: lh,
      });
    }
  } else if (o.brand.evoly || o.brand.initial) {
    chipW = 36;
    ops.push({ t: "fill", d: squircle(SIDE, top, 36, 36, 10), color: WHITE });
    if (o.brand.evoly)
      ops.push({
        t: "ring",
        x: SIDE + 7,
        y: top + 7,
        size: 22,
        color: valid ? ROSE : gray(ROSE),
      });
    else {
      const st = style(f.headlineMedium, 19);
      const w = measure(o.brand.initial!, st);
      text(
        o.brand.initial!,
        st,
        SIDE + (36 - w) / 2,
        top + 8.5,
        19,
        col.chipInk,
      );
    }
  }
  let brandName: TextOp | null = null;
  if (!logo) {
    const st = style(f.textMedium, 16);
    const x = chipW ? SIDE + chipW + 12 : SIDE;
    brandName = {
      t: "text",
      text: o.brand.name,
      style: st,
      x,
      top: top + (rowH - LH.row) / 2,
      lh: LH.row,
      color: col.text,
    };
    ops.push(brandName);
  }

  const headTop = top + rowH + fit.head;
  const { day, month } = ticketDayMonth(
    o.event.startsAt,
    o.event.timezone,
    o.locale,
  );
  const dayStyle = style(f.notch, 84, { letterSpacing: -4.2 });
  const monthStyle = style(f.text, 16);
  const dayW = measure(day, dayStyle);
  const monthW = measure(month, monthStyle);
  const dayBlockH = LH.day + 10 + LH.row;
  const nameW = INNER - 32 - Math.max(dayW, monthW);
  const nameFaces = f.event ? [f.event, f.headline] : [f.headline];
  const nameStyle = (size: number): TextStyle => ({
    faces: nameFaces,
    size,
    letterSpacing: -0.02 * size,
  });
  // comme la maquette : le nom garde ses mots, la police baisse jusqu'à 34 px, puis trois lignes au plus
  let size = 46;
  while (
    size > 34 &&
    wrap(o.event.title, nameStyle(size), nameW, { anywhere: true }).length > 2
  )
    size -= 2;
  const maxLines =
    wrap(o.event.title, nameStyle(size), nameW, { anywhere: true }).length > 2
      ? 3
      : 2;
  const nameLines = wrap(o.event.title, nameStyle(size), nameW, {
    anywhere: true,
    balance: true,
    maxLines,
  });
  const eyebrowStyle = style(f.textMedium, 16);
  const eyebrowLines = wrap(eyebrow(p, o.locale), eyebrowStyle, nameW);
  const nameLh = lu(size * 1.04);
  const nameBlockH =
    eyebrowLines.length * LH.eyebrow + 10 + nameLines.length * nameLh;
  const headH = Math.max(100, dayBlockH, nameBlockH);
  let y = headTop + headH - nameBlockH;
  for (const l of eyebrowLines) {
    text(l, eyebrowStyle, SIDE, y, LH.eyebrow, col.label, col.labelOpacity);
    y += LH.eyebrow;
  }
  y += 10;
  for (const l of nameLines) {
    text(l, nameStyle(size), SIDE, y, nameLh, col.text);
    y += nameLh;
  }
  const dayTop = headTop + headH - dayBlockH;
  text(day, dayStyle, PAGE_W - SIDE - dayW, dayTop, LH.day, col.day);
  text(
    month,
    monthStyle,
    PAGE_W - SIDE - monthW,
    dayTop + LH.day + 10,
    LH.row,
    col.label,
    col.labelOpacity,
  );
  band.h = headTop + headH + fit.bandBottom;
  // le nom de la marque s'arrête avant la partie de la lueur où il passerait sous 4,5:1 (RG-BRD-01) ; il est en
  // entier au pied
  if (brandName)
    brandName.text = ellipsize(
      o.brand.name,
      brandName.style,
      legibleUntil(
        PAGE_W,
        band.h,
        bandLayers(base),
        col.text,
        brandName.x,
        PAGE_W - SIDE,
        brandName.top,
        brandName.top + brandName.lh,
        !valid,
      ) - brandName.x,
    );

  // ---------- Champs ----------
  const doors = o.event.doorsOpenAt
    ? c.doorsAt(ticketTime(o.event.doorsOpenAt, o.event.timezone, o.locale))
    : null;
  const when = ticketWhen(o.event.startsAt, o.event.timezone, o.locale);
  interface Field {
    label: string;
    value: string;
    note?: string | null;
    wide?: boolean;
  }
  const fields: Field[] = (
    p.kind === "options"
      ? [
          { label: c.options, value: p.options ?? "", wide: true },
          { label: c.date, value: when, note: doors },
          { label: c.inNameOf, value: p.holder ?? "" },
        ]
      : [
          { label: c.date, value: when, note: doors },
          { label: c.venue, value: o.event.venue ?? "" },
          { label: c.type, value: p.type ?? "" },
          { label: c.holder, value: p.holder ?? "" },
          { label: c.seat, value: p.seat ? seatLong(p.seat, o.locale) : "" },
          { label: c.table, value: p.table ?? "" },
        ]
  ).filter((x) => x.value);
  const colW = [(INNER - 40) * (1.15 / 2), (INNER - 40) * (0.85 / 2)];
  const colX = [SIDE, SIDE + colW[0]! + 40];
  const labelStyle = style(f.text, 13);
  const valueStyle = style(f.textMedium, 17);
  const noteStyle = style(f.text, 14);
  const rows: { field: Field; x: number; w: number }[][] = [];
  let cell = 0;
  for (const field of fields) {
    if (field.wide || cell === 0) rows.push([]);
    const row = rows.at(-1)!;
    if (field.wide) {
      row.push({ field, x: SIDE, w: INNER });
      cell = 0;
      continue;
    }
    row.push({ field, x: colX[cell]!, w: colW[cell]! });
    cell = cell === 0 ? 1 : 0;
  }
  y = band.h + 34;
  rows.forEach((row, ri) => {
    let rowH = 0;
    for (const { field, x, w } of row) {
      let fy = y;
      text(field.label, labelStyle, x, fy, LH.label, INK_SOFT);
      fy += LH.label + 3;
      for (const l of wrap(field.value, valueStyle, w, {
        anywhere: true,
        maxLines: fit.clamp,
      })) {
        text(l, valueStyle, x, fy, LH.value, ENCRE);
        fy += LH.value;
      }
      if (field.note) {
        fy += 3;
        text(field.note, noteStyle, x, fy, LH.note, INK_SOFT);
        fy += LH.note;
      }
      rowH = Math.max(rowH, fy - y);
    }
    y += rowH + (ri < rows.length - 1 ? 20 : 0);
  });

  // ---------- QR code, ou la case du billet qui ne vaut plus ----------
  y += fit.gapQr;
  const qrX = (PAGE_W - fit.qr) / 2;
  const codeStyle = style(f.textMedium, 18, {
    letterSpacing: 1.44,
    features: ["tnum"],
  });
  const shown = groupCode(p.shortCode);
  const codeW = measure(shown, codeStyle);
  const codeX = (PAGE_W - codeW) / 2;
  const codeTop = y + fit.qr + 4;
  if (valid) {
    ops.push({ t: "qr", x: qrX, y, size: fit.qr, code: p.code });
    text(shown, codeStyle, codeX, codeTop, LH.code, ENCRE);
  } else {
    ops.push({
      t: "fill",
      d: squircle(qrX, y, fit.qr, fit.qr, 16),
      color: SURFACE,
    });
    const inner = fit.qr - 48;
    const titleStyle = style(f.headline, 25);
    const whyStyle = style(f.text, 14);
    const title = wrap(c.notValid, titleStyle, inner);
    const why = c.voidWhy[p.void!];
    const whyLines = why ? wrap(why, whyStyle, inner) : [];
    const contentH =
      34 +
      10 +
      title.length * LH.voidTitle +
      (whyLines.length ? 10 + whyLines.length * LH.note : 0);
    let vy = y + (fit.qr - contentH) / 2;
    ops.push({ t: "voidIcon", x: (PAGE_W - 34) / 2, y: vy });
    vy += 34 + 10;
    for (const l of title) {
      text(
        l,
        titleStyle,
        (PAGE_W - measure(l, titleStyle)) / 2,
        vy,
        LH.voidTitle,
        ENCRE,
      );
      vy += LH.voidTitle;
    }
    if (whyLines.length) vy += 10;
    for (const l of whyLines) {
      text(
        l,
        whyStyle,
        (PAGE_W - measure(l, whyStyle)) / 2,
        vy,
        LH.note,
        INK_SOFT,
      );
      vy += LH.note;
    }
    // le code, barré
    text(shown, codeStyle, codeX, codeTop, LH.code, INK_SOFT);
    const strike = codeTop + baselineIn(LH.code, codeStyle) - 0.31 * 18;
    ops.push({
      t: "rect",
      x: codeX,
      y: strike - 0.9,
      w: codeW,
      h: 1.8,
      color: INK_SOFT,
    });
  }
  y = codeTop + LH.code + fit.gapInfo;

  // ---------- Informations ----------
  const dtStyle = style(f.text, 13);
  const ddStyle = style(f.text, 13);
  const info: [string, string | null][] = [
    ...(valid
      ? [
          p.kind === "options"
            ? ([c.pickup, c.pickupText] as [string, string])
            : ([c.entrance, c.entranceText] as [string, string]),
        ]
      : []),
    [c.address, o.event.address],
    ...(p.kind === "ticket" && valid && !p.free
      ? [[c.refund, o.event.refund] as [string, string | null]]
      : []),
    [
      c.organizer,
      `${o.brand.name}${o.brand.contact ? ` · ${o.brand.contact}` : ""}`,
    ],
  ];
  for (const [label, value] of info) {
    if (!value) continue;
    ops.push({ t: "rect", x: SIDE, y, w: INNER, h: 1, color: LINE });
    const dt = wrap(label, dtStyle, 132);
    const dd = wrap(value, ddStyle, INNER - 132 - 24, {
      anywhere: true,
      maxLines: fit.clamp,
    });
    dt.forEach((l, i) =>
      text(l, dtStyle, SIDE, y + 10 + i * LH.label, LH.label, INK_SOFT),
    );
    dd.forEach((l, i) =>
      text(l, ddStyle, SIDE + 132 + 24, y + 10 + i * LH.dd, LH.dd, ENCRE),
    );
    y += 1 + 9 + Math.max(dt.length * LH.label, dd.length * LH.dd) + 9;
  }
  return { ops, bottom: y };
}

/** Le pied, posé en bas de la page : la commande, la mention d'Evoly (RG-BRD-03). */
function planFoot(o: TicketsPdfInput, f: Faces, top: number): Op[] {
  const c = ticketCopy(o.locale);
  const st = style(f.text, 12);
  const lineTop = top + 24;
  const ops: Op[] = [
    {
      t: "text",
      text: `${c.order} ${o.reference}`,
      style: st,
      x: SIDE,
      top: lineTop,
      lh: LH.foot,
      color: INK_SOFT,
    },
  ];
  if (o.brand.poweredBy) {
    const w = measure(c.poweredByLong, st);
    const x = PAGE_W - SIDE - w;
    ops.push(
      {
        t: "ring",
        x: x - 7 - 14,
        y: lineTop + (LH.foot - 14) / 2,
        size: 14,
        color: ROSE,
      },
      {
        t: "text",
        text: c.poweredByLong,
        style: st,
        x,
        top: lineTop,
        lh: LH.foot,
        color: INK_SOFT,
      },
    );
  }
  return ops;
}

/** Ce que pdf-lib garde d'une police intégrée en sous-ensemble (voir `CustomFontSubsetEmbedder.encodeText`). */
interface Embedder {
  subset: { includeGlyph(g: Glyph): number };
  glyphs: Glyph[];
  glyphIdMap: Map<number, number>;
  glyphCache: { invalidate(): void };
}

const pdfRgb = (hex: string) => {
  const [r, g, b] = rgbOf(hex);
  return rgb(r / 255, g / 255, b / 255);
};

/** Dessine les pages : vraies polices intégrées, crénage compris (TJ), fond et logo intégrés une fois par document. */
class Painter {
  private fonts = new Map<string, Promise<PDFFont>>();
  private images = new Map<string, Promise<PDFImage>>();
  private keys = new Map<PDFFont, PDFName>();
  private states = new Map<number, PDFName>();
  private page!: PDFPage;

  constructor(
    private pdf: PDFDocument,
    private o: TicketsPdfInput,
    private colors: TicketColors,
  ) {}

  newPage() {
    this.page = this.pdf.addPage(A4);
    this.keys.clear();
    this.states.clear();
  }

  private font(face: Face | null): Promise<PDFFont> {
    const key = face?.file ?? "helvetica";
    let font = this.fonts.get(key);
    if (!font) {
      font = face
        ? this.pdf.embedFont(face.bytes, { subset: true })
        : Promise.resolve(this.pdf.embedStandardFont(StandardFonts.Helvetica));
      this.fonts.set(key, font);
    }
    return font;
  }

  private fontKey(font: PDFFont): PDFName {
    let key = this.keys.get(font);
    if (!key) {
      key = this.page.node.newFontDictionary(font.name, font.ref);
      this.keys.set(font, key);
    }
    return key;
  }

  private opacity(a: number): PDFName {
    let key = this.states.get(a);
    if (!key) {
      const ref = this.pdf.context.register(
        this.pdf.context.obj({ Type: "ExtGState", ca: a, CA: a }),
      );
      key = this.page.node.newExtGState("GS", ref);
      this.states.set(a, key);
    }
    return key;
  }

  /** Glyphes de la mise en forme ajoutés au sous-ensemble de la police, comme le fait `encodeText` de pdf-lib. */
  private glyphs(font: PDFFont, glyphs: Glyph[]): PDFHexString[] {
    const e = (font as unknown as { embedder: Embedder }).embedder;
    const out = glyphs.map((g) => {
      const id = e.subset.includeGlyph(g);
      e.glyphs[id - 1] = g;
      e.glyphIdMap.set(g.id, id);
      return PDFHexString.of(id.toString(16).padStart(4, "0"));
    });
    e.glyphCache.invalidate();
    (font as unknown as { modified: boolean }).modified = true;
    return out;
  }

  private async text(op: TextOp) {
    const pieces = shape(op.text, op.style);
    if (!pieces.length) return;
    const baseline = op.top + baselineIn(op.lh, op.style);
    const [r, g, b] = rgbOf(op.color);
    const ops: PDFOperator[] = [
      pushGraphicsState(),
      setFillingRgbColor(r / 255, g / 255, b / 255),
    ];
    if (op.opacity !== undefined && op.opacity < 1)
      ops.push(setGraphicsState(this.opacity(op.opacity)));
    ops.push(
      beginText(),
      setCharacterSpacing((op.style.letterSpacing ?? 0) * K),
      setTextMatrix(1, 0, 0, 1, X(op.x), Y(baseline)),
    );
    for (const piece of pieces) {
      const font = await this.font(piece.face);
      ops.push(setFontAndSize(this.fontKey(font), op.style.size * K));
      if (!piece.face) {
        ops.push(
          PDFOperator.of(PDFOperatorNames.ShowText, [
            font.encodeText(piece.text),
          ]),
        );
        continue;
      }
      const upm = piece.face.font.unitsPerEm;
      const hex = this.glyphs(font, piece.glyphs);
      const items: (PDFHexString | number)[] = [];
      piece.glyphs.forEach((g, i) => {
        items.push(hex[i]!);
        const kern = piece.positions[i]!.xAdvance - g.advanceWidth;
        if (Math.abs(kern) > 1e-6) items.push((-kern * 1000) / upm);
      });
      ops.push(
        PDFOperator.of(PDFOperatorNames.ShowTextAdjusted, [
          this.pdf.context.obj(items),
        ]),
      );
    }
    ops.push(endText(), popGraphicsState());
    this.page.pushOperators(...ops);
  }

  private image(key: string, make: () => Promise<PDFImage>) {
    let img = this.images.get(key);
    if (!img) {
      img = make();
      this.images.set(key, img);
    }
    return img;
  }

  async draw(op: Op, gray: boolean) {
    switch (op.t) {
      case "text":
        return this.text(op);
      case "fill":
        return this.page.drawSvgPath(op.d, {
          x: 0,
          y: A4[1],
          scale: K,
          color: pdfRgb(op.color),
        });
      case "rect":
        return this.page.drawRectangle({
          x: X(op.x),
          y: Y(op.y + op.h),
          width: X(op.w),
          height: X(op.h),
          color: pdfRgb(op.color),
        });
      case "ring":
        return this.page.drawSvgPath(RING_PATH, {
          x: X(op.x),
          y: Y(op.y),
          scale: (op.size / 100) * K,
          color: pdfRgb(op.color),
        });
      case "band": {
        // le dégradé en image, à deux fois la résolution de la maquette ; le texte reste vectoriel par-dessus
        const img = await this.image(
          `band:${op.h.toFixed(2)}:${gray}`,
          async () =>
            this.pdf.embedJpg(
              await paintImage(
                PAGE_W,
                op.h,
                2,
                bandLayers(this.colors),
                "jpeg",
                { gray },
              ),
            ),
        );
        return this.page.drawImage(img, {
          x: 0,
          y: Y(op.h),
          width: A4[0],
          height: X(op.h),
        });
      }
      case "logo": {
        const logo = this.o.brand.logo!;
        const chip = op.chip;
        const img = await this.image(`logo:${gray}`, async () => {
          // pixels de l'image par px de la maquette, pour les marges de la pastille d'un logo opaque
          const k = chip ? logo.width / (op.w - 2 * chip.x) : 1;
          const png = chip
            ? await opaqueChip(logo.png, chip.x * k, chip.y * k, chip.r * k)
            : logo.png;
          if (!gray) return this.pdf.embedPng(png);
          const sharp = (await import("sharp")).default;
          const m: [number, number, number] = [0.2126, 0.7152, 0.0722];
          return this.pdf.embedPng(
            await sharp(Buffer.from(png)).recomb([m, m, m]).png().toBuffer(),
          );
        });
        return this.page.drawImage(img, {
          x: X(op.x),
          y: Y(op.y + op.h),
          width: X(op.w),
          height: X(op.h),
        });
      }
      case "qr": {
        // modules sombres en un seul tracé, par lignes : aucun liseré entre deux modules voisins
        const qr = QRCode.create(op.code, { errorCorrectionLevel: "M" });
        const n = qr.modules.size;
        const module = op.size / (n + 8);
        let d = "";
        for (let r = 0; r < n; r++)
          for (let c = 0; c < n;) {
            if (!qr.modules.get(r, c)) {
              c++;
              continue;
            }
            let len = 0;
            while (c + len < n && qr.modules.get(r, c + len)) len++;
            d += `M${c} ${r}h${len}v1h${-len}z`;
            c += len;
          }
        return this.page.drawSvgPath(d, {
          x: X(op.x + 4 * module),
          y: Y(op.y + 4 * module),
          scale: module * K,
          color: pdfRgb(ENCRE),
        });
      }
      case "voidIcon": {
        // cercle barré rouge, 34 px (pictogramme de 24, trait de 1,75)
        const s = 34 / 24;
        const { cx, cy, r } = VOID_ICON.circle;
        const k = 0.5523 * r;
        const circle = `M${cx + r} ${cy}C${cx + r} ${cy + k} ${cx + k} ${cy + r} ${cx} ${cy + r}C${cx - k} ${cy + r} ${cx - r} ${cy + k} ${cx - r} ${cy}C${cx - r} ${cy - k} ${cx - k} ${cy - r} ${cx} ${cy - r}C${cx + k} ${cy - r} ${cx + r} ${cy - k} ${cx + r} ${cy}Z`;
        const [x1, y1, x2, y2] = VOID_ICON.line;
        for (const d of [circle, `M${x1} ${y1}L${x2} ${y2}`])
          this.page.drawSvgPath(d, {
            x: X(op.x),
            y: Y(op.y),
            scale: s * K,
            borderColor: pdfRgb(DANGER_DEEP),
            borderWidth: VOID_ICON.stroke,
            borderLineCap: LineCapStyle.Round,
          });
        return;
      }
    }
  }
}

/** PDF d'une commande : une page par billet, et la page de retrait des options achetées sans billet (RG-OPT-03). */
export async function buildTicketsPdf(o: TicketsPdfInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`${o.event.title} · ${o.reference}`);
  pdf.setLanguage(o.locale);
  pdf.setCreator("Evoly");
  pdf.setProducer("Evoly");
  const eventFile = eventFontFile(o.brand.headingFont);
  const f: Faces = {
    headline: await stackFace("headline"),
    headlineMedium: await stackFace("headlineMedium"),
    text: await stackFace("text"),
    textMedium: await stackFace("textMedium"),
    notch: await stackFace("notch"),
    event: eventFile ? await loadFace(eventFile) : null,
  };
  const painter = new Painter(
    pdf,
    o,
    ticketColors(o.brand.color, o.brand.accent),
  );
  for (const p of o.pages) {
    // la page de la maquette ; resserrée si le contenu ne tient pas
    let plan = planPage(o, p, f, FITS[0]!);
    for (const fit of FITS.slice(1)) {
      if (plan.bottom <= PAGE_H - FOOT_H) break;
      plan = planPage(o, p, f, fit);
    }
    painter.newPage();
    const gray = !!p.void;
    const foot = planFoot(o, f, Math.max(plan.bottom, PAGE_H - FOOT_H));
    for (const op of [...plan.ops, ...foot]) await painter.draw(op, gray);
  }
  return pdf.save();
}
