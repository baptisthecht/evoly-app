import "server-only";
import {
  checkSubdomain,
  CoreError,
  customFontId,
  customFontKey,
  FONT_FILE_TYPES,
  hasFeature,
  isColorStyle,
  isPageBackground,
  isPageFont,
  isPageLayout,
  MAX_BUTTON_LABEL,
  MAX_CUSTOM_FONTS,
  MAX_FONT_BYTES,
  MAX_GALLERY_IMAGES,
  normalizeHexColor,
  normalizeSections,
  PAGE_FONTS,
  type PageSection,
  secretToken,
  isSvg,
  sniffFont,
  sniffImage,
  svgIsSafe,
} from "@evoly/core";
import fontkit from "@pdf-lib/fontkit";
import { createBytesCache } from "@/lib/bytesCache";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { audit } from "./audit";
import type { OrgContext } from "./context";
import {
  deletePublicFile,
  publicFileUrl,
  putPublicFile,
  readLocalFile,
} from "./storage";
import { BRAND_FONTS, BRAND_RADII, isBrandFont } from "@evoly/ui";
import { Prisma } from "@evoly/db";

const MAX_BYTES = {
  logo: 2_000_000,
  favicon: 500_000,
  // images d'un événement (maquette de la personnalisation : « 10 Mo au plus »), réduites ensuite
  cover: 10_000_000,
  poster: 10_000_000,
  gallery: 10_000_000,
  campaign: 5_000_000,
  seatview: 8_000_000,
  product: 8_000_000, // photo d'un produit de la boutique, souvent prise au téléphone : réduite ensuite
} as const;
export type UploadKind = keyof typeof MAX_BYTES;

/**
 * Plus grand côté des images d'un événement une fois réduites : la photo couvre tout l'écran d'un ordinateur (bannière,
 * plein écran, fond flouté), l'affiche se montre en entier, les photos en plus s'ouvrent en grand.
 */
const EVENT_IMAGE_BOX = {
  cover: { width: 2400, height: 2400 },
  poster: { width: 1600, height: 2400 },
  gallery: { width: 2000, height: 2000 },
} as const;
const EVENT_IMAGE_KINDS = ["cover", "poster", "gallery"] as const;
type EventImageKind = (typeof EVENT_IMAGE_KINDS)[number];

/**
 * Import d'une image : type réel vérifié, taille limitée, clé aléatoire (le nom du fichier d'origine n'est jamais repris).
 * `targetId` : l'événement d'une photo, d'une affiche, d'une photo en plus ou d'une vue depuis la place, le produit
 * d'une photo de la boutique.
 */
