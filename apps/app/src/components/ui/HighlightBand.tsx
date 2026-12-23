import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";

/**
 * Bandeau de mise en avant (nouvelle charte, UIUX/appli-charte « .inset.next ») : un encart gris, plat, très arrondi
 * (18 px), 24 px de marge, sans trait ni filet ; la grille (colonnes, 24 px entre elles) est donnée par la page.
 */
export function HighlightBand({
  className,
  ...rest
}: ComponentProps<"section">) {
  return (
    <section
      {...rest}
      className={cn(
        "evoly-corner relative grid items-center gap-x-6 gap-y-4 rounded-[var(--r-xl)] bg-surface-sunken p-6",
        className,
      )}
    />
  );
}

/** Le petit titre gris du bandeau (« Prochain événement »). */
export function BandKicker({ children }: { children: ReactNode }) {
  return <p className="text-[0.875rem] text-ink-soft">{children}</p>;
}

/** Le titre du bandeau, en Stack Sans Headline 18 px, graisse 500 (16 px en version courte). */
export function BandTitle({
  children,
  small = false,
}: {
  children: ReactNode;
  small?: boolean;
}) {
  return (
    <h3
      className={cn(
        "my-1 font-display leading-[1.3] font-medium tracking-[-0.005em]",
        small ? "text-[1rem]" : "text-[1.125rem]",
      )}
    >
      {children}
    </h3>
  );
}

/** La phrase grise du bandeau, en 14 px. */
export function BandText({ children }: { children: ReactNode }) {
  return <p className="text-[0.875rem] text-ink-soft">{children}</p>;
}

/** Le compte à rebours : le nombre en Stack Sans Notch rose (72 px, 48 px sur téléphone), la légende en 14 px grise. */
export function BandCountdown({
  value,
  caption,
}: {
  value: ReactNode;
  caption: ReactNode;
}) {
  return (
    // sur téléphone : le nombre à gauche, la légende à droite, sur la ligne de base
    <div className="flex items-baseline justify-between gap-3 md:block">
      <b className="block font-figures text-[3rem] leading-[0.8] font-semibold tracking-[-0.05em] whitespace-nowrap text-[var(--brand)] md:text-[4.5rem]">
        {value}
      </b>
      <span className="text-[0.875rem] text-ink-soft md:mt-2 md:block">
        {caption}
      </span>
    </div>
  );
}
