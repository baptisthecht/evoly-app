"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

export interface SectionTab {
  label: string;
  href: string;
  /** Pages rattachées à l'onglet (préfixe d'adresse), par exemple une campagne pour « Campagnes ». */
  match?: string;
}

/** Onglets d'une section dans la bande d'en-tête : même dessin que ceux d'un événement. */
export function SectionTabs({
  tabs,
  label,
}: {
  tabs: SectionTab[];
  label: string;
}) {
  const path = (usePathname() ?? "").replace(/\/$/, "");
  const sp = useSearchParams();
  const score = (tab: SectionTab) => {
    if (tab.match && (path === tab.match || path.startsWith(`${tab.match}/`)))
      return 5000;
    const u = new URL(tab.href, "https://evoly.me");
    const p = u.pathname.replace(/\/$/, "");
    if (path !== p && !path.startsWith(`${p}/`)) return -1;
    for (const [k, v] of u.searchParams) if (sp?.get(k) !== v) return -1;
    return p.length + 1000 * [...u.searchParams].length;
  };
  const scores = tabs.map(score);
  const best = Math.max(...scores);
  return (
    <UnderlineTabs label={label}>
      {tabs.map((x, i) => {
        const on = best >= 0 && scores[i] === best;
        return (
          <Link
            key={x.href}
            href={x.href}
            aria-current={on ? "page" : undefined}
            className={underlineTab(on)}
          >
            {x.label}
          </Link>
        );
      })}
    </UnderlineTabs>
  );
}

/**
 * Onglets soulignés (refonte A3, maquettes UIUX/) : 13,5 px, 24 px entre eux ; l'onglet actif en demi-gras, souligné d'un
 * trait charbon de 2 px posé sur le filet de la bande. Le trait dépasse d'un pixel sous la rangée : la marge négative le
 * pose sur le filet sans qu'il soit coupé par le défilement (téléphone).
 */
export function UnderlineTabs({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <nav
      aria-label={label}
      // sur téléphone (maquette « Sur téléphone », « .ptabs ») : 14 px, 18 px entre les onglets, coupés au bord de l'écran
      className="mt-4 flex gap-6 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {children}
    </nav>
  );
}

export const underlineTab = (on: boolean) =>
  on
    ? "relative inline-flex min-h-[var(--h-m)] shrink-0 items-center gap-2 text-[0.9375rem] leading-[1.2] font-medium whitespace-nowrap text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-t-[2px] after:bg-ink"
    : "relative inline-flex min-h-[var(--h-m)] shrink-0 items-center gap-2 text-[0.9375rem] leading-[1.2] font-medium whitespace-nowrap text-ink-soft transition-colors duration-[var(--motion-base)] hover:text-ink";