export async function uploadImage(
  ctx: OrgContext,
  kind: UploadKind,
  bytes: Uint8Array,
  targetId?: string | null,
): Promise<string> {
  const eventId = targetId;
  if (bytes.length === 0 || bytes.length > MAX_BYTES[kind])
    throw new CoreError("UPLOAD_TOO_LARGE");
  let type = sniffImage(bytes);
  if (!type && isSvg(bytes)) {
    // RG-FILE-01 : SVG vérifié puis converti en PNG (jamais conservé tel quel : aucun script possible)
    if (!svgIsSafe(new TextDecoder().decode(bytes)))
      throw new CoreError("UPLOAD_SVG_UNSAFE");
    const sharp = (await import("sharp")).default;
    const width =
      kind === "favicon"
        ? 256
        : kind === "logo"
          ? 1024
          : kind === "campaign"
            ? 1200
            : 1600;
    try {
      bytes = new Uint8Array(
        await sharp(Buffer.from(bytes), {
          density: 300,
          limitInputPixels: 40_000_000,
        })
          .resize({ width, fit: "inside", withoutEnlargement: false })
          .png()
          .toBuffer(),
      );
    } catch {
      throw new CoreError("UPLOAD_TYPE");
    }
    type = "image/png";
  }
  if (!type) throw new CoreError("UPLOAD_TYPE");
  const ext =
    type === "image/png" ? "png" : type === "image/jpeg" ? "jpg" : "webp";
  if (kind === "seatview") {
    // vue depuis la place : photo réduite à 1 600 px de large, légère sur un téléphone
    const event = await db.event.findFirst({
      where: { id: eventId ?? "", organizationId: ctx.organization.id },
      select: { id: true },
    });
    if (!event) throw new CoreError("NOT_FOUND");
    const sharp = (await import("sharp")).default;
    try {
      bytes = new Uint8Array(
        await sharp(Buffer.from(bytes), { limitInputPixels: 60_000_000 })
          .rotate()
          .resize({ width: 1600, fit: "inside", withoutEnlargement: true })
          .jpeg({ quality: 82 })
          .toBuffer(),
      );
    } catch {
      throw new CoreError("UPLOAD_TYPE");
    }
    return putPublicFile(
      `events/${event.id}/view-${secretToken(9)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")}.jpg`,
      bytes,
      "image/jpeg",
    );
  }
  if (kind === "product") {
    // boutique (Pro) : photo réduite à 1 600 px au plus, dans son format (la transparence d'un PNG est gardée)
    if (!hasFeature(ctx.features, "SHOP")) throw new CoreError("PRO_REQUIRED");
    const product = await db.product.findFirst({
      where: { id: targetId ?? "", organizationId: ctx.organization.id },
      select: { id: true },
    });
    if (!product) throw new CoreError("NOT_FOUND");
    const sharp = (await import("sharp")).default;
    try {
      const img = sharp(Buffer.from(bytes), {
        limitInputPixels: 60_000_000,
      })
        .rotate()
        .resize({
          width: 1600,
          height: 1600,
          fit: "inside",
          withoutEnlargement: true,
        });
      bytes = new Uint8Array(
        await (
          type === "image/png"
            ? img.png()
            : type === "image/webp"
              ? img.webp({ quality: 82 })
              : img.jpeg({ quality: 82 })
        ).toBuffer(),
      );
    } catch {
      throw new CoreError("UPLOAD_TYPE");
    }
    return putPublicFile(
      `orgs/${ctx.organization.id}/products/${product.id}-${secretToken(9)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")}.${ext}`,
      bytes,
      type,
    );
  }
  if ((EVENT_IMAGE_KINDS as readonly string[]).includes(kind)) {
    // photo, affiche, photos en plus (RG-BRD-04) : réduites, dans leur format (la transparence d'un PNG est gardée)
    const event = await db.event.findFirst({
      where: { id: eventId ?? "", organizationId: ctx.organization.id },
      select: { id: true },
    });
    if (!event) throw new CoreError("NOT_FOUND");
    const sharp = (await import("sharp")).default;
    try {
      const img = sharp(Buffer.from(bytes), { limitInputPixels: 60_000_000 })
        .rotate()
        .resize({
          ...EVENT_IMAGE_BOX[kind as EventImageKind],
          fit: "inside",
          withoutEnlargement: true,
        });
      bytes = new Uint8Array(
        await (
          type === "image/png"
            ? img.png()
            : type === "image/webp"
              ? img.webp({ quality: 82 })
              : img.jpeg({ quality: 82 })
        ).toBuffer(),
      );
    } catch {
      throw new CoreError("UPLOAD_TYPE");
    }
    return putPublicFile(
      `events/${event.id}/${kind}-${secretToken(9)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")}.${ext}`,
      bytes,
      type,
    );
  }
  return putPublicFile(
    `orgs/${ctx.organization.id}/${kind}-${secretToken(9)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")}.${ext}`,
    bytes,
    type,
  );
}

/** Un fichier importé pour cet événement (sa photo, son affiche, ses photos en plus), jamais une adresse extérieure. */
function isEventFile(url: string, eventId: string) {
  return [
    publicFileUrl(`events/${eventId}/`),
    `${env().NEXT_PUBLIC_APP_URL}/files/events/${eventId}/`,
  ].some((prefix) => url.startsWith(prefix));
}

export interface EventImagesInput {
  /** Photo de l'événement : bannière, plein écran, fond flouté, e-mails, billet et pass. */
  coverImageUrl?: string | null;
  /** Affiche, montrée en entier. */
  posterImageUrl?: string | null;
  /** Photos en plus, dans l'ordre choisi (12 au plus). */
  galleryImageUrls?: string[];
}

/**
 * Images d'un événement (RG-BRD-04) : les fichiers importés pour lui, ou ceux qu'il a déjà (ceux de l'événement dont
 * il est la copie, par exemple) ; une adresse extérieure est refusée. Un champ absent reste inchangé.
 */
