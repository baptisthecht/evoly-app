import {
  CoreError,
  customFormat,
  hasFeature,
  paginate,
  placementOrder,
  SHEET_PRESETS,
  type LabelSeat,
  type SheetFormat,
} from "@evoly/core";
import { MESSAGES, toLocale } from "@evoly/i18n";
import { createTranslator } from "next-intl";
import { db } from "@/lib/db";
import type { OrgContext } from "./context";
import { findEvent } from "./events";
import { ENCRE } from "./ticketDesign/colors";
import { walletIdentityFor } from "./wallet/identity";
import { pdfLogo } from "./wallet/images";
import {
  buildGuidePdf,
  buildLabelsPdf,
  buildLabelsSvg,
  buildTestPagePdf,
  type KitBrand,
  type LabelModel,
  type LabelWords,
} from "./seatLabelsPdf";

/** Kit d'installation de salle (section 9.33) : options choisies, plan de l'événement dans l'ordre de pose, PDF. */
export const LABEL_MODELS: LabelModel[] = [
  "classique",
  "contraste",
  "zone",
  "econome",
];
export type KitOptions = {
  format: SheetFormat;
  formatId: string;
  model: LabelModel;
  showEvent: boolean;
  blockId: string | null;
  rowId: string | null;
  zoneShape: "rond" | "rectangle";
};

const num = (q: URLSearchParams, k: string, d: number) => {
  const v = Number((q.get(k) ?? "").replace(",", "."));
  return Number.isFinite(v) && q.get(k) !== "" && q.get(k) !== null ? v : d;
};
/** Options lues dans l'adresse ; une grille personnalisée impossible lève LABEL_GRID_INVALID (RG-ETIQ-02). */
export function parseKitOptions(q: URLSearchParams): KitOptions {
  const formatId = q.get("format") ?? "a4-24";
  const format =
    SHEET_PRESETS[formatId] ??
    customFormat({
      columns: num(q, "colonnes", 3),
      rows: num(q, "lignes", 8),
      marginTop: num(q, "margeHaut", 10),
      marginLeft: num(q, "margeGauche", 10),
      gapX: num(q, "espaceX", 0),
      gapY: num(q, "espaceY", 0),
      cutMarks: q.get("traits") === "1",
    });
  const model = LABEL_MODELS.find((m) => m === q.get("modele")) ?? "classique";
  return {
    format,
    formatId: SHEET_PRESETS[formatId] ? formatId : "personnalise",
    model,
    showEvent: q.get("evenement") === "1",
    blockId: q.get("bloc") || null,
    rowId: q.get("rang") || null,
    zoneShape: q.get("zones") === "rectangle" ? "rectangle" : "rond",
  };
}

/** Plan de l'événement, prêt pour les étiquettes : places dans l'ordre de pose (RG-ETIQ-01 et 05). */
export async function loadKit(
  ctx: OrgContext,
  eventId: string,
  opts: Pick<KitOptions, "blockId" | "rowId">,
) {
  if (!hasFeature(ctx.features, "SEATING_MAPS"))
    throw new CoreError("FEATURE_UNAVAILABLE");
  const event = await findEvent(ctx, eventId);
  const map = await db.seatingMap.findUnique({
    where: { eventId },
    include: {
      blocks: { orderBy: { sortOrder: "asc" } },
      rows: { include: { seats: true, category: true, block: true } },
    },
  });
  const rows = (map?.rows ?? []).filter(
    (r) => r.block?.kind !== "STANDING" && r.block?.kind !== "SHAPE",
  );
  const seats: LabelSeat[] = rows.flatMap((r) =>
    r.seats.map((s) => ({
      id: s.id,
      block: { name: r.block?.name ?? "", sortOrder: r.block?.sortOrder ?? 0 },
      row: {
        name: r.name,
        sortOrder: r.sortOrder,
        table:
          r.block?.kind === "TABLE_ROUND" || r.block?.kind === "TABLE_RECT",
      },
      label: s.label,
      sortOrder: s.sortOrder,
      x: s.x,
      y: s.y,
      category: { name: r.category.name, color: r.category.color },
      accessible: s.accessible,
      blocked: s.status === "BLOCKED",
    })),
  );
  const focus =
    map?.focusX != null && map.focusY != null
      ? { x: map.focusX, y: map.focusY }
      : null;
  const wanted = seats.filter((s) => {
    const row = rows.find((r) => r.seats.some((x) => x.id === s.id))!;
    return (
      (!opts.blockId || row.blockId === opts.blockId) &&
      (!opts.rowId || row.id === opts.rowId)
    );
  });
  const zones = (map?.blocks ?? [])
    .filter(
      (b) => b.kind !== "SHAPE" && (!opts.blockId || b.id === opts.blockId),
    )
    .map((b) => ({
      name: b.name,
      // une zone sans rang (une zone debout) prend l'encre de la charte
      color: rows.find((r) => r.blockId === b.id)?.category.color ?? null,
    }));
  const choices = (map?.blocks ?? [])
    .filter((b) => b.kind !== "STANDING" && b.kind !== "SHAPE")
    .map((b) => ({
      id: b.id,
      name: b.name,
      rows: rows
        .filter((r) => r.blockId === b.id)
        .sort((a, c) => a.sortOrder - c.sortOrder)
        .map((r) => ({ id: r.id, name: r.name })),
    }));
  return { event, seats: placementOrder(wanted, focus), focus, zones, choices };
}

