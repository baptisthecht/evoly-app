import type { ReactNode } from "react";
import { cn } from "../ui/cn";
import { SectionTabs, type SectionTab } from "./SectionTabs";

/**
 * En-tête de chaque page (nouvelle charte, UIUX/appli-charte « .page-head ») : le titre en Stack Sans Headline, 28 px,
 * graisse 400, à gauche, un ou deux boutons à droite, sans filet ; avec onglets, le titre et les boutons sur une rangée,
 * puis les onglets soulignés, posés sur un filet. Une fiche (un événement) : le fil d'Ariane au-dessus, le statut après
 * le titre, une ligne d'informations dessous ; ses onglets peuvent venir d'ailleurs (`tabsNode`).
 */
export function PageHeader({
  title,
  tabs,
  tabsLabel = "",
  actions,
  eyebrow,
  badge,
  meta,
  tabsNode,
  actionsDesktop = false,
}: {
  title: ReactNode;
  tabs?: SectionTab[];
  tabsLabel?: string;
  actions?: ReactNode;
  eyebrow?: ReactNode;
  badge?: ReactNode;
  meta?: ReactNode;
  /** Onglets déjà construits (ceux d'un événement), à la place de `tabs`. */
  tabsNode?: ReactNode;
  /** Les boutons seulement sur ordinateur (un événement au téléphone, maquette « Sur téléphone » : aucun bouton). */
  actionsDesktop?: boolean;
}) {
  const withTabs = !!tabs?.length || !!tabsNode;
  // une fiche (fil d'Ariane au-dessus) : l'en-tête d'un événement (« .ehead ») : le fil en 12,5 px, le titre en 21 px
  const detail = !!eyebrow;
  return (
    // sur téléphone : le même titre et ses boutons, 20 px du bord
    // le filet des onglets est porté par leur rangée, à la largeur du contenu (maquette « .tabs »)
    <div className="bg-surface px-5 sm:px-8 lg:px-12">
      <div
        className={cn(
          // maquettes : 24 px au-dessus du titre au téléphone, 32 px sur ordinateur
          "mx-auto max-w-[var(--content-max)] pt-6 lg:pt-8",
          !detail && !withTabs && "flex items-center",
        )}
      >
        {/* une fiche (« .crumbs ») : le fil au-dessus de la rangée du titre et des boutons, 8 px plus haut ; sa ligne de
            21 px (14 px, interligne 1,5), comme la maquette */}
        {eyebrow ? (
          <div className="mb-2 text-[0.875rem] leading-[1.5]">{eyebrow}</div>
        ) : null}
        <div
          className={cn(
            "flex w-full flex-wrap justify-between gap-x-5 gap-y-2",
            // sur ordinateur, le titre en haut, à la hauteur des boutons (maquette : tous deux à 32 px) ; au téléphone, centré
            detail ? "items-start" : "items-center lg:items-start",
          )}
        >
          <div className={cn("grid min-w-0", detail ? "gap-2" : "gap-0.5")}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h1 className="min-w-0 font-display text-[1.75rem] leading-[1.15] font-normal tracking-[-0.01em] text-balance break-words">
                {title}
              </h1>
              {badge}
            </div>
            {meta}
          </div>
          {actions ? (
            // sur téléphone, les boutons sans icône (maquette : « Exporter »), sauf une icône seule (« + », data-keep)
            <div
              className={cn(
                "flex flex-wrap items-center gap-3 max-lg:[&_svg:not([data-keep])]:hidden",
                actionsDesktop && "max-lg:hidden",
              )}
            >
              {actions}
            </div>
          ) : null}
        </div>
        {tabsNode ??
          (tabs?.length ? <SectionTabs tabs={tabs} label={tabsLabel} /> : null)}
      </div>
    </div>
  );
}