export async function saveEventImages(
  ctx: OrgContext,
  eventId: string,
  input: EventImagesInput,
) {
  const event = await db.event.findFirst({
    where: {
      id: eventId,
      organizationId: ctx.organization.id,
      deletedAt: null,
    },
    select: {
      id: true,
      coverImageUrl: true,
      posterImageUrl: true,
      galleryImageUrls: true,
    },
  });
  if (!event) throw new CoreError("EVENT_NOT_FOUND");
  const kept = [
    event.coverImageUrl,
    event.posterImageUrl,
    ...event.galleryImageUrls,
  ];
  const own = (url: string) => {
    if (!kept.includes(url) && !isEventFile(url, event.id))
      throw new CoreError("UPLOAD_INVALID");
    return url;
  };
  const one = (url: string | null | undefined) =>
    url === undefined ? undefined : url ? own(url) : null;
  let galleryImageUrls: string[] | undefined;
  if (input.galleryImageUrls) {
    galleryImageUrls = [...new Set(input.galleryImageUrls)].map(own);
    if (galleryImageUrls.length > MAX_GALLERY_IMAGES)
      throw new CoreError("EVENT_GALLERY_LIMIT");
  }
  const saved = await db.event.update({
    where: { id: event.id },
    data: {
      coverImageUrl: one(input.coverImageUrl),
      posterImageUrl: one(input.posterImageUrl),
      galleryImageUrls,
    },
    select: {
      coverImageUrl: true,
      posterImageUrl: true,
      galleryImageUrls: true,
    },
  });
  await audit({
    action: "event.images_updated",
    organizationId: ctx.organization.id,
    actorUserId: ctx.user.id,
    targetType: "Event",
    targetId: event.id,
  });
  return saved;
}

/**
 * Import d'une police (RG-BRD-06) : WOFF2, OTF ou TTF, reconnue à ses premiers octets puis lue (un fichier abîmé, ou
 * sans lettres latines, est refusé), 2 Mo au plus, 10 par organisation. Son nom est celui de la police, sinon celui du
 * fichier. Elle se choisit ensuite par sa clé `custom:<id>`, pour la marque comme pour chaque événement.
 */
export async function uploadFont(
  ctx: OrgContext,
  bytes: Uint8Array,
  fileName?: string | null,
) {
  if (!hasFeature(ctx.features, "BRANDING"))
    throw new CoreError("PRO_REQUIRED");
  if (bytes.length === 0 || bytes.length > MAX_FONT_BYTES)
    throw new CoreError("UPLOAD_TOO_LARGE");
  const format = sniffFont(bytes);
  if (!format) throw new CoreError("UPLOAD_FONT_TYPE");
  let family = "";
  try {
    const font = fontkit.create(bytes);
    // une lettre dessinée de bout en bout : les tables des contours se lisent
    if (
      !font.hasGlyphForCodePoint(0x61) ||
      !font.layout("a").glyphs[0]!.path.toSVG()
    )
      throw new Error("sans lettres latines");
    family = (font.familyName ?? "").trim();
  } catch {
    throw new CoreError("UPLOAD_FONT_TYPE");
  }
  const count = await db.brandFont.count({
    where: { organizationId: ctx.organization.id },
  });
  if (count >= MAX_CUSTOM_FONTS) throw new CoreError("BRAND_FONTS_LIMIT");
  const name =
    family ||
    (fileName ?? "").replace(/\.[a-z0-9]+$/i, "").trim() ||
    format.toUpperCase();
  const fileUrl = await putPublicFile(
    `orgs/${ctx.organization.id}/fonts/${secretToken(9)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")}.${format}`,
    bytes,
    FONT_FILE_TYPES[format].mime,
  );
  const font = await db.brandFont.create({
    data: {
      organizationId: ctx.organization.id,
      name: name.slice(0, 60),
      fileUrl,
      format,
    },
  });
  await audit({
    action: "brand.font_added",
    organizationId: ctx.organization.id,
    actorUserId: ctx.user.id,
    targetType: "BrandFont",
    targetId: font.id,
  });
  return { id: font.id, name: font.name, key: customFontKey(font.id) };
}

/** Polices importées par une organisation, de la plus ancienne à la plus récente. */
export function brandFonts(organizationId: string) {
  return db.brandFont.findMany({
    where: { organizationId },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, format: true, fileUrl: true },
  });
}

/**
 * Retrait d'une police importée : la marque et les événements qui l'utilisaient reprennent la police d'Evoly (la
 * marque) ou celle de la marque (un événement).
 */
export async function deleteBrandFont(ctx: OrgContext, fontId: string) {
  if (!hasFeature(ctx.features, "BRANDING"))
    throw new CoreError("PRO_REQUIRED");
  const font = await db.brandFont.findFirst({
    where: { id: fontId, organizationId: ctx.organization.id },
  });
  if (!font) throw new CoreError("NOT_FOUND");
  const key = customFontKey(font.id);
  const organizationId = ctx.organization.id;
  await db.$transaction([
    ...(["headingFont", "bodyFont"] as const).flatMap((field) => [
      db.organizationBrand.updateMany({
        where: { organizationId, [field]: key },
        data: { [field]: null },
      }),
      db.event.updateMany({
        where: { organizationId, [field]: key },
        data: { [field]: null },
      }),
    ]),
    db.brandFont.delete({ where: { id: font.id } }),
  ]);
  await deletePublicFile(font.fileUrl);
  await audit({
    action: "brand.font_removed",
    organizationId,
    actorUserId: ctx.user.id,
    targetType: "BrandFont",
    targetId: font.id,
  });
}

