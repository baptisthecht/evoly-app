"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { cn } from "../ui/cn";

/**
 * Sélecteur d'organisation (refonte A3, maquettes UIUX/) : la pastille, le nom et l'offre, sans cadre. Il ouvre, par-dessus
 * la barre, les autres organisations et le compte (notifications, langue, déconnexion) : le bas de la barre reste vide,
 * comme sur les maquettes. Échap, un clic ailleurs, un lien suivi ou « Gérer les cookies » le referment.
 */
export function OrgMenu({
  trigger,
  children,
}: {
  trigger: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const panelId = useId();
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "evoly-corner flex w-full items-center gap-3 rounded-[var(--r-md)] px-2.5 py-2 text-left text-[0.875rem] leading-[1.3] font-medium text-ink transition-colors duration-[var(--motion-base)]",
          open ? "bg-surface-2" : "bg-surface-sunken hover:bg-surface-2",
        )}
      >
        {trigger}
      </button>
      <div
        id={panelId}
        hidden={!open}
        onClick={(e) => {
          const el = e.target as HTMLElement;
          if (el.closest("a, [data-evoly-cookies]")) setOpen(false);
        }}
        className="evoly-corner absolute inset-x-0 top-full z-40 mt-1 grid gap-px rounded-[var(--r-lg)] bg-surface-raised p-1.5 text-[0.875rem] shadow-[var(--shadow-float)] ring-1 ring-line"
      >
        {children}
      </div>
    </div>
  );
}
