import { useEffect, useRef } from "react";

/**
 * Une rangée d'onglets qui défile de côté (au téléphone) amène l'onglet de la page à l'écran, au milieu quand c'est
 * possible : sans cela, « Réglages » s'ouvre avec une rangée arrêtée sur ses premiers onglets, aucun n'étant marqué.
 * Seule la rangée bouge, jamais la page, et seulement quand l'onglet actif change : un défilement à la main est gardé.
 */
export function useActiveInView<T extends HTMLElement>() {
  const row = useRef<T>(null);
  const shown = useRef<string | null>(null);
  useEffect(() => {
    const el = row.current;
    const active = el?.querySelector<HTMLElement>('[aria-current="page"]');
    const href = active?.getAttribute("href") ?? null;
    if (!el || !active || href === shown.current) return;
    shown.current = href;
    if (el.scrollWidth <= el.clientWidth) return;
    const a = active.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    el.scrollLeft += a.left - r.left - (r.width - a.width) / 2;
  });
  return row;
}
