import type { ReactNode } from "react";

/**
 * Rangée d'actions du téléphone, collée au-dessus des onglets (RG-EVT-13) : blanche, un filet au-dessus, à 20 px des
 * bords comme la page, et 12 px entre ses boutons et les onglets, pour ne pas publier en visant un onglet. La coquille laisse sa hauteur sous le contenu, et la cache quand la page montre sa propre barre
 * (`data-page-bar` : « Enregistrer » de l'apparence), pour n'en avoir qu'une à la fois.
 */
export function TabBarRow({ children }: { children: ReactNode }) {
  return (
    <div
      data-tabbar-row=""
      className="bg-surface px-5 py-3 shadow-[inset_0_1px_0_var(--line)] group-has-[[data-page-bar]]/shell:hidden"
    >
      {children}
    </div>
  );
}