/** Octets des polices importées, gardés en mémoire par adresse (une police sert à chaque page vue). */
const fontCache = createBytesCache(16 * 1024 * 1024);

/** Octets d'un fichier public : le dossier local s'il l'a, sinon son adresse ; null s'il ne se lit pas. */
async function publicFileBytes(url: string): Promise<Uint8Array | null> {
  const hit = fontCache.get(url);
  if (hit) return hit;
  try {
    let bytes: Uint8Array | null = null;
    for (const prefix of [
      publicFileUrl(""),
      `${env().NEXT_PUBLIC_APP_URL}/files/`,
    ])
      if (!bytes && url.startsWith(prefix))
        bytes = (await readLocalFile(url.slice(prefix.length)))?.bytes ?? null;
    if (!bytes) {
      const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
      bytes = res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
    }
    if (bytes) fontCache.set(url, bytes);
    return bytes;
  } catch {
    return null;
  }
}

/**
 * Une police importée, pour la servir aux pages (même adresse que la page : la politique de sécurité n'autorise que
 * ses propres polices) ou pour dessiner le nom de l'événement sur le billet PDF ; null si elle n'existe plus.
 */
export async function customFontFile(id: string) {
  const font = await db.brandFont.findUnique({
    where: { id },
    select: { fileUrl: true, format: true },
  });
  const format = font && sniffFontFormat(font.format);
  if (!font || !format) return null;
  const bytes = await publicFileBytes(font.fileUrl);
  return bytes ? { bytes, format, mime: FONT_FILE_TYPES[format].mime } : null;
}
const sniffFontFormat = (f: string) =>
  (Object.keys(FONT_FILE_TYPES) as (keyof typeof FONT_FILE_TYPES)[]).find(
    (k) => k === f,
  ) ?? null;

export interface BrandInput {
  displayName?: string | null;
  logoUrl?: string | null;
  faviconUrl?: string | null;
  primaryColor?: string | null;
  accentColor?: string | null;
  emailFromName?: string | null;
  emailReplyTo?: string | null;
  hideEvolyBranding: boolean;
  backgroundColor?: string | null;
  radius?: string | null;
  headingFont?: string | null;
  bodyFont?: string | null;
  buttonLabel?: string | null;
  socialLinks?: Partial<Record<SocialNetwork, string>> | null;
  /** Personnalisation (RG-BRD-04) ; absent : inchangé (les formulaires d'avant ne les envoient pas). */
  layout?: string | null;
  colorStyle?: string | null;
  pageSections?: PageSection[] | null;
}

export const SOCIAL_NETWORKS = [
  "website",
  "instagram",
  "facebook",
  "tiktok",
  "linkedin",
  "youtube",
] as const;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];
const SOCIAL_HOSTS: Record<Exclude<SocialNetwork, "website">, RegExp> = {
  instagram: /(^|\.)instagram\.com$/,
  facebook: /(^|\.)(facebook\.com|fb\.com)$/,
  tiktok: /(^|\.)tiktok\.com$/,
  linkedin: /(^|\.)linkedin\.com$/,
  youtube: /(^|\.)(youtube\.com|youtu\.be)$/,
};

/** Liens sociaux : adresses https seulement, chacune sur le domaine de son réseau ; invalide : refusé (jamais ignoré en silence). */
export function normalizeSocialLinks(
  input: Partial<Record<string, string | null | undefined>> | null | undefined,
): Partial<Record<SocialNetwork, string>> | null {
  const out: Partial<Record<SocialNetwork, string>> = {};
  for (const k of SOCIAL_NETWORKS) {
    const raw = (input?.[k] ?? "").trim();
    if (!raw) continue;
    let url: URL;
    try {
      url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    } catch {
      throw new CoreError("BRAND_SOCIAL_INVALID");
    }
    if (
      url.protocol !== "https:" ||
      (k !== "website" && !SOCIAL_HOSTS[k].test(url.hostname.toLowerCase()))
    )
      throw new CoreError("BRAND_SOCIAL_INVALID");
    out[k] = url.toString().slice(0, 300);
  }
  return Object.keys(out).length ? out : null;
}

