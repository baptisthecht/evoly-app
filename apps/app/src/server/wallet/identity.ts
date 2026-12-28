import "server-only";
import {
  appearanceFor,
  effectiveLayout,
  effectivePlan,
  hasFeature,
  isColorStyle,
  joinLicences,
  organizerName,
  ticketLook,
} from "@evoly/core";
import { db } from "@/lib/db";
import { PLAN_SUBSCRIPTION_SELECT } from "@/server/planSelect";
import { themeForEvent, withDraft, type LookDraft } from "../brand";
import { getPlans } from "../plans";
import { WHITE, ticketColors, type TicketColors } from "../ticketDesign/colors";
import { initialOf } from "../ticketDesign/model";
import { logoPixels } from "./images";

/**
 * Licence de spectacle d'un billet (RG-ORG-09, RG-EVT-17) : les numéros de l'organisation et du producteur invité, et
 * l'organisateur avec sa raison sociale. Absente sans numéro : le billet et les pass ne changent pas.
 */
export interface TicketLicence {
  numbers: string;
  organizer: string;
}

/** Ce que la marque donne au pass, avec la règle de la page des billets et du PDF (RG-BRD-02, RG-BRD-03). */
export interface WalletBrandInput {
  /** Nom affiché de la marque (Pro), sinon nom de l'organisation. */
  name: string;
  /** Logo et favicon de la marque (Pro). */
  logoUrl: string | null;
  iconUrl: string | null;
  /**
   * Couleurs (Pro) : celles de l'événement, réglage par réglage, sinon celles de la marque ; sans couleur réglée, celle
   * du style prêt (RG-BRD-05).
   */
  primary: string | null;
  accent: string | null;
  /** Fond de la page de l'événement, sinon de la marque. */
  page: string | null;
  /** Faux en Free : thème et logo d'Evoly. */
  branded: boolean;
  /** Une marque est réglée (nom affiché, logo ou couleur, de la marque ou de l'événement) ; sinon le thème d'Evoly. */
  custom: boolean;
  /** Mention « Billetterie Evoly », comme sur la page et le PDF. */
  poweredBy: boolean;
  /** Police des titres de l'événement, sinon de la marque : sur le nom de l'événement seulement. */
  headingFont: string | null;
  /** Adresse de contact de l'organisation, affichée aux participants. */
  contact: string | null;
  /**
   * Photo de l'événement, en haut du billet et en fond du pass Apple, quand sa page l'a en bannière ou en plein écran
   * (RG-BRD-05) ; en bandeau de la carte Google.
   */
  photo: string | null;
  licence?: TicketLicence;
}

/** Place du logo de la marque sur le billet et les pass. */
export interface LogoPlacement {
  /** Sur sa pastille ; sinon à même la couleur de l'événement (un logo blanc, par exemple). */
  chip: boolean;
  /**
   * Logo opaque (un JPEG, par exemple) : la pastille prolonge son propre fond, blanc, noir ou en dégradé, au lieu d'un
   * cadre blanc autour.
   */
  opaque: boolean;
}

/**
 * Logo de la marque sur le billet et les pass (maquette `UIUX/billets-wallet.html`) : sur sa pastille blanche, sauf un
 * logo fait pour un fond foncé (un logo blanc, par exemple), qui ressort à même la couleur de l'événement. Un logo
 * opaque devient lui-même la pastille. null : rien de lisible (ni sur le blanc ni sur la couleur, ou rien sur son
 * propre fond), la pastille prend l'initiale.
 */
export function logoPlacement(
  rgba: Uint8Array,
  band: string,
): LogoPlacement | null {
  const onWhite = logoVisibleShare(rgba, WHITE);
  if (onWhite === null) return null;
  if (opaqueShare(rgba) >= 0.98)
    return ownBackgroundShare(rgba) > 0 ? { chip: true, opaque: true } : null;
  const onBand = logoVisibleShare(rgba, band) ?? 0;
  if (onWhite >= 0.5 || onWhite >= onBand)
    return onWhite > 0 ? { chip: true, opaque: false } : null;
  return { chip: false, opaque: false };
}

