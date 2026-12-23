"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { eventCommandAction } from "@/app/o/[orgSlug]/events/actions";
import { Picto } from "@/components/ui/Picto";

// nouvelle charte (maquette UIUX/appli-charte, « .menu-item ») : 36 px, 14 px, coins de 6 px, le gris au survol
const item =
  "evoly-corner flex min-h-9 w-full items-center rounded-[var(--r-sm)] px-2.5 text-left text-[0.875rem] whitespace-nowrap text-ink transition-colors duration-[var(--motion-base)] hover:bg-surface-hover";

/**
 * Menu « ⋯ » d'une ligne d'événement (nouvelle charte, maquette UIUX/appli-charte « Événements ») : un bouton discret de
 * 34 px, puis le menu de la charte (220 px au moins, 6 px de marge, ombre flottante et filet) ; ouvrir, prévisualiser,
 * copier le lien, dupliquer.
 */
export function EventRowMenu({
  base,
  eventId,
  url,
  labels,
}: {
  base: string;
  eventId: string;
  title: string;
  /** Adresse publique ; absente pour un brouillon (rien à copier). */
  url?: string;
  labels: {
    menu: string;
    open: string;
    preview: string;
    copy: string;
    copied: string;
    /** Absent sans le droit de créer un événement. */
    duplicate?: string;
  };
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const orgSlug = base.split("/")[2] ?? "";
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
        aria-label={labels.menu}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="evoly-corner grid size-[var(--h-s)] place-items-center rounded-[var(--btn-r-sm)] text-ink transition-colors duration-[var(--motion-base)] hover:bg-[var(--wash)] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[var(--focus-ring)] aria-expanded:bg-[var(--wash)]"
      >
        <Picto name="i-more" className="size-5" />
      </button>
      <div
        id={id}
        hidden={!open}
        className="evoly-corner absolute top-full right-0 z-30 mt-1 grid min-w-[13.75rem] gap-px rounded-[var(--r-md)] bg-surface-raised p-1.5 shadow-[var(--shadow-float)] ring-1 ring-line"
      >
        <Link href={`${base}/events/${eventId}`} className={item}>
          {labels.open}
        </Link>
        <Link href={`${base}/events/${eventId}/preview`} className={item}>
          {labels.preview}
        </Link>
        {url ? (
          <button
            type="button"
            className={item}
            onClick={async () => {
              await navigator.clipboard?.writeText(url);
              setCopied(true);
              setTimeout(() => {
                setCopied(false);
                setOpen(false);
              }, 1200);
            }}
          >
            {copied ? labels.copied : labels.copy}
          </button>
        ) : null}
        {labels.duplicate ? (
          <form
            action={async () => {
              await eventCommandAction(orgSlug, eventId, "duplicate", null);
            }}
          >
            <button type="submit" className={item}>
              {labels.duplicate}
            </button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
