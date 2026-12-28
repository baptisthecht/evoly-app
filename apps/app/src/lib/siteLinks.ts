import type { Locale } from "@evoly/i18n";

/**
 * Où un acheteur voit un lien vers le site d'Evoly : le support de l'étiquette (`utm_medium`) et la page qu'il ouvre.
 * Ce qui propose de vendre ses billets mène à la création rapide, la mention « Billetterie propulsée par Evoly » à
 * l'accueil (docs/SEO.md, « Billetteries des organisateurs »).
 */
const PLACES = {
  /** « Vous organisez aussi ? », après une commande (page des billets). */
  confirmation: { medium: "referral", page: "start/" },
  /** « Vous organisez aussi ? », dans l'e-mail des billets. */
  "email-billets": { medium: "email", page: "start/" },
  /** La mention au pied des billetteries. */
  mention: { medium: "referral", page: "" },
  /** La mention au pied des e-mails aux acheteurs. */
  "email-mention": { medium: "email", page: "" },
  /** La mention dans un pass Wallet. */
  pass: { medium: "referral", page: "" },
} as const;

export type BuyerPlace = keyof typeof PLACES;

/** La source commune de ces liens (`utm_source`), telle qu'elle s'affiche dans Administration › Acquisition. */
export const BUYER_SOURCE = "billets";

/**
 * Le site d'Evoly vu par un acheteur, dans sa langue (RG-BRD-08). L'étiquette est la même pour tout le monde : elle dit
 * à quel endroit le lien se trouvait, jamais qui l'a ouvert, ni l'organisateur, ni l'événement, ni la commande. Les
 * pages des acheteurs, elles, ne sont pas mesurées (RG-RGPD-04).
 */
export function buyerSiteLink(place: BuyerPlace, locale: Locale): string {
  const { medium, page } = PLACES[place];
  const url = new URL(
    (locale === "fr" ? "/" : `/${locale}/`) + page,
    process.env.NEXT_PUBLIC_SITE_URL || "https://evoly.me",
  );
  url.searchParams.set("utm_source", BUYER_SOURCE);
  url.searchParams.set("utm_medium", medium);
  url.searchParams.set("utm_campaign", place);
  return url.toString();
}
