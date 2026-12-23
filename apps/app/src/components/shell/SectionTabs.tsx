"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/components/ui/cn";
import { useActiveInView } from "@/components/ui/useActiveInView";

export interface SectionTab {
  label: string;
  href: string;
  /** Pages rattachées à l'onglet (préfixe d'adresse), par exemple une campagne pour « Campagnes ». */
  match?: string;
  /** Nombre dans une pastille grise après le libellé (« À venir 5 »). */
  count?: number;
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
            {x.count != null ? <TabCount value={x.count} /> : null}
          </Link>
        );
      })}
    </UnderlineTabs>
  );
}

/**
 * Onglets soulignés (nouvelle charte, maquette UIUX/appli-charte « .tabs ») : 15 px, graisse 500, 24 px entre eux,
 * 42 px de haut ; l'onglet actif à l'encre, souligné d'un trait de 2 px ; le filet du bas est une ombre intérieure de la
 * rangée (largeur du contenu), pour que le défilement ne coupe ni le filet ni le soulignement.
 */
export function UnderlineTabs({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const row = useActiveInView<HTMLElement>();
  return (
    <nav
      ref={row}
      aria-label={label}
      // 24 px sous le titre (« .page-head », 8 + 16) ; sur téléphone (« .m-tabs »), la rangée va d'un bord à l'autre de l'écran,
      // les onglets à 20 px du bord
      className="mt-6 flex gap-6 overflow-x-auto shadow-[inset_0_-1px_0_var(--line)] [scrollbar-width:none] max-sm:-mx-5 max-sm:mt-4 max-sm:px-5 [&::-webkit-scrollbar]:hidden"
    >
      {children}
    </nav>
  );
}

export const underlineTab = (on: boolean) =>
  on
    ? "relative inline-flex min-h-[var(--h-m)] shrink-0 items-center gap-2 text-[0.9375rem] leading-[1.2] font-medium whitespace-nowrap text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-t-[2px] after:bg-ink"
    : "relative inline-flex min-h-[var(--h-m)] shrink-0 items-center gap-2 text-[0.9375rem] leading-[1.2] font-medium whitespace-nowrap text-ink-soft transition-colors duration-[var(--motion-base)] hover:text-ink";

/** Pastille du nombre d'un onglet (« .count ») : 20 px de haut, 12 px, gris des surfaces. */
export function TabCount({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-grid h-5 min-w-5 place-items-center rounded-full bg-surface-sunken px-1.5 text-[0.75rem] leading-none font-medium text-ink-soft tabular-nums",
        className,
      )}
    >
      {value}
    </span>
  );
}
