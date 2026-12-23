"use client";

import { ButtonTabs } from "@/components/ui/ButtonTabs";
import type { ReactNode } from "react";
import { TabCount, UnderlineTabs, underlineTab } from "./SectionTabs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  activeEventTab,
  type EventTab,
  type HiddenFeature,
} from "./eventTabItems";
import { PlusIcon } from "@/components/ui/icons";

const under = (path: string, href: string) =>
  path === href || path.startsWith(`${href}/`);

function useActive(tabs: EventTab[], hidden: HiddenFeature[]) {
  const path = (usePathname() ?? "").replace(/\/$/, "");
  const active = activeEventTab(tabs, hidden, path);
  const tab = tabs.find((x) => x.key === active)!;
  const here = hidden.find((h) => h.tab === active && under(path, h.href));
  return {
    path,
    active,
    items: here
      ? [...tab.items, { label: here.label, href: here.href }]
      : tab.items,
    toAdd: hidden.filter((h) => h.tab === active && h !== here),
  };
}

/** Rangée principale des onglets, dans la bande d'en-tête : le trait de l'onglet actif repose sur son filet. */
export function EventTabs({
  tabs,
  hidden,
}: {
  tabs: EventTab[];
  hidden: HiddenFeature[];
}) {
  const t = useTranslations("nav");
  const { active } = useActive(tabs, hidden);
  return (
    <UnderlineTabs label={t("eventSections")}>
      {tabs.map((x) => (
        <Link
          key={x.key}
          href={x.href}
          aria-current={x.key === active ? "page" : undefined}
          className={underlineTab(x.key === active)}
        >
          {x.label}
          {/* au téléphone, sans le nombre (maquette « Sur téléphone ») */}
          {x.count ? (
            <TabCount value={x.count} className="max-sm:hidden" />
          ) : null}
        </Link>
      ))}
    </UnderlineTabs>
  );
}

/** Pages de la partie ouverte (seconde rangée, dans le contenu), avec les fonctionnalités à ajouter. */
export function EventSubTabs({
  tabs,
  hidden,
}: {
  tabs: EventTab[];
  hidden: HiddenFeature[];
}) {
  const t = useTranslations("nav");
  const { items, toAdd } = useActive(tabs, hidden);
  if (items.length <= 1 && !toAdd.length) return null;
  // refonte A3 (maquettes UIUX/) : la rangée de la page, onglets en boutons à gauche ; le bouton de la page (BarActions)
  // se place à droite sur la même ligne, dans la grille de la mise en page de l'événement
  return (
    <div
      data-subtabs=""
      className="flex min-w-0 flex-wrap items-center gap-2 sm:col-start-1 sm:row-start-1"
    >
      <ButtonTabs
        label={t("sectionPages")}
        items={items.map((i) => ({ href: i.href, label: i.label }))}
      />
      {toAdd.length ? (
        <details className="relative">
          <summary className="evoly-corner inline-flex h-[var(--h-m)] cursor-pointer list-none items-center gap-2 rounded-[999px] border border-dashed border-line-strong px-4 text-[0.875rem] font-medium text-ink-soft transition-colors duration-[var(--motion-base)] hover:text-ink [&::-webkit-details-marker]:hidden">
            <PlusIcon className="size-[1.125rem] shrink-0" />
            {t("addFeature")}
          </summary>
          <ul className="evoly-corner absolute z-20 mt-1 grid w-72 gap-px rounded-[var(--r-md)] bg-surface-raised p-1.5 shadow-[var(--shadow-float)] ring-1 ring-line">
            {toAdd.map((h) => (
              <li key={h.key}>
                <Link
                  href={h.href}
                  className="evoly-corner grid rounded-[var(--r-sm)] px-2.5 py-2 hover:bg-surface-hover"
                >
                  <span className="text-[0.875rem] font-medium">{h.label}</span>
                  <span className="text-[0.8125rem] text-ink-soft">
                    {h.hint}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

/**
 * Boutons de la page, à droite des onglets en boutons (rangée « .bar » des maquettes) : « Nouveau tarif », « Enregistré »…
 * À placer en premier dans la page ; sur téléphone, sous les onglets.
 */
export function BarActions({ children }: { children: ReactNode }) {
  return (
    <div
      data-bar=""
      className="flex flex-wrap items-center gap-3 sm:col-start-2 sm:row-start-1 sm:justify-self-end"
    >
      {children}
    </div>
  );
}
