/** Réseaux sociaux et site web d'une organisation (page Marque), dans l'ordre de la page Marque, adresses https seules. */
export const SOCIAL_KEYS = [
  "website",
  "instagram",
  "facebook",
  "tiktok",
  "linkedin",
  "youtube",
] as const;
export type SocialKey = (typeof SOCIAL_KEYS)[number];

/** Noms propres des réseaux ; le site web prend le texte traduit de la page. */
export const SOCIAL_NAMES: Record<Exclude<SocialKey, "website">, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
  youtube: "YouTube",
};

export function brandSocials(
  links: unknown,
): Array<readonly [SocialKey, string]> {
  const all = (links && typeof links === "object" ? links : {}) as Record<
    string,
    unknown
  >;
  return SOCIAL_KEYS.flatMap((k) => {
    const href = all[k];
    return typeof href === "string" && href.startsWith("https://")
      ? [[k, href] as const]
      : [];
  });
}
