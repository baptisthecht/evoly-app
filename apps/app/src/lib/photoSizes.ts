/**
 * Photos à la taille de l'écran (docs/A_FAIRE.md) : le navigateur choisit, parmi ces largeurs, celle qu'il lui faut ; le
 * serveur la prépare à la première demande et la garde (server/photoSizes.ts). Une photo importée fait jusqu'à 2 400 px.
 */
export const PHOTO_WIDTHS = [320, 480, 640, 960, 1280, 1920, 2400] as const;

/** Nos fichiers importés seulement, demandés à la page où l'on est : pas de connexion de plus vers app.evoly.me. */
const OURS =
  /^https?:\/\/[^/]+(\/files\/(?:events|orgs)\/[a-z0-9/_.-]+\.(?:jpg|png|webp))$/;

/** Une photo à une largeur donnée ; une adresse que l'app ne sert pas (bucket public) reste telle quelle. */
export function photoAt(url: string, width: (typeof PHOTO_WIDTHS)[number]) {
  const path = OURS.exec(url)?.[1];
  return path ? `${path}?w=${width}` : url;
}

/** `src` et `srcSet` d'une photo ; `srcSet` absent quand l'app ne la sert pas. */
export function photoSources(url: string): { src: string; srcSet?: string } {
  if (!OURS.test(url)) return { src: url };
  return {
    src: photoAt(url, 960),
    srcSet: PHOTO_WIDTHS.map((w) => `${photoAt(url, w)} ${w}w`).join(", "),
  };
}
