"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "./cn";

/**
 * Onglets en boutons, troisième niveau de la navigation (sous les onglets de l'en-tête) :
 * une rangée de pastilles, l'onglet actif en relief, un compteur facultatif ; défile sur téléphone.
 * Actif : l'adresse exacte, sinon le plus long préfixe.
 */
export function ButtonTabs({
  items,
  label,
  current,
}: {
  items: { href: string; label: string; count?: number }[];
  label: string;
  /** Onglet actif imposé (onglets portés par un paramètre de l'adresse, que le chemin ne distingue pas). */
  current?: string;
}) {
  const pathname = usePathname().replace(/\/$/, "");
  const active =
    current ??
    items.find((i) => i.href === pathname)?.href ??
    items
      .filter((i) => pathname.startsWith(`${i.href}/`))
      .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  // nouvelle charte (UIUX/appli-charte, « .segmented.is-m ») : une pilule grise de 42 px, 3 px de marge et 2 px entre les
  // options ; options de 36 px, 16 px de marge, 14 px en graisse 500 ; l'active sur blanc, en graisse 600, avec une ombre
  // fine ; le compteur en gris, après une espace
  return (
    <nav aria-label={label} className="-mx-1 max-w-full overflow-x-auto px-1">
      <ul
        role="list"
        className="evoly-corner inline-flex gap-0.5 rounded-[999px] bg-surface-sunken p-[0.1875rem]"
      >
        {items.map((i) => {
          const on = i.href === active;
          return (
            <li key={i.href} className="flex">
              <Link
                href={i.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "evoly-corner flex min-h-9 items-center rounded-[999px] px-4 text-[0.875rem] whitespace-nowrap transition-colors duration-[var(--motion-base)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)]",
                  on
                    ? "bg-[var(--seg-on)] font-semibold text-ink shadow-[var(--seg-shadow)]"
                    : "font-medium text-ink-soft hover:text-ink",
                )}
              >
                {i.label}
                {i.count != null ? (
                  <>
                    {" "}
                    <span className="text-ink-soft tabular-nums">
                      {i.count}
                    </span>
                  </>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
