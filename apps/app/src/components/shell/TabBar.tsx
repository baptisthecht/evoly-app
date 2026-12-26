"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "../ui/cn";
import { Picto, type PictoName } from "../ui/Picto";
import { NavGlyph } from "./SideNav";
import { activeTab, type TabBarSection, type TabBarTab } from "./tabBarItems";

/** Durée de la glissade de la feuille « Plus » (ouverture et fermeture). */
const SLIDE_MS = 260;

/** Ce que la coquille ajoute à la feuille « Plus » : le sélecteur d'organisation en haut, le compte en bas. */
export const TabBarExtras = createContext<{
  top: ReactNode;
  bottom: ReactNode;
} | null>(null);

/**
 * Barre d'onglets du téléphone (nouvelle charte, UIUX/appli-charte « .m-tabbar ») : Accueil, Événements, Commandes,
 * Finances et « Plus », qui ouvre le reste de la navigation ; la même dans un événement (ses parties sont dans ses
 * onglets).
 */
export function TabBar({
  label,
  tabs,
  more,
  above,
}: {
  label: string;
  tabs: TabBarTab[];
  more: TabBarSection[];
  /** Une rangée collée au-dessus des onglets (« Aperçu » et « Publier » d'un brouillon). */
  above?: ReactNode;
}) {
  const t = useTranslations("nav");
  const pathname = usePathname() ?? "";
  const extras = useContext(TabBarExtras);
  // feuille « Plus » : montée (open), glissée en place (shown), tirée vers le bas (dy, en pixels)
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const [dy, setDy] = useState(0);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null);
  const sheetId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const still = () =>
    typeof window === "undefined" ||
    !window.matchMedia ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    setOpen(false);
    setShown(false);
    setDy(0);
  }, [pathname]);
  // la hauteur de la barre et de sa rangée (aucune sur un ordinateur), pour ce qui se pose juste au-dessus : le bandeau des
  // cookies, qui laisse ainsi « Aperçu » et « Publier » à l'écran, et les barres d'enregistrement (consent.css)
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const { style } = document.documentElement;
    const measure = () =>
      style.setProperty("--onglets", `${bar.offsetHeight}px`);
    measure();
    const size =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    size?.observe(bar);
    return () => {
      size?.disconnect();
      style.removeProperty("--onglets");
    };
  }, []);
  const show = () => {
    setDy(0);
    setOpen(true);
    if (still()) setShown(true);
    else
      requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
  };
  const close = () => {
    setShown(false);
    setDragging(false);
    drag.current = null;
    moreRef.current?.focus();
    if (still()) {
      setOpen(false);
      setDy(0);
    } else
      window.setTimeout(() => {
        setOpen(false);
        setDy(0);
      }, SLIDE_MS);
  };
  useEffect(() => {
    if (!open) return;
    sheetRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  // poignée : la feuille suit le doigt ; fermée au-delà de 120 px ou par un geste rapide, sinon elle revient
  const grab = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (!Number.isFinite(e.clientY)) return;
      drag.current = { y: e.clientY, t: performance.now(), dy: 0 };
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setDragging(true);
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!drag.current || !Number.isFinite(e.clientY)) return;
      drag.current.dy = Math.max(0, e.clientY - drag.current.y);
      setDy(drag.current.dy);
    },
    onPointerUp: () => {
      const d = drag.current;
      drag.current = null;
      setDragging(false);
      if (!d) return;
      const speed = d.dy / Math.max(1, performance.now() - d.t);
      if (d.dy > 120 || (d.dy > 24 && speed > 0.6)) close();
      else setDy(0);
    },
    onPointerCancel: () => {
      drag.current = null;
      setDragging(false);
      setDy(0);
    },
  };
  const current = activeTab(tabs, pathname);
  const moreOn = open || current === null;
  // nouvelle charte (« .m-tabbar ») : une barre blanche collée en bas, un filet au-dessus, les onglets et « Plus » en
  // maquette « .m-tabbar » : colonnes égales, mais un libellé plus long que sa part (l'allemand, le néerlandais)
  // élargit sa colonne au lieu de chevaucher son voisin, 4 px au moins entre deux libellés ; le pictogramme (24 px)
  // au-dessus du libellé (11 px, 10 px quand la barre fait 375 px ou moins, comme celle d'iOS) ; texte très agrandi
  // ou page zoomée (barre sous 16 rem) : icônes seules, le libellé reste le nom du lien. L'onglet actif à l'encre,
  // demi-gras, marqué d'un trait de 3 px en haut. Une seule couleur de texte par onglet : deux classes de couleur se
  // disputeraient (cn ne les fusionne pas). Sa propre colonne (auto) : celle de toute grille, minmax(0, 1fr), donnerait au
  // lien une largeur minimale nulle, et la colonne de la barre ne s'élargirait jamais. 44 px de haut au moins, en px :
  // la taille d'un doigt ne suit pas celle du texte
  const item =
    "relative grid min-h-[44px] grid-cols-[auto] content-start justify-items-center gap-1 pt-1.5 text-[0.6875rem] leading-[normal] font-medium [@container(max-width:23.4375rem)]:text-[0.625rem] focus-visible:outline-offset-1";
  const text = "[@container(max-width:16rem)]:sr-only";
  const on =
    "font-semibold text-ink before:absolute before:top-0 before:left-1/2 before:-ml-3 before:h-[0.1875rem] before:w-6 before:rounded-b-[0.1875rem] before:bg-ink";
  const off = "text-ink-soft";
  return (
    <div className="lg:hidden">
      <div ref={barRef} className="fixed inset-x-0 bottom-0 z-40">
        {above}
        <nav
          aria-label={label}
          className="@container grid gap-x-1 bg-surface px-1 pt-1.5 shadow-[inset_0_1px_0_var(--line)]"
          style={{
            gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(min-content, 1fr))`,
            paddingBottom: "max(1.75rem, env(safe-area-inset-bottom, 0px))",
          }}
        >
          {tabs.map((tab) => (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={tab.key === current && !open ? "page" : undefined}
              className={cn(item, tab.key === current && !open ? on : off)}
            >
              <TabGlyph tab={tab} />
              <span className={text}>{tab.label}</span>
            </Link>
          ))}
          <button
            ref={moreRef}
            type="button"
            onClick={() => (open ? close() : show())}
            aria-expanded={open}
            aria-controls={sheetId}
            className={cn(item, moreOn ? on : off)}
          >
            <Picto name="i-more" className="size-6" />
            <span className={text}>{t("tabBarMore")}</span>
          </button>
        </nav>
      </div>

      {open ? (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          <button
            type="button"
            aria-label={t("tabBarClose")}
            onClick={close}
            className="absolute inset-0 bg-[var(--scrim)]"
            style={{
              opacity: shown ? Math.max(0, 1 - dy / 400) : 0,
              transition:
                dragging || still() ? "none" : `opacity ${SLIDE_MS}ms ease-out`,
            }}
          />
          <div
            id={sheetId}
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label={t("tabBarMore")}
            onClick={(e) => {
              // « Gérer les cookies » : le bandeau s'ouvre dans la page, la feuille lui laisse la place
              if ((e.target as HTMLElement).closest("[data-evoly-cookies]"))
                close();
            }}
            className="evoly-corner relative max-h-[85dvh] overflow-y-auto rounded-t-[1.75rem] bg-surface px-5 text-ink"
            style={{
              paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 1.5rem)",
              transform: shown ? `translateY(${dy}px)` : "translateY(100%)",
              transition:
                dragging || still()
                  ? "none"
                  : `transform ${SLIDE_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1)`,
            }}
          >
            <div
              data-grab=""
              {...grab}
              className="sticky top-0 z-10 -mx-5 cursor-grab touch-none bg-surface px-5 pt-3 pb-4 select-none active:cursor-grabbing"
            >
              <span
                aria-hidden="true"
                className="mx-auto block h-1.5 w-10 rounded-full bg-line-strong"
              />
              <p className="px-1 pt-4 font-display text-[1.75rem] leading-[1.15] font-normal tracking-[-0.01em]">
                {t("tabBarMore")}
              </p>
            </div>
            {extras?.top}
            {/* nouvelle charte (« .m-plus ») : les autres pages par groupes, en lignes de 48 px comme la barre latérale */}
            <div className="grid gap-6 pt-4">
              {more.map((section) => (
                <div key={section.label} className="grid gap-0.5">
                  {section.label ? (
                    <p className="mb-1 px-1 text-[0.8125rem] text-ink-soft">
                      {section.label}
                    </p>
                  ) : null}
                  <ul role="list" className="grid gap-0.5">
                    {section.items.map((item) => {
                      const here = pathname.replace(/\/$/, "") === item.href;
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            aria-current={here ? "page" : undefined}
                            className={cn(
                              "evoly-corner flex min-h-12 items-center gap-3 rounded-[0.625rem] px-1 text-base text-ink",
                              here
                                ? "bg-surface-2 font-semibold"
                                : "font-medium",
                            )}
                          >
                            <NavGlyph name={item.icon} />
                            <span className="min-w-0 flex-1">{item.label}</span>
                            {item.pro ? (
                              <span className="rounded-[0.375rem] bg-surface-2 px-1.5 text-[0.75rem] font-medium text-ink-soft">
                                {item.pro}
                              </span>
                            ) : null}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
              {/* le compte, après les pages (maquette « Plus ») ; la feuille se ferme par sa poignée, le fond ou Échap */}
              {extras?.bottom}
              {/* au lecteur d'écran et au clavier, la fenêtre a son propre bouton : la poignée ne se nomme pas */}
              <button
                type="button"
                onClick={close}
                className="sr-only focus-visible:not-sr-only focus-visible:min-h-11 focus-visible:px-3 focus-visible:text-left focus-visible:text-[0.9375rem] focus-visible:font-medium"
              >
                {t("tabBarClose")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Pictogrammes de la barre, ceux de la maquette (Hugeicons) ; les autres pages gardent celui de la barre latérale. */
const TAB_PICTOS: Record<string, PictoName> = {
  home: "i-home",
  events: "i-cal",
  orders: "i-order",
  finances: "i-card",
};

function TabGlyph({ tab }: { tab: TabBarTab }) {
  const own = TAB_PICTOS[tab.key];
  if (!own) return <NavGlyph name={tab.icon} className="size-6" />;
  return <Picto name={own} className="size-6 shrink-0" />;
}