/** Fond, arrondi, polices, bouton et réseaux sociaux de la billetterie, contrôlés (BRAND_THEME_INVALID sinon). */
function theme(input: BrandInput, opts: ThemeOptions) {
  return {
    ...themeFields(input, opts),
    ...appearanceFields(input),
    socialLinks: normalizeSocialLinks(input.socialLinks) ?? Prisma.DbNull,
  };
}

interface ThemeOptions {
  /** Polices importées par l'organisation (identifiants de BrandFont) : les seules qu'elle peut choisir. */
  fonts?: ReadonlySet<string>;
  /** Texte du bouton déjà enregistré : gardé tel quel s'il dépasse 24 signes (réglé avant la limite, jusqu'à 40). */
  previousLabel?: string | null;
}

/** Une police permise : une police d'avant (BRAND_FONTS), une police prête, ou une police importée par l'organisation. */
function fontAllowed(
  key: string,
  role: "heading" | "body",
  opts: ThemeOptions,
) {
  const id = customFontId(key);
  if (id) return opts.fonts?.has(id) ?? false;
  if (isPageFont(key)) return PAGE_FONTS[key][role];
  return isBrandFont(key) && (role === "heading" || BRAND_FONTS[key].body);
}

/** Fond, arrondi, polices et bouton : mêmes contrôles pour la marque et pour un événement. */
export function themeFields(
  input: Pick<
    BrandInput,
    "backgroundColor" | "radius" | "headingFont" | "bodyFont" | "buttonLabel"
  >,
  opts: ThemeOptions = {},
) {
  const backgroundColor = normalizeHexColor(input.backgroundColor);
  if (input.backgroundColor && !backgroundColor)
    throw new CoreError("BRAND_COLOR_INVALID");
  const radius = input.radius?.trim() || null;
  // « evoly » : la forme d'Evoly choisie pour un événement malgré une autre forme de la marque (vide, il la suivrait)
  if (
    radius &&
    radius !== "evoly" &&
    !(BRAND_RADII as readonly string[]).includes(radius)
  )
    throw new CoreError("BRAND_THEME_INVALID");
  const headingFont = input.headingFont?.trim() || null;
  const bodyFont = input.bodyFont?.trim() || null;
  if (
    (headingFont && !fontAllowed(headingFont, "heading", opts)) ||
    (bodyFont && !fontAllowed(bodyFont, "body", opts))
  )
    throw new CoreError("BRAND_THEME_INVALID");
  const label = input.buttonLabel?.trim() || null;
  const buttonLabel =
    label && label.length > MAX_BUTTON_LABEL && label !== opts.previousLabel
      ? label.slice(0, MAX_BUTTON_LABEL)
      : label;
  return { backgroundColor, radius, headingFont, bodyFont, buttonLabel };
}

/**
 * Disposition, style de couleurs et sections (RG-BRD-04), contrôlés ; un champ absent reste inchangé, une valeur
 * inconnue est refusée (BRAND_THEME_INVALID).
 */
export function appearanceFields(
  input: Pick<BrandInput, "layout" | "colorStyle" | "pageSections">,
) {
  const pick = (v: string | null | undefined, ok: (v: unknown) => boolean) => {
    if (v === undefined) return undefined;
    const value = v?.trim() || null;
    if (value && !ok(value)) throw new CoreError("BRAND_THEME_INVALID");
    return value;
  };
  let pageSections: Prisma.InputJsonValue | typeof Prisma.DbNull | undefined;
  if (input.pageSections === null) pageSections = Prisma.DbNull;
  else if (input.pageSections !== undefined) {
    const sections = normalizeSections(input.pageSections);
    if (!sections) throw new CoreError("BRAND_THEME_INVALID");
    pageSections = sections.map((section) => ({ ...section }));
  }
  return {
    layout: pick(input.layout, isPageLayout),
    colorStyle: pick(input.colorStyle, isColorStyle),
    pageSections,
  };
}

/** Identifiants des polices importées par une organisation. */
async function orgFontIds(organizationId: string): Promise<Set<string>> {
  const fonts = await db.brandFont.findMany({
    where: { organizationId },
    select: { id: true },
  });
  return new Set(fonts.map((f) => f.id));
}

