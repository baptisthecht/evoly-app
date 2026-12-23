/** Adresse du site d'Evoly (le logo, les liens légaux). */
export const siteUrl = () =>
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://evoly.me";

/** Lien dans le texte des écrans de connexion (« Mot de passe oublié ? ») : la forme « .link » de la maquette. */
export const LIEN =
  "rounded-sm font-medium text-ink underline decoration-[var(--line-strong)] decoration-1 underline-offset-[0.28em] " +
  "transition-[text-decoration-color] hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 " +
  "focus-visible:outline-[var(--focus-ring)]";
