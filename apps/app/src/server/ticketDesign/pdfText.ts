import type { Glyph } from "@pdf-lib/fontkit";
import {
  PDFHexString,
  PDFOperator,
  PDFOperatorNames,
  StandardFonts,
  beginText,
  endText,
  popGraphicsState,
  pushGraphicsState,
  setCharacterSpacing,
  setFillingRgbColor,
  setFontAndSize,
  setGraphicsState,
  setTextMatrix,
  type PDFDocument,
  type PDFFont,
  type PDFName,
  type PDFPage,
} from "pdf-lib";
import { rgbOf } from "./colors";
import { shape, type Face, type TextStyle } from "./text";

/** Ce que pdf-lib garde d'une police intégrée en sous-ensemble (voir `CustomFontSubsetEmbedder.encodeText`). */
interface Embedder {
  subset: { includeGlyph(g: Glyph): number };
  glyphs: Glyph[];
  glyphIdMap: Map<number, number>;
  glyphCache: { invalidate(): void };
}

/**
 * Texte des PDF en vraies polices, intégrées une fois par document en sous-ensemble, avec les glyphes de la mise en
 * forme et le crénage (TJ) : ce que mesure `text.ts` est exactement ce qui s'imprime. Sert aux billets et au kit
 * d'installation de salle.
 */
export class PdfText {
  private fonts = new Map<string, Promise<PDFFont>>();
  private keys = new WeakMap<PDFPage, Map<PDFFont, PDFName>>();
  private states = new WeakMap<PDFPage, Map<number, PDFName>>();

  constructor(private pdf: PDFDocument) {}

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

  private fontKey(page: PDFPage, font: PDFFont): PDFName {
    let keys = this.keys.get(page);
    if (!keys) this.keys.set(page, (keys = new Map()));
    let key = keys.get(font);
    if (!key) {
      key = page.node.newFontDictionary(font.name, font.ref);
      keys.set(font, key);
    }
    return key;
  }

  private opacity(page: PDFPage, a: number): PDFName {
    let states = this.states.get(page);
    if (!states) this.states.set(page, (states = new Map()));
    let key = states.get(a);
    if (!key) {
      const ref = this.pdf.context.register(
        this.pdf.context.obj({ Type: "ExtGState", ca: a, CA: a }),
      );
      key = page.node.newExtGState("GS", ref);
      states.set(a, key);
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

  /**
   * Écrit le texte sur la page, sa ligne de base en (x, y), en points PDF. `scale` : points par unité de `style` (0,75
   * pour les pixels de la maquette des billets, 72/25,4 pour les millimètres du kit).
   */
  async draw(
    page: PDFPage,
    text: string,
    style: TextStyle,
    x: number,
    y: number,
    color: string,
    o: { scale: number; opacity?: number },
  ): Promise<void> {
    const pieces = shape(text, style);
    if (!pieces.length) return;
    const [r, g, b] = rgbOf(color);
    const ops: PDFOperator[] = [
      pushGraphicsState(),
      setFillingRgbColor(r / 255, g / 255, b / 255),
    ];
    if (o.opacity !== undefined && o.opacity < 1)
      ops.push(setGraphicsState(this.opacity(page, o.opacity)));
    ops.push(
      beginText(),
      setCharacterSpacing((style.letterSpacing ?? 0) * o.scale),
      setTextMatrix(1, 0, 0, 1, x, y),
    );
    for (const piece of pieces) {
      const font = await this.font(piece.face);
      ops.push(setFontAndSize(this.fontKey(page, font), style.size * o.scale));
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
      piece.glyphs.forEach((gl, i) => {
        items.push(hex[i]!);
        const kern = piece.positions[i]!.xAdvance - gl.advanceWidth;
        if (Math.abs(kern) > 1e-6) items.push((-kern * 1000) / upm);
      });
      ops.push(
        PDFOperator.of(PDFOperatorNames.ShowTextAdjusted, [
          this.pdf.context.obj(items),
        ]),
      );
    }
    ops.push(endText(), popGraphicsState());
    page.pushOperators(...ops);
  }
}
