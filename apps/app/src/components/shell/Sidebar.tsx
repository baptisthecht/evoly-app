"use client";

import type { ReactNode } from "react";
import { Logo } from "../Brand";
import { useTranslations } from "next-intl";
import { TabBarExtras } from "./TabBar";

/**
 * Coquille de l'espace organisateur : sur ordinateur, une barre latérale à l'encre, le jour comme la nuit (nouvelle
 * charte, UIUX/appli-charte) ;
 * sur téléphone, une barre d'onglets flottante (organisation ou événement), avec
 * le sélecteur d'organisation et le compte dans sa feuille « Plus ».
 */
export function Shell({
  nav,
  orgSwitcher,
  orgSwitcherPhone,
  account,
  footer,
  bell,
  header,
  tabBar,
  children,
}: {
  nav: ReactNode;
  orgSwitcher: ReactNode;
  /** Le sélecteur sans le compte, pour la feuille « Plus » du téléphone (qui montre le compte à part). */
  orgSwitcherPhone?: ReactNode;
  account: ReactNode;
  /** Pied de la barre latérale : la personne connectée et son rôle (ordinateur). */
  footer?: ReactNode;
  /** Notifications : dans la feuille « Plus » du téléphone (sur ordinateur, dans le menu de l'organisation). */
  bell?: ReactNode;
  /** Bande d'en-tête pleine largeur au-dessus du contenu (en-tête d'un événement). */
  header?: ReactNode;
  /** Barre d'onglets du téléphone (emplacement parallèle, selon la page). */
  tabBar?: ReactNode;
  children: ReactNode;
}) {
  const accountLabel = useTranslations("nav")("tabBarAccount");
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[var(--sidebar-width)_minmax(0,1fr)]">
      {/* nouvelle charte (« .side ») : 248 px, le logo, le sélecteur d'organisation, la liste des pages ; la nuit, un
          filet la sépare du contenu, de la même encre */}
      <aside className="theme-sidebar hidden px-3 pt-6 pb-4 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-6 lg:shadow-[var(--sidebar-edge)]">
        <div className="px-3 pt-1">
          <Logo className="block h-auto w-[5.5rem] text-ink" />
        </div>
        <div>{orgSwitcher}</div>
        <div className="-mx-3 min-h-0 flex-1 overflow-y-auto px-3">{nav}</div>
        {footer}
      </aside>

      {/* sur téléphone (maquette « Sur téléphone ») : pas de barre en haut, la page commence par son titre ; la cloche
          est dans la feuille « Plus » */}
      <div className="min-w-0 max-lg:pt-[env(safe-area-inset-top,0px)]">
        {header}
        <main className="px-5 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+7rem)] sm:px-8 lg:px-12 lg:pt-8 lg:pb-[max(env(safe-area-inset-bottom),3rem)]">
          <div className="mx-auto max-w-[var(--content-max)]">{children}</div>
        </main>
      </div>
      <TabBarExtras.Provider
        value={
          <>
            {orgSwitcherPhone ?? orgSwitcher}
            {bell}
            {/* le compte, replié : il s'ouvre d'un toucher (nom, langue, déconnexion, sécurité) */}
            <details className="group evoly-corner rounded-[var(--r-lg)] bg-surface-sunken px-3 py-1">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-medium [&::-webkit-details-marker]:hidden">
                {accountLabel}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="size-4 transition-transform group-open:rotate-180"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </summary>
              <div className="pb-2">{account}</div>
            </details>
          </>
        }
      >
        {tabBar}
      </TabBarExtras.Provider>
    </div>
  );
}
