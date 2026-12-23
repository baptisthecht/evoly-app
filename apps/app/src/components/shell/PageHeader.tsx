import type { ReactNode } from "react";
import { cn } from "../ui/cn";
import { SectionTabs, type SectionTab } from "./SectionTabs";

/**
 * En-tête de chaque page (nouvelle charte, UIUX/appli-charte « .page-head ») : le titre en Stack Sans Headline, 28 px,
 * graisse 400, à gauche, un ou deux boutons à droite, sans filet ; avec onglets, le titre et les boutons sur une rangée,
 * puis les onglets soulignés, posés sur un filet.
 */
export function PageHeader({
  title,
  tabs,
  tabsLabel = "",
  actions,
  eyebrow,
  badge,
  meta,
}: {
  title: ReactNode;
  tabs?: SectionTab[];
  tabsLabel?: string;
  actions?: ReactNode;
  eyebrow?: ReactNode;
  badge?: ReactNode;
  meta?: ReactNode;
}) {
  const withTabs = !!tabs?.length;
  // une fiche (fil d'Ariane au-dessus) : l'en-tête d'un événement (« .ehead ») : le fil en 12,5 px, le titre en 21 px
  const detail = !!eyebrow;
  return (
    // sur téléphone : le même titre et ses boutons, 20 px du bord
    <div
      className={cn(
        "bg-surface px-5 sm:px-8 lg:px-12",
        withTabs && "shadow-[inset_0_-1px_0_var(--line)]",
      )}
    >
      <div
        className={cn(
          "mx-auto max-w-[var(--content-max)] pt-3 lg:pt-8",
          !detail && !withTabs && "flex items-center",
        )}
      >
        <div
          className={cn(
            "flex w-full flex-wrap justify-between gap-x-5 gap-y-2",
            // sur ordinateur, le titre en haut, à la hauteur des boutons (maquette : tous deux à 32 px) ; au téléphone, centré
            detail ? "items-start" : "items-center lg:items-start",
          )}
        >
          <div className={cn("grid min-w-0", detail ? "gap-2" : "gap-0.5")}>
            {eyebrow}
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="min-w-0 font-display text-[1.75rem] leading-[1.15] font-normal tracking-[-0.01em] text-balance break-words">
                {title}
              </h1>
              {badge}
            </div>
            {meta}
          </div>
          {actions ? (
            // sur téléphone, les boutons sans icône (maquette : « Exporter »), sauf une icône seule (« + », data-keep)
            <div className="flex flex-wrap items-center gap-3 max-lg:[&_svg:not([data-keep])]:hidden">
              {actions}
            </div>
          ) : null}
        </div>
        {withTabs ? <SectionTabs tabs={tabs!} label={tabsLabel} /> : null}
      </div>
    </div>
  );
}