/** Identité du billet PDF et des pass Apple et Google (maquette `UIUX/billets-wallet.html`). */
export interface WalletIdentity {
  name: string;
  /** Logo de la marque, sur sa pastille blanche (chip) ou à même la couleur ; null : l'initiale ou l'anneau d'Evoly. */
  logo: {
    url: string;
    chip: boolean;
    opaque: boolean;
    /** Un logo blanc, à même la couleur, se lit aussi sur l'aplat de la carte Google. */
    onGoogle: boolean;
  } | null;
  /** Initiale de la pastille, sans logo. */
  initial: string | null;
  /** Aucune marque réglée : le thème d'Evoly, l'anneau de son logo dans la pastille (RG-BRD-03). */
  evoly: boolean;
  /** Favicon de la marque ; null : l'icône d'Evoly. */
  iconUrl: string | null;
  /** Couleur profonde tirée de la couleur de l'événement, ses libellés et l'aplat de Google. */
  colors: TicketColors;
  headingFont: string | null;
  contact: string | null;
  poweredBy: boolean;
  /** Photo de l'événement (bannière ou plein écran) : en haut du pass Apple, en bandeau de la carte Google. */
  photo: string | null;
  licence?: TicketLicence;
}

/** RG-BRD-02 : marque de l'organisation (Pro) avec le style propre de l'événement, sinon thème Evoly (RG-BRD-03). */
export async function walletBrandInput(
  organizationId: string,
  eventId: string | null,
  /** Les réglages de l'Apparence pas encore enregistrés (ses aperçus du billet et du pass). */
  draft?: LookDraft,
): Promise<WalletBrandInput> {
  const stored = await db.organization.findUniqueOrThrow({
    where: { id: organizationId },
    select: {
      name: true,
      legalName: true,
      licenceNumbers: true,
      contactEmail: true,
      brand: {
        select: {
          displayName: true,
          logoUrl: true,
          faviconUrl: true,
          primaryColor: true,
          accentColor: true,
          backgroundColor: true,
          headingFont: true,
          hideEvolyBranding: true,
          layout: true,
          colorStyle: true,
        },
      },
      subscription: { select: PLAN_SUBSCRIPTION_SELECT },
    },
  });
  const org = { ...stored, brand: withDraft(stored.brand, draft?.brand) };
  const features = (await getPlans())[
    effectivePlan(org.subscription, new Date())
  ].features;
  const branded = hasFeature(features, "BRANDING");
  const storedEvent = eventId
    ? await db.event.findUnique({
        where: { id: eventId },
        select: {
          producerLicence: true,
          primaryColor: true,
          accentColor: true,
          backgroundColor: true,
          headingFont: true,
          layout: true,
          colorStyle: true,
          coverImageUrl: true,
          posterImageUrl: true,
        },
      })
    : null;
  const event =
    branded && storedEvent ? withDraft(storedEvent, draft?.event) : null;
  const theme = branded ? themeForEvent(org.brand, event) : null;
  const brand = branded ? org.brand : null;
  // la teinte du style prêt et la photo de l'événement, dans la limite du dessin validé (RG-BRD-05)
  const photo = event?.coverImageUrl ?? null;
  const look = ticketLook({
    layout: effectiveLayout(appearanceFor(brand, event).layout, {
      photo,
      poster: event?.posterImageUrl ?? null,
    }),
    colorStyle: isColorStyle(theme?.colorStyle) ? theme.colorStyle : null,
    color: theme?.primaryColor ?? null,
    photo,
  });
  const name = brand?.displayName ?? org.name;
  const licence = joinLicences(
    org.licenceNumbers,
    storedEvent?.producerLicence,
  );
  return {
    name,
    ...(licence
      ? {
          licence: {
            numbers: licence,
            organizer: organizerName(name, org.legalName),
          },
        }
      : {}),
    logoUrl: brand?.logoUrl ?? null,
    iconUrl: brand?.faviconUrl ?? null,
    primary: branded ? look.color : null,
    accent: theme?.accentColor ?? null,
    page: theme?.backgroundColor ?? null,
    branded,
    custom: branded && !!(brand?.displayName || brand?.logoUrl || look.color),
    poweredBy: !(
      hasFeature(features, "REMOVE_EVOLY_BRANDING") &&
      (org.brand?.hideEvolyBranding ?? false) // sans marque réglée, la mention Evoly reste (formule unique)
    ),
    headingFont: theme?.headingFont ?? null,
    contact: org.contactEmail ?? null,
    photo: branded ? look.photo : null,
  };
}

