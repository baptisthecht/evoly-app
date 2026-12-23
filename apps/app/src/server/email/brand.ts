import "server-only";
import {
  COLOR_STYLE_TICKET,
  FONT_FILE_TYPES,
  PAGE_FONTS,
  appearanceFor,
  customFontId,
  effectiveLayout,
  effectivePlan,
  hasFeature,
  imageSize,
  isColorStyle,
  isFontFormat,
  isPageFont,
  sniffImage,
} from "@evoly/core";
import { BRAND_FONTS, controlRadiusFor, inkOn, isBrandFont } from "@evoly/ui";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { themeForEvent, withDraft, type LookDraft } from "../brand";
import { getPlans } from "../plans";
import { publicFileUrl, readLocalFile } from "../storage";
import { PLAN_SUBSCRIPTION_SELECT } from "@/server/planSelect";
import { eventImage, eventPoster } from "./cover";
import type { MailLook, TitleFont } from "./render";

export interface EmailBrand {
  fromName: string;
  replyTo?: string;
  logoUrl: string | null;
  /** Largeur et hauteur du logo, lues dans le fichier : il garde ses proportions dans l'en-tête des e-mails. */
  logoSize?: { w: number; h: number } | null;
  accent: string | null;
  accentInk: string | null;
  primary: string | null;
  primaryInk: string | null;
  showPoweredBy: boolean;
  /** Arrondi des boutons (réglage de la marque, sinon la pilule). */
  buttonRadius: string;
  /** Police des titres de la marque, avec des polices de repli (les messageries chargent rarement les polices web). */
  headingFont: string | null;
  /**
   * Police des titres prête ou importée (RG-BRD-05), avec sa règle `@font-face` : Apple Mail la charge, Gmail et
   * Outlook montrent la police proche. Elle passe avant `headingFont` (les polices d'avant la personnalisation).
   */
  titleFont?: TitleFont | null;
  /** L'e-mail d'un événement (RG-BRD-05) : ce que sa page montre en haut. Absent sans événement. */
  look?: MailLook;
}

/** Les réglages d'un événement que lisent ses e-mails (RG-BRD-05), avec sa photo et son affiche. */
const EVENT_LOOK = {
  id: true,
  coverImageUrl: true,
  posterImageUrl: true,
  primaryColor: true,
  accentColor: true,
  backgroundColor: true,
  radius: true,
  headingFont: true,
  layout: true,
  colorStyle: true,
} as const;

/** La police du système, celle que montrent les messageries quand une police importée ne se charge pas. */
const SYSTEM_SANS =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

/**
 * Police des titres d'une marque (RG-BRD-05) : une police prête (son fichier WOFF, sa graisse, son interlettrage et sa
 * pile de polices, dont la dernière sert à Gmail et Outlook ; une police étroite grandit, comme sur la page) ou une
 * police importée (servie par l'application, la police du système à sa place ailleurs). Stack Sans, celle d'Evoly,
 * est déjà celle des e-mails.
 */
