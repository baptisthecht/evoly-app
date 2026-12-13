import "server-only";
import { effectivePlan, hasFeature } from "@evoly/core";
import { inkOn, palette, readableAgainst } from "@evoly/ui";
import { db } from "@/lib/db";
import { PLAN_SUBSCRIPTION_SELECT } from "@/server/planSelect";
import { themeForEvent } from "../brand";
import { getPlans } from "../plans";
import { logoPixels } from "./images";

/** Ce que la marque donne au pass, avec la règle de la page des billets et du PDF (RG-BRD-02, RG-BRD-03). */
export interface WalletBrandInput {
  /** Nom affiché de la marque (Pro), sinon nom de l'organisation. */
  name: string;
  /** Logo et favicon de la marque (Pro). */
  logoUrl: string | null;
  iconUrl: string | null;
  /** Couleurs (Pro) : celles de l'événement, réglage par réglage, sinon celles de la marque. */
  primary: string | null;
  accent: string | null;
  /** Fond de la page de l'événement, sinon de la marque. */
  page: string | null;
  /** Faux en Free : thème et logo d'Evoly. */
  branded: boolean;
  /** Mention « Billetterie Evoly », comme sur la page et le PDF. */
  poweredBy: boolean;
}

/** Identité affichée par le pass Apple et le pass Google. */
export interface WalletIdentity {
  name: string;
  /** Texte à côté du logo : le nom, sauf quand le logo de la marque le porte déjà. */
  logoText: string | null;
  /** Logo de la marque sur le pass ; null : celui d'Evoly (Free) ou aucun (Pro sans logo lisible). */
  logoUrl: string | null;
  evolyLogo: boolean;
  /** Favicon de la marque ; null : l'icône d'Evoly (comme l'onglet du navigateur). */
  iconUrl: string | null;
  background: string;
  foreground: string;
  label: string;
  poweredBy: boolean;
}

/** RG-BRD-02 : marque de l'organisation (Pro) avec le style propre de l'événement, sinon thème Evoly (RG-BRD-03). */
export async function walletBrandInput(
  organizationId: string,
  eventId: string | null,
): Promise<WalletBrandInput> {
  const org = await db.organization.findUniqueOrThrow({
    where: { id: organizationId },
    select: {
      name: true,
      brand: {
        select: {
          displayName: true,
          logoUrl: true,
          faviconUrl: true,
          primaryColor: true,
          accentColor: true,
          backgroundColor: true,
          hideEvolyBranding: true,
        },
      },
      subscription: { select: PLAN_SUBSCRIPTION_SELECT },
    },
  });
  const features = (await getPlans())[
    effectivePlan(org.subscription, new Date())
  ].features;
  const branded = hasFeature(features, "BRANDING");
  const event =
    branded && eventId
      ? await db.event.findUnique({
          where: { id: eventId },
          select: {
            primaryColor: true,
            accentColor: true,
            backgroundColor: true,
          },
        })
      : null;
  const theme = branded ? themeForEvent(org.brand, event) : null;
  const brand = branded ? org.brand : null;
  return {
    name: brand?.displayName ?? org.name,
    logoUrl: brand?.logoUrl ?? null,
    iconUrl: brand?.faviconUrl ?? null,
    primary: theme?.primaryColor ?? null,
    accent: theme?.accentColor ?? null,
    page: theme?.backgroundColor ?? null,
    branded,
    poweredBy: !(
      hasFeature(features, "REMOVE_EVOLY_BRANDING") &&
      (org.brand?.hideEvolyBranding ?? false) // sans marque réglée, la mention Evoly reste (formule unique)
    ),
  };
}

// luminance relative (WCAG), comme contrastRatio de @evoly/ui, par composante de 0 à 255
const LINEAR = Array.from({ length: 256 }, (_, c) => {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});
const luminance = (r: number, g: number, b: number) =>
  0.2126 * LINEAR[r]! + 0.7152 * LINEAR[g]! + 0.0722 * LINEAR[b]!;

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
 * Couleurs et logo du pass. Fond : la couleur principale (charbon sans réglage) ; si moins de la moitié du logo y ressort,
 * le fond de la page, s'il y ressort mieux : le logo y est fait pour être lu. Texte charbon ou blanc (RG-BRD-01). Libellés :
 * la couleur d'accent (sinon principale, rose Evoly sans réglage), ajustée jusqu'à 4,5:1 sur le fond.
 * `logo` : pixels du logo de la marque, null s'il n'y en a pas ou s'il est illisible.
 */
export function walletIdentity(
  b: WalletBrandInput,
  logo: Uint8Array | null,
): WalletIdentity {
  const primary = (b.primary ?? palette.charbon).toUpperCase();
  const page = (b.page ?? palette.creme).toUpperCase();
  const onPrimary = logo ? logoVisibleShare(logo, primary) : null;
  const logoUrl = b.branded && onPrimary !== null ? b.logoUrl : null;
  const background =
    logoUrl &&
    onPrimary! < 0.5 &&
    (logoVisibleShare(logo!, page) ?? 0) > onPrimary!
      ? page
      : primary;
  return {
    name: b.name,
    logoText: logoUrl ? null : b.name,
    logoUrl,
    evolyLogo: !b.branded,
    iconUrl: b.branded ? b.iconUrl : null,
    background,
    foreground: inkOn(background),
    label: readableAgainst(
      b.accent ?? b.primary ?? palette.rose,
      background,
      4.5,
    ),
    poweredBy: b.poweredBy,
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
