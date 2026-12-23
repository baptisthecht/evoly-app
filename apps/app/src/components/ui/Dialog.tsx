"use client";

import { useTranslations } from "next-intl";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Picto } from "./Picto";
import { cn } from "./cn";

const SLIDE_MS = 260;
const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
const still = () =>
  typeof window === "undefined" ||
  !window.matchMedia ||
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const phone = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(max-width: 767px)").matches;

/** Le pied de la fenêtre ouverte, où un formulaire place ses boutons (DialogFooter). */
const FooterSlot = createContext<HTMLElement | null>(null);

/**
 * Boutons d'un formulaire dans le pied de sa fenêtre (refonte A3, maquette « Nouveau tarif ») : fond gris très clair, filet
 * au-dessus, alignés à droite. Hors d'une fenêtre, une rangée de boutons à droite. Le bouton d'envoi porte form={id}.
 */
export function DialogFooter({ children }: { children: ReactNode }) {
  const slot = useContext(FooterSlot);
  if (slot) return createPortal(children, slot);
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {children}
    </div>
  );
}

/**
 * Fenêtre : centrée sur ordinateur, feuille qui monte du bas sur téléphone, qu'on ferme en la
 * tirant (au-delà de 120 px ou d'un geste rapide). Échap, le fond et la croix la ferment ; le
 * clavier reste à l'intérieur tant qu'elle est ouverte, puis revient sur le bouton qui l'a ouverte.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  /** Boutons du bas (annuler, enregistrer), qui restent visibles. */
  footer?: ReactNode;
  size?: "md" | "lg";
}) {
  const t = useTranslations("dialog");
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  const [dy, setDy] = useState(0);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null);
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  const isPhone = phone();

  useEffect(() => {
    if (open) {
      opener.current = document.activeElement as HTMLElement | null;
      setMounted(true);
      setDy(0);
      if (still()) setShown(true);
      else
        requestAnimationFrame(() =>
          requestAnimationFrame(() => setShown(true)),
        );
      return;
    }
    setShown(false);
    const done = () => {
      setMounted(false);
      setDy(0);
      opener.current?.focus?.();
    };
    if (still()) done();
    else {
      const id = window.setTimeout(done, SLIDE_MS);
      return () => window.clearTimeout(id);
    }
  }, [open]);

  useEffect(() => {
    if (!mounted || !open) return;
    const el = panel.current;
    (
      el?.querySelector<HTMLElement>("[data-autofocus]") ??
      el?.querySelector<HTMLElement>(FOCUSABLE) ??
      el
    )?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      } else if (e.key === "Tab" && el) {
        const items = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)];
        if (items.length === 0) return;
        const first = items[0]!;
        const last = items[items.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mounted, open, onClose]);

  if (!mounted || typeof document === "undefined") return null;
  const grab = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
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
      if (d.dy > 120 || (d.dy > 24 && speed > 0.6)) onClose();
      else setDy(0);
    },
    onPointerCancel: () => {
      drag.current = null;
      setDragging(false);
      setDy(0);
    },
  };
  const motion =
    dragging || still()
      ? "none"
      : `transform ${SLIDE_MS}ms var(--motion-ease-out), opacity ${SLIDE_MS}ms ease-out`;
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center md:items-center md:p-6">
      <button
        type="button"
        tabIndex={-1}
        aria-label={t("close")}
        onClick={onClose}
        className="absolute inset-0 bg-scrim"
        style={{
          opacity: shown ? Math.max(0, 1 - dy / 400) : 0,
          transition:
            dragging || still() ? "none" : `opacity ${SLIDE_MS}ms ease-out`,
        }}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "relative flex max-h-[90dvh] w-full flex-col overflow-hidden bg-surface-raised text-ink outline-none",
          // nouvelle charte (« .dialog ») : 540 px (680 en grand), coins de 18 px, l'ombre flottante ; la nuit, un filet
          "evoly-corner rounded-t-[1.75rem] md:rounded-[var(--r-xl)] md:shadow-[var(--dialog-edge),var(--shadow-float)]",
          size === "lg" ? "md:max-w-[680px]" : "md:max-w-[540px]",
        )}
        style={{
          transform: isPhone
            ? shown
              ? `translateY(${dy}px)`
              : "translateY(100%)"
            : shown
              ? "none"
              : "scale(0.97)",
          opacity: isPhone ? 1 : shown ? 1 : 0,
          transition: motion,
          paddingBottom: isPhone
            ? "env(safe-area-inset-bottom, 0px)"
            : undefined,
        }}
      >
        <div
          data-grab=""
          {...grab}
          className="cursor-grab touch-none pt-3 pb-1 select-none md:hidden"
        >
          <span
            aria-hidden="true"
            className="mx-auto block h-1.5 w-10 rounded-full bg-line-strong"
          />
        </div>
        <div className="flex items-start justify-between gap-4 px-5 pt-2 md:px-6 md:pt-6">
          <div className="grid min-w-0 gap-2">
            <h2
              id={titleId}
              className="font-display text-[1.125rem] leading-[1.3] font-medium tracking-[-0.005em]"
            >
              {title}
            </h2>
            {description ? (
              <div className="text-[0.9375rem] text-ink-soft">
                {description}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="evoly-corner -mt-1.5 -mr-2 inline-flex size-[var(--h-s)] shrink-0 items-center justify-center rounded-[var(--btn-r-sm)] text-ink-soft transition-colors duration-[var(--motion-base)] hover:bg-wash hover:text-ink"
          >
            <Picto name="i-close" className="size-5" />
          </button>
        </div>
        <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-5 pt-5 pb-6 md:px-6">
          <FooterSlot.Provider value={slot}>{children}</FooterSlot.Provider>
        </div>
        <div
          ref={setSlot}
          className="flex flex-wrap items-center justify-end gap-3 px-5 pb-5 empty:hidden max-md:flex-col max-md:items-stretch md:px-6 md:pb-6"
        >
          {footer}
        </div>
      </div>
    </div>,
    document.body,
  );
}