async function titleFontFor(
  organizationId: string,
  key: string | null | undefined,
): Promise<TitleFont | null> {
  if (!key) return null;
  const app = env().NEXT_PUBLIC_APP_URL;
  if (isPageFont(key)) {
    const f = PAGE_FONTS[key];
    if (!f.web) return null;
    const [face, ...near] = f.family
      .split(",")
      .map((x) => x.trim().replace(/"/g, "'"));
    return {
      face: face!,
      near: near.join(","),
      weight: f.weight,
      ls: f.tracking ? `${f.tracking}em` : "0",
      scale: /Narrow|Condensed/i.test(f.family) ? 1.3 : 1,
      upper: false,
      css: `@font-face{font-family:${face};src:url(${app}/fonts/brand/${f.web}) format('woff');font-weight:${f.weight};font-display:swap}`,
    };
  }
  const id = customFontId(key);
  const font = id
    ? await db.brandFont.findFirst({
        where: { id, organizationId },
        select: { id: true, format: true },
      })
    : null;
  if (!font || !isFontFormat(font.format)) return null;
  const face = `'Evoly ${font.id}'`;
  return {
    face,
    near: SYSTEM_SANS,
    weight: 400,
    ls: "0",
    scale: 1,
    upper: false,
    css: `@font-face{font-family:${face};src:url(${app}/api/public/fonts/${font.id}) format('${FONT_FILE_TYPES[font.format].css}');font-display:swap}`,
  };
}

/**
 * RG-BRD-02 : marque de l'organisation dans les e-mails aux acheteurs et les PDF (Pro), sinon thème Evoly (RG-BRD-03).
 * Pour l'e-mail d'un événement (RG-BRD-05), ses réglages remplacent ceux de la marque, réglage par réglage, comme sur
 * sa page : la couleur du bouton (la sienne, sinon la teinte de son style prêt, celle du billet), la police des titres,
 * l'arrondi, et en haut ce que la page montre (la photo en bannière ou en plein écran ; l'affiche, en vignette à côté
 * de l'événement).
 */
export async function emailBrandFor(
  organizationId: string,
  eventId?: string | null,
  /** Les réglages de l'Apparence pas encore enregistrés (son aperçu de l'e-mail). */
  draft?: LookDraft,
): Promise<EmailBrand> {
  const [stored, storedEvent] = await Promise.all([
    db.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: {
        name: true,
        contactEmail: true,
        brand: true,
        subscription: { select: PLAN_SUBSCRIPTION_SELECT },
      },
    }),
    eventId
      ? db.event.findFirst({
          where: { id: eventId, organizationId },
          select: EVENT_LOOK,
        })
      : null,
  ]);
  const org = { ...stored, brand: withDraft(stored.brand, draft?.brand) };
  const event = storedEvent ? withDraft(storedEvent, draft?.event) : null;
  const features = (await getPlans())[
    effectivePlan(org.subscription, new Date())
  ].features;
  const branded = hasFeature(features, "BRANDING");
  const b = branded ? themeForEvent(org.brand, event) : null;
  const style = isColorStyle(b?.colorStyle) ? b.colorStyle : null;
  const accent =
    b?.accentColor ??
    b?.primaryColor ??
    (style ? COLOR_STYLE_TICKET[style] : null);
  const logo = await brandImageBytes(b?.logoUrl ?? null, [
    "image/png",
    "image/jpeg",
    "image/webp",
  ] as const);
  return {
    fromName: b?.emailFromName ?? b?.displayName ?? org.name,
    replyTo: b?.emailReplyTo ?? org.contactEmail ?? undefined,
    logoUrl: b?.logoUrl ?? null,
    logoSize: logo ? imageSize(logo.bytes) : null,
    accent,
    accentInk: accent ? inkOn(accent) : null,
    primary: b?.primaryColor ?? null,
    primaryInk: b?.primaryColor ? inkOn(b.primaryColor) : null,
    buttonRadius: controlRadiusFor(b?.radius),
    headingFont:
      b?.headingFont && isBrandFont(b.headingFont)
        ? BRAND_FONTS[b.headingFont].family
        : null,
    titleFont: await titleFontFor(organizationId, b?.headingFont),
    look:
      event && branded
        ? lookOf(event, appearanceFor(org.brand, event).layout)
        : undefined,
    showPoweredBy: !(
      hasFeature(features, "REMOVE_EVOLY_BRANDING") &&
      (org.brand?.hideEvolyBranding ?? false) // sans marque réglée, la mention Evoly reste (formule unique)
    ),
  };
}

/** Le haut de la page, dans l'e-mail : la photo pour la bannière et le plein écran, l'affiche pour l'affiche. */
function lookOf(
  event: {
    id: string;
    coverImageUrl: string | null;
    posterImageUrl: string | null;
  },
  layout: Parameters<typeof effectiveLayout>[0],
): MailLook {
  const shown = effectiveLayout(layout, {
    photo: event.coverImageUrl,
    poster: event.posterImageUrl,
  });
  return {
    image: shown === "banner" || shown === "full" ? eventImage(event) : null,
    poster: shown === "poster" ? eventPoster(event) : null,
  };
}

type ImageType = NonNullable<ReturnType<typeof sniffImage>>;

/** Octets d'une image de la marque (logo, favicon) dans l'un des formats acceptés : fichier local, sinon téléchargé. */
export async function brandImageBytes<T extends ImageType>(
  url: string | null,
  types: readonly T[],
): Promise<{ bytes: Uint8Array; type: T } | null> {
  if (!url) return null;
  try {
    const prefix = publicFileUrl("");
    let bytes: Uint8Array | null = null;
    if (url.startsWith(prefix))
      bytes = (await readLocalFile(url.slice(prefix.length)))?.bytes ?? null;
    if (!bytes) {
      const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
      bytes = res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
    }
    const type = bytes ? sniffImage(bytes) : null;
    return bytes && type && (types as readonly ImageType[]).includes(type)
      ? { bytes, type: type as T }
      : null;
  } catch {
    return null;
  }
}

/** Octets du logo pour le PDF (PNG ou JPEG ; WebP non pris en charge par les PDF standard). */
export function logoBytes(url: string | null) {
  return brandImageBytes(url, ["image/png", "image/jpeg"] as const);
}