export interface EventThemeInput {
  /** Vrai : le style de l'organisation (tous les réglages de l'événement effacés). */
  useOrganization: boolean;
  primaryColor?: string | null;
  accentColor?: string | null;
  backgroundColor?: string | null;
  radius?: string | null;
  headingFont?: string | null;
  bodyFont?: string | null;
  buttonLabel?: string | null;
  /** Personnalisation (RG-BRD-04) : vide, celle de la marque ; absent, inchangé. */
  layout?: string | null;
  colorStyle?: string | null;
  pageSections?: PageSection[] | null;
  /** Derrière la page : rien ou la photo floutée (propre à l'événement). */
  pageBackground?: string | null;
}

/**
 * Style propre à un événement (Pro) : mêmes contrôles que la marque ; « style de l'organisation » efface tout (sauf
 * les images et ce qui est derrière la page, propres à l'événement).
 */
export async function saveEventTheme(
  ctx: OrgContext,
  eventId: string,
  input: EventThemeInput,
) {
  if (!hasFeature(ctx.features, "BRANDING"))
    throw new CoreError("PRO_REQUIRED");
  const event = await db.event.findFirst({
    where: {
      id: eventId,
      organizationId: ctx.organization.id,
      deletedAt: null,
    },
    select: { id: true, buttonLabel: true },
  });
  if (!event) throw new CoreError("EVENT_NOT_FOUND");
  const empty = {
    primaryColor: null,
    accentColor: null,
    backgroundColor: null,
    radius: null,
    headingFont: null,
    bodyFont: null,
    buttonLabel: null,
  };
  let data: Prisma.EventUpdateInput = {
    ...empty,
    layout: null,
    colorStyle: null,
    pageSections: Prisma.DbNull,
  };
  if (!input.useOrganization) {
    const colors = {
      primaryColor: normalizeHexColor(input.primaryColor),
      accentColor: normalizeHexColor(input.accentColor),
    };
    if (
      (input.primaryColor && !colors.primaryColor) ||
      (input.accentColor && !colors.accentColor)
    )
      throw new CoreError("BRAND_COLOR_INVALID");
    const pageBackground =
      input.pageBackground === undefined
        ? undefined
        : input.pageBackground?.trim() || null;
    if (pageBackground && !isPageBackground(pageBackground))
      throw new CoreError("BRAND_THEME_INVALID");
    data = {
      ...colors,
      ...themeFields(input, {
        fonts: await orgFontIds(ctx.organization.id),
        previousLabel: event.buttonLabel,
      }),
      ...appearanceFields(input),
      pageBackground,
    };
  }
  const saved = await db.event.update({
    where: { id: eventId },
    data,
    select: {
      id: true,
      ...Object.fromEntries(Object.keys(empty).map((k) => [k, true])),
    } as never,
  });
  await audit({
    action: "event.theme_updated",
    organizationId: ctx.organization.id,
    actorUserId: ctx.user.id,
    targetType: "Event",
    targetId: eventId,
    metadata: { useOrganization: input.useOrganization },
  });
  return saved as unknown as typeof empty;
}

type ThemeSource = Partial<
  Record<
    | "primaryColor"
    | "accentColor"
    | "backgroundColor"
    | "radius"
    | "headingFont"
    | "bodyFont"
    | "buttonLabel"
    | "layout"
    | "colorStyle",
    string | null
  >
> & { pageSections?: unknown };
/** Réglages qu'un événement remplace un par un. */
const EVENT_SETTINGS = [
  "primaryColor",
  "accentColor",
  "backgroundColor",
  "radius",
  "headingFont",
  "bodyFont",
  "buttonLabel",
  "layout",
  "pageSections",
] as const;
/**
 * Style appliqué à la billetterie d'un événement : chaque réglage de l'événement remplace celui de la marque. Les
 * couleurs vont ensemble dès que l'événement a son propre style prêt (RG-BRD-04) : son style et ses trois couleurs, une
 * couleur vide y restant « Automatique » ; sans style prêt, chaque couleur de l'événement remplace celle de la marque,
 * comme avant la personnalisation (leur rendu est gardé).
 */
export function themeForEvent<B extends ThemeSource>(
  brand: B | null | undefined,
  event: ThemeSource | null | undefined,
): B | null {
  const overrides: Record<string, unknown> = Object.fromEntries(
    Object.entries(event ?? {}).filter(
      ([k, v]) =>
        v !== null &&
        v !== undefined &&
        v !== "" &&
        (EVENT_SETTINGS as readonly string[]).includes(k),
    ),
  );
  if (event?.colorStyle)
    Object.assign(overrides, {
      colorStyle: event.colorStyle,
      primaryColor: event.primaryColor ?? null,
      accentColor: event.accentColor ?? null,
      backgroundColor: event.backgroundColor ?? null,
    });
  if (!brand && !Object.keys(overrides).length) return null;
  return { ...(brand ?? ({} as B)), ...overrides } as B;
}