/** Mots des PDF du kit dans la langue de l'événement (RG-ETIQ-08) : mêmes fichiers de langue que l'app. */
export function kitWords(locale: string): LabelWords {
  const l = toLocale(locale);
  const t = createTranslator({
    locale: l,
    messages: MESSAGES[l],
    namespace: "seatKit",
  });
  const list = new Intl.ListFormat(l, { type: "conjunction" });
  return {
    lang: l,
    row: t("row"),
    seat: t("seat"),
    table: t("table"),
    reserved: t("reserved"),
    sheet: t("sheet"),
    block: t("block"),
    labelsTitle: t("labelsTitle"),
    guideTitle: t("guideTitle"),
    stepPrint: t("stepPrint"),
    stepTest: t("stepTest"),
    stepOrder: t("stepOrder"),
    summary: (labels, sheets, chairs) =>
      t("summary", { labels, sheets, chairs }),
    floorAdvice: t("floorAdvice"),
    placementTitle: t("placementTitle"),
    stage: t("stage"),
    checklistTitle: t("checklistTitle"),
    chairsColumn: t("chairsColumn"),
    chairsCount: (count) => t("chairsCount", { count }),
    total: t("total"),
    roadmapTitle: t("roadmapTitle"),
    seats: (from, to) =>
      from === to
        ? t("seatOne", { seat: from })
        : t("seatsRange", { from, to }),
    rowSeats: (block, row, seats) => t("rowSeats", { block, row, seats }),
    tableSeats: (table, seats) => t("tableSeats", { table, seats }),
    tableNamed: (name) => t("tableNamed", { name }),
    sheetBlockRows: (block, rows) =>
      t("sheetBlockRows", {
        block,
        count: rows.length,
        list: list.format(rows),
      }),
    sheetTables: (tables) =>
      t("sheetTables", { count: tables.length, list: list.format(tables) }),
    testTitle: t("testTitle"),
    testHelp: t("testHelp"),
    testEdge: t("testEdge"),
    zone: t("zone"),
  };
}
/** Nom du format, comme dans le choix de l'écran : « Planche de 21 étiquettes (63,5 × 38,1 mm) ». */
function formatName(locale: string, formatId: string) {
  const l = toLocale(locale);
  const t = createTranslator({
    locale: l,
    messages: MESSAGES[l],
    namespace: "seatKit",
  });
  const key = `format_${formatId.replace(/-/g, "_")}` as
    | "format_a4_24"
    | "format_a4_21"
    | "format_a4_8"
    | "format_papier_24"
    | "format_personnalise";
  return t(key);
}
/**
 * Marque du kit : celle des billets de l'événement (RG-BRD-02, RG-BRD-03), sa couleur en teinte profonde (sinon
 * l'encre d'Evoly) et son logo, placé comme sur le billet (pastille blanche, à même la couleur ou logo opaque).
 */
async function kitBrand(ctx: OrgContext, eventId: string): Promise<KitBrand> {
  const id = await walletIdentityFor(ctx.organization.id, eventId);
  const logo = id.logo ? await pdfLogo(id.logo.url) : null;
  return {
    name: id.name,
    band: id.colors.evoly ? ENCRE : id.colors.from,
    logo:
      logo && id.logo
        ? { ...logo, chip: id.logo.chip, opaque: id.logo.opaque }
        : null,
  };
}

export async function seatLabelsPdf(
  ctx: OrgContext,
  eventId: string,
  opts: KitOptions,
) {
  const kit = await loadKit(ctx, eventId, opts);
  const words = kitWords(kit.event.locale);
  return buildLabelsPdf({
    seats: kit.seats,
    format: opts.format,
    model: opts.model,
    brand: await kitBrand(ctx, eventId),
    words,
    eventTitle: opts.showEvent ? kit.event.title : null,
    title: `${words.labelsTitle} · ${kit.event.title}`,
  });
}
export async function seatGuidePdf(
  ctx: OrgContext,
  eventId: string,
  opts: KitOptions,
) {
  const kit = await loadKit(ctx, eventId, opts);
  return buildGuidePdf({
    seats: kit.seats,
    format: opts.format,
    brand: await kitBrand(ctx, eventId),
    words: kitWords(kit.event.locale),
    title: kit.event.title,
    focus: kit.focus,
    zones: kit.zones,
    zoneShape: opts.zoneShape,
  });
}
export async function seatTestPagePdf(
  ctx: OrgContext,
  eventId: string,
  opts: KitOptions,
) {
  if (!hasFeature(ctx.features, "SEATING_MAPS"))
    throw new CoreError("FEATURE_UNAVAILABLE");
  const event = await findEvent(ctx, eventId);
  return buildTestPagePdf(
    opts.format,
    kitWords(event.locale),
    formatName(event.locale, opts.formatId),
  );
}
/**
 * Récapitulatif pour l'écran : nombre d'étiquettes et de feuilles, et l'aperçu de la première feuille, au dessin exact
 * du PDF (mêmes mots, même marque, mêmes glyphes).
 */
export async function kitPreview(
  ctx: OrgContext,
  eventId: string,
  opts: KitOptions,
) {
  const kit = await loadKit(ctx, eventId, opts);
  const sheets = paginate(kit.seats, opts.format);
  const svg = await buildLabelsSvg({
    seats: kit.seats,
    format: opts.format,
    model: opts.model,
    brand: await kitBrand(ctx, eventId),
    words: kitWords(kit.event.locale),
    eventTitle: opts.showEvent ? kit.event.title : null,
  });
  return { ...kit, sheets: sheets.length, first: sheets[0] ?? null, svg };
}
