import "server-only";
import { ENCRE, ROSE } from "../ticketDesign/colors";
import { cached, ring, svg, svgPng } from "./passArt";

/**
 * Icône d'Evoly dans les pass (icon.png, quand la marque n'a pas de favicon) : l'anneau rose aux 5/8 du côté, sur
 * l'encre, comme les icônes du logo (`UIUX/logos/final/icones`). Dessinée à la taille voulue, en 1x, 2x et 3x.
 */
export function evolyIcon(size: number): Promise<Uint8Array> {
  return cached(`evoly-icon:${size}`, () =>
    svgPng(
      svg(
        100,
        100,
        size / 100,
        `<rect width="100" height="100" fill="${ENCRE}"/>${ring(18.75, 18.75, 62.5, ROSE)}`,
      ),
    ),
  );
}