/**
 * Organisation vue depuis la billetterie d'un événement (sa page et l'achat, sur l'adresse de l'organisation comme sur
 * l'adresse propre à l'événement, ses billets, ses reventes) : le style propre à l'événement remplace celui de la marque,
 * réglage par réglage, en Pro seulement (RG-BRD-03). Avant le 17 novembre 2026, il était ignoré quand l'organisation
 * n'avait jamais enregistré sa marque, et partout ailleurs que sur la page de l'événement à l'adresse de l'organisation.
 */
export function withEventTheme<
  O extends { branded: boolean; brand: ThemeSource | null },
>(org: O, event: ThemeSource | null | undefined): O {
  if (!org.branded || !event) return org;
  const brand = themeForEvent(org.brand, event);
  return brand ? ({ ...org, brand } as O) : org;
}

/** US-BRD-01, US-BRD-02 (Pro) : configurateur de marque. Le contraste du texte est choisi automatiquement à l'affichage (RG-BRD-01). */
export async function saveBrand(ctx: OrgContext, input: BrandInput) {
  if (!hasFeature(ctx.features, "BRANDING"))
    throw new CoreError("PRO_REQUIRED");
  const own = (u?: string | null) =>
    !u
      ? null
      : u.startsWith(env().R2_PUBLIC_URL ?? "\u0000") ||
          u.startsWith(`${env().NEXT_PUBLIC_APP_URL}/files/`)
        ? u
        : null;
  const colors = {
    primaryColor: normalizeHexColor(input.primaryColor),
    accentColor: normalizeHexColor(input.accentColor),
  };
  if (
    (input.primaryColor && !colors.primaryColor) ||
    (input.accentColor && !colors.accentColor)
  )
    throw new CoreError("BRAND_COLOR_INVALID");
  const before = await db.organizationBrand.findUnique({
    where: { organizationId: ctx.organization.id },
  });
  const fonts = await orgFontIds(ctx.organization.id);
  const data = {
    displayName: input.displayName?.trim() || null,
    logoUrl: own(input.logoUrl),
    faviconUrl: own(input.faviconUrl),
    ...colors,
    emailFromName: input.emailFromName?.trim() || null,
    emailReplyTo: input.emailReplyTo?.trim().toLowerCase() || null,
    hideEvolyBranding: hasFeature(ctx.features, "REMOVE_EVOLY_BRANDING")
      ? input.hideEvolyBranding
      : false,
    // personnalisation de la billetterie : valeurs inconnues refusées
    ...theme(input, { fonts, previousLabel: before?.buttonLabel }),
  };
  const brand = await db.organizationBrand.upsert({
    where: { organizationId: ctx.organization.id },
    create: { organizationId: ctx.organization.id, ...data },
    update: data,
  });
  if (before?.logoUrl && before.logoUrl !== brand.logoUrl)
    await deletePublicFile(before.logoUrl);
  if (before?.faviconUrl && before.faviconUrl !== brand.faviconUrl)
    await deletePublicFile(before.faviconUrl);
  await audit({
    action: "brand.updated",
    organizationId: ctx.organization.id,
    actorUserId: ctx.user.id,
    targetType: "OrganizationBrand",
    targetId: brand.id,
  });
  return brand;
}

const host = (sub: string) => `${sub}.${env().NEXT_PUBLIC_BASE_DOMAIN}`;

/** RG-SDM-01 : format, liste réservée, et disponibilité sur toute la plateforme (organisations, événements, anciennes adresses). */
export async function subdomainAvailable(
  value: string,
  opts: { organizationId?: string; eventId?: string } = {},
) {
  const check = checkSubdomain(value);
  if (!check.ok) return { ok: false as const, reason: check.reason };
  const [org, event, redirect] = await Promise.all([
    db.organization.findFirst({
      where: {
        subdomain: check.value,
        ...(opts.organizationId ? { id: { not: opts.organizationId } } : {}),
      },
      select: { id: true },
    }),
    db.event.findFirst({
      where: {
        subdomain: check.value,
        ...(opts.eventId ? { id: { not: opts.eventId } } : {}),
      },
      select: { id: true },
    }),
    db.hostRedirect.findFirst({
      where: {
        host: host(check.value),
        expiresAt: { gt: new Date() },
        ...(opts.organizationId
          ? { organizationId: { not: opts.organizationId } }
          : {}),
      },
      select: { id: true },
    }),
  ]);
  if (org || event || redirect)
    return { ok: false as const, reason: "TAKEN" as const };
  return { ok: true as const, value: check.value };
}

