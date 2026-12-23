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
        "font-display leading-[1.3] font-medium tracking-[-0.005em]",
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

/**
 * Le grand chiffre rose de l'encart (« .figure », un seul par écran) : le nombre en Stack Sans Notch, 72 px sur
 * ordinateur avec sa légende dessous (« jours avant les portes »), 48 px au téléphone avec son unité à droite
 * (« jours ») ; un mot (« Aujourd'hui », « Demain ») prend la taille moyenne (44 px, « .fig-m »). Dans l'encart du
 * rythme d'un événement (« .pace-f »), le chiffre suit sa colonne de 13 rem (62 px) et garde 8 px avant sa légende.
 */
export function BandCountdown({
  value,
  caption,
  unit,
  word = false,
  pace = false,
}: {
  value: ReactNode;
  /** Sous le chiffre, sur ordinateur. */
  caption?: ReactNode;
  /** À droite du chiffre, au téléphone. */
  unit?: ReactNode;
  word?: boolean;
  /** Le chiffre de l'encart du rythme (62 px), au lieu de celui du prochain événement (72 px). */
  pace?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p
        className={cn(
          "ml-[-0.04em] font-figures font-semibold whitespace-nowrap text-[var(--brand)]",
          word
            ? "text-[2.75rem] leading-none tracking-[-0.03em]"
            : pace
              ? "text-[3rem] leading-[0.85] tracking-[-0.05em] md:mb-2 md:text-[3.9rem] md:leading-[0.8]"
              : "text-[3rem] leading-[0.85] tracking-[-0.05em] md:text-[4.5rem] md:leading-[0.8]",
        )}
      >
        {value}
        {unit ? (
          <small className="ml-1 font-text text-[0.875rem] font-medium tracking-normal text-ink-soft md:hidden">
            {unit}
          </small>
        ) : null}
      </p>
      {caption ? (
        <p className="text-[0.875rem] text-ink-soft max-md:hidden">{caption}</p>
      ) : null}
    </div>
  );
}
