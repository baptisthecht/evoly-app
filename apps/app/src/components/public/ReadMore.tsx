"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "../ui/cn";

/**
 * La description de la page de vente : trois lignes, puis « Lire la suite » (maquette de l'Apparence, section
 * « Description »). Le bouton n'apparaît qu'une fois la page prête, et seulement si le texte dépasse.
 */
export function ReadMore({
  text,
  more,
  className,
}: {
  text: string;
  more: string;
  className?: string;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || open) return;
    const check = () => setLong(el.scrollHeight > el.clientHeight + 1);
    check();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);
  return (
    <div className="grid justify-items-start gap-2">
      <p
        ref={ref}
        className={cn(
          "max-w-[36rem] whitespace-pre-line",
          !open && "line-clamp-3",
          className,
        )}
      >
        {text}
      </p>
      {long && !open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-6 items-center text-sm font-medium underline underline-offset-[0.28em]"
        >
          {more}
        </button>
      ) : null}
    </div>
  );
}