/** RG-SDM-03 : changement de l'adresse de l'organisation, l'ancienne redirige en 301 pendant 6 mois. */
export async function changeOrganizationSubdomain(
  ctx: OrgContext,
  value: string,
  now = new Date(),
) {
  const available = await subdomainAvailable(value, {
    organizationId: ctx.organization.id,
  });
  if (!available.ok) throw new CoreError(`SUBDOMAIN_${available.reason}`);
  const org = await db.organization.findUniqueOrThrow({
    where: { id: ctx.organization.id },
    select: { subdomain: true },
  });
  if (org.subdomain === available.value) return;
  const expiresAt = new Date(now.getTime() + 183 * 86_400_000);
  await db.$transaction([
    db.organization.update({
      where: { id: ctx.organization.id },
      data: { subdomain: available.value },
    }),
    db.hostRedirect.deleteMany({
      where: {
        host: host(available.value),
        organizationId: ctx.organization.id,
      },
    }), // reprise d'une ancienne adresse
    ...(org.subdomain
      ? [
          db.hostRedirect.upsert({
            where: { host: host(org.subdomain) },
            create: {
              host: host(org.subdomain),
              organizationId: ctx.organization.id,
              expiresAt,
            },
            update: {
              organizationId: ctx.organization.id,
              eventId: null,
              expiresAt,
            },
          }),
        ]
      : []),
  ]);
  await audit({
    action: "organization.subdomain_changed",
    organizationId: ctx.organization.id,
    actorUserId: ctx.user.id,
    targetType: "Organization",
    targetId: ctx.organization.id,
    metadata: { from: org.subdomain, to: available.value },
  });
}

/** US-BRD-05 (Pro) : sous-domaine dédié à un événement, unique sur toute la plateforme. */
export async function setEventSubdomain(
  ctx: OrgContext,
  eventId: string,
  value: string | null,
) {
  if (!hasFeature(ctx.features, "EVENT_SUBDOMAINS"))
    throw new CoreError("PRO_REQUIRED");
  const event = await db.event.findFirst({
    where: { id: eventId, organizationId: ctx.organization.id },
    select: { id: true },
  });
  if (!event) throw new CoreError("NOT_FOUND");
  if (!value) {
    await db.event.update({
      where: { id: event.id },
      data: { subdomain: null },
    });
    return null;
  }
  const available = await subdomainAvailable(value, { eventId: event.id });
  if (!available.ok) throw new CoreError(`SUBDOMAIN_${available.reason}`);
  await db.event.update({
    where: { id: event.id },
    data: { subdomain: available.value },
  });
  return available.value;
}

/**
 * Les réglages qu'enregistre un onglet de la marque : « Page de l'organisation » (icône, réseaux, mention Evoly) ou
 * « E-mails » (nom d'expéditeur, adresse de réponse). Un onglet ne touche jamais aux réglages de l'autre : enregistrer
 * les e-mails ne remet pas la mention Evoly, absente de leur formulaire. Sans onglet (une page ouverte avant leur
 * séparation), tout part, comme avant.
 */
export function brandDetailsPatch(
  part: "page" | "emails" | null,
  d: {
    faviconUrl: string | null;
    emailFromName: string | null;
    emailReplyTo: string | null;
    hideEvolyBranding: boolean;
    socialLinks: BrandInput["socialLinks"];
  },
): Partial<BrandInput> {
  const page = {
    faviconUrl: d.faviconUrl,
    hideEvolyBranding: d.hideEvolyBranding,
    socialLinks: d.socialLinks,
  };
  const emails = {
    emailFromName: d.emailFromName,
    emailReplyTo: d.emailReplyTo,
  };
  if (part === "page") return page;
  if (part === "emails") return emails;
  return { ...page, ...emails };
}

/**
 * Les réglages de l'Apparence pas encore enregistrés, posés sur ceux de la base pour ses aperçus (l'e-mail, le billet,
 * le pass) : ceux de la marque, ou ceux de l'événement, réglage par réglage.
 */
export interface LookDraft {
  brand?: Record<string, string | null>;
  event?: Record<string, string | null>;
}

/** Une ligne de la base avec les réglages pas encore enregistrés d'un aperçu (sans eux : la ligne telle quelle). */
export function withDraft<T extends object>(
  row: T | null | undefined,
  patch: Record<string, string | null> | undefined,
): T | null {
  if (!patch) return row ?? null;
  return { ...(row ?? {}), ...patch } as T;
}