// luminance relative (WCAG), comme contrastRatio de @evoly/ui, par composante de 0 à 255
const LINEAR = Array.from({ length: 256 }, (_, c) => {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});
const luminance = (r: number, g: number, b: number) =>
  0.2126 * LINEAR[r]! + 0.7152 * LINEAR[g]! + 0.0722 * LINEAR[b]!;

/** Part des pixels sans transparence (opaques à 98 % au moins). */
function opaqueShare(rgba: Uint8Array): number {
  let n = 0;
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i]! >= 250) n++;
  return n / (rgba.length / 4);
}

/**
 * Part des pixels d'un logo opaque qui ressortent sur son propre fond, la teinte la plus étendue (3:1 au moins) : 0
 * pour une image unie.
 */
function ownBackgroundShare(rgba: Uint8Array): number {
  const bins = new Array<number>(32).fill(0);
  const sums = new Array<number>(32).fill(0);
  const lums: number[] = [];
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const l = luminance(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!);
    const b = Math.min(31, Math.floor(l * 32));
    bins[b]!++;
    sums[b]! += l;
    lums.push(l);
  }
  const top = bins.indexOf(Math.max(...bins));
  const lb = sums[top]! / bins[top]!;
  const visible = lums.filter(
    (l) => (Math.max(l, lb) + 0.05) / (Math.min(l, lb) + 0.05) >= 3,
  ).length;
  return visible / lums.length;
}

/**
 * Part des pixels visibles du logo (opaques à 50 % au moins) qui ressortent sur un fond, avec un contraste de 3:1 au
 * moins (WCAG 1.4.11, éléments graphiques). null : aucun pixel visible.
 */
export function logoVisibleShare(
  rgba: Uint8Array,
  background: string,
): number | null {
  const n = Number.parseInt(background.slice(1), 16);
  const lb = luminance((n >> 16) & 255, (n >> 8) & 255, n & 255);
  let seen = 0;
  let visible = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3]! < 128) continue;
    seen++;
    const l = luminance(rgba[i]!, rgba[i + 1]!, rgba[i + 2]!);
    if ((Math.max(l, lb) + 0.05) / (Math.min(l, lb) + 0.05) >= 3) visible++;
  }
  return seen ? visible / seen : null;
}

/**
 * Identité d'un billet : la couleur de l'événement (sinon de la marque, sinon le thème d'Evoly) en couleur profonde, le
 * logo de la marque sur sa pastille s'il se lit, sinon l'initiale, sinon l'anneau d'Evoly sans marque (RG-BRD-02,
 * RG-BRD-03). `logo` : pixels du logo de la marque, null s'il n'y en a pas ou s'il est illisible.
 */
export function walletIdentity(
  b: WalletBrandInput,
  logo: Uint8Array | null,
): WalletIdentity {
  const colors = ticketColors(b.primary, b.accent);
  const placement =
    b.branded && b.logoUrl && logo ? logoPlacement(logo, colors.from) : null;
  return {
    name: b.name,
    logo: placement
      ? {
          url: b.logoUrl!,
          ...placement,
          onGoogle:
            (logoVisibleShare(logo!, colors.google.background) ?? 0) >= 0.5,
        }
      : null,
    initial: initialOf(b.name),
    evoly: !b.custom,
    iconUrl: b.branded ? b.iconUrl : null,
    colors,
    headingFont: b.headingFont,
    contact: b.contact,
    poweredBy: b.poweredBy,
    photo: b.photo,
    licence: b.licence,
  };
}

/** Identité du pass d'un billet : marque et style de son événement, logo mesuré sur le fond. */
export async function walletIdentityFor(
  organizationId: string,
  eventId: string | null,
): Promise<WalletIdentity> {
  const input = await walletBrandInput(organizationId, eventId);
  return walletIdentity(
    input,
    input.logoUrl ? await logoPixels(input.logoUrl) : null,
  );
}
