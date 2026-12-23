"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { buttonClass } from "../ui/Button";
import { Picto } from "../ui/Picto";
import { useHydrated } from "../useHydrated";

/** Les liens Wallet d'un billet (null : billet remboursé, annulé, en revente, ou Wallet non configuré) */
export type TicketWallet = {
  apple: string | null;
  google: string | null;
} | null;

type Badges = { apple: string | null; google: string | null };

const ROUND = buttonClass(
  "secondary",
  "md",
  "size-[var(--btn-h-md)] shrink-0 px-0!",
);
const ACTION = buttonClass("secondary", "md", "w-full");

/**
 * Les billets d'une commande, un par un (maquette « C'est réservé ») : on les fait glisser ou on passe de l'un à l'autre
 * avec les flèches ; sous la flèche, les boutons Wallet du billet affiché, puis les actions de toute la commande.
 */
export function TicketCarousel({
  label,
  wallet,
  badges,
  actions,
  children,
}: {
  label: string;
  wallet: TicketWallet[];
  badges: Badges;
  actions: ReactNode;
  children: ReactNode;
}) {
  const t = useTranslations("orders");
  const hydrated = useHydrated();
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const count = wallet.length;

  const items = () =>
    Array.from(
      scroller.current?.querySelectorAll<HTMLElement>(":scope > ol > li") ?? [],
    );

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    // le billet affiché : celui dont le bord gauche est le plus près de celui de la bande (la bande est leur offsetParent)
    const onScroll = () => {
      const lefts = items().map((li) => li.offsetLeft);
      if (!lefts.length) return;
      let best = 0;
      lefts.forEach((x, i) => {
        if (
          Math.abs(x - el.scrollLeft) < Math.abs(lefts[best]! - el.scrollLeft)
        )
          best = i;
      });
      setIndex(best);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const go = (i: number) => {
    const el = scroller.current;
    const li = items()[i];
    if (!el || !li) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({
      left: li.offsetLeft,
      behavior: still ? "auto" : "smooth",
    });
    setIndex(i);
  };

  const links = wallet[index] ?? null;
  return (
    <div className="grid gap-6">
      <div
        ref={scroller}
        role="region"
        aria-label={label}
        tabIndex={0}
        className="pub-tickets relative snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-[calc(var(--r-xl)*4/3)] [scrollbar-width:none] [corner-shape:var(--corner)]"
      >
        {children}
      </div>
      {count > 1 ? (
        <div className="flex items-center justify-center gap-6">
          <button
            type="button"
            className={ROUND}
            aria-label={t("previousTicket")}
            disabled={!hydrated || index === 0}
            onClick={() => go(index - 1)}
          >
            <Picto name="i-back" className="size-5" />
          </button>
          <p aria-live="polite" className="text-sm text-ink-muted tabular-nums">
            {t("ticketOf", { index: index + 1, count })}
          </p>
          <button
            type="button"
            className={ROUND}
            aria-label={t("nextTicket")}
            disabled={!hydrated || index === count - 1}
            onClick={() => go(index + 1)}
          >
            <Picto name="i-fwd" className="size-5" />
          </button>
        </div>
      ) : null}
      <div className="grid gap-3">
        {/* US-POST-03 : ajout au portefeuille du téléphone, pour le billet affiché */}
        {links?.apple ? (
          <a
            href={links.apple}
            className={
              badges.apple ? "inline-flex justify-self-center" : ACTION
            }
          >
            {badges.apple ? (
              <img
                src={badges.apple}
                alt={t("addToAppleWallet")}
                className="h-11 w-auto"
              />
            ) : (
              t("addToAppleWallet")
            )}
          </a>
        ) : null}
        {links?.google ? (
          <a
            href={links.google}
            rel="noreferrer"
            className={
              badges.google ? "inline-flex justify-self-center" : ACTION
            }
          >
            {badges.google ? (
              <img
                src={badges.google}
                alt={t("addToGoogleWallet")}
                className="h-11 w-auto"
              />
            ) : (
              t("addToGoogleWallet")
            )}
          </a>
        ) : null}
        {actions}
      </div>
    </div>
  );
}
