import type { CSSProperties, ReactNode } from "react";
import { cn } from "./cn";
import { Picto } from "./Picto";

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        // refonte A3 (maquettes UIUX/) : dans l'espace organisateur, plus de cadre ; la partie se sépare de la suivante
        // par un filet (globals.css, « .evoly-card »). Ailleurs (création de compte), le cadre reste.
        "evoly-card rounded-lg bg-surface-raised p-5 ring-1 ring-line sm:p-6",
        className,
      )}
    >
      {children}
    </section>
  );
}

export type BadgeTone =
  | "neutral"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "dark"
  | "info"
  | "lilas";

/**
 * Badge d'état (nouvelle charte, badges A, UIUX/appli-charte « .state ») : 28 px, coins de 10 px, le fond gris de la
 * charte, le texte à l'encre en 14 px ; un statut porte une pastille de 8 px de la couleur de son état (dot) ; une
 * simple étiquette (un canal) n'en a pas. « live » marque un état en cours par la même pastille, sans
 * pulsation (pas de mouvement qui ne répond à aucune action). Un état atteint (« Épuisé ») porte plutôt la pastille
 * pleine de 18 px (« .state-ic », coche blanche). Sur un encart gris, le fond passe au gris suivant (globals.css,
 * « .evoly-state »).
 */
export function Badge({
  tone = "neutral",
  dot = false,
  live = false,
  icon,
  children,
}: {
  tone?: BadgeTone;
  dot?: boolean;
  live?: boolean;
  /** La pastille pleine de l'état, à la place du point. */
  icon?: "s-ok" | "s-warn" | "s-ko";
  children: ReactNode;
}) {
  // la couleur de la pastille ; le texte reste à l'encre (lisible quel que soit l'état)
  const tones = {
    neutral: "var(--ink-mute)",
    accent: "var(--brand)",
    success: "var(--positive)",
    warning: "var(--warning)",
    danger: "var(--danger)",
    dark: "var(--ink)",
    info: "var(--evoly-info)",
    lilas: "var(--ink-mute)", // plus de lilas dans l'app : ton neutre
  } as const;
  const point = (dot || live) && !icon;
  return (
    <span
      className={cn(
        "evoly-state evoly-corner inline-flex min-h-7 items-center gap-1.5 rounded-[0.625rem] bg-[var(--state-bg)] text-[0.875rem] leading-[1.2] font-medium whitespace-nowrap text-ink",
        point || icon ? "pr-2.5 pl-[0.3125rem]" : "px-2.5",
      )}
    >
      {icon ? (
        <span
          className="flex shrink-0"
          style={{ "--state-c": tones[tone] } as CSSProperties}
        >
          <Picto name={icon} className="size-[1.125rem]" />
        </span>
      ) : null}
      {point ? (
        <span
          aria-hidden="true"
          className="evoly-state-pt ml-[0.3125rem] size-2 shrink-0 rounded-full"
          style={{ background: tones[tone] }}
        />
      ) : null}
      {children}
    </span>
  );
}

export function Banner({
  tone = "warning",
  title,
  children,
  action,
}: {
  tone?: "warning" | "info" | "danger" | "success";
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  // nouvelle charte (« .notice ») : un avis gris, plat, coins de 9 px, la pastille pleine de son état (badges A)
  const icons = {
    warning: ["s-warn", "var(--warning)"],
    info: ["s-info", "var(--evoly-info)"],
    danger: ["s-ko", "var(--danger)"],
    success: ["s-ok", "var(--positive)"],
  } as const;
  const [icon, color] = icons[tone];
  return (
    <div
      role="status"
      data-tone={tone}
      className="evoly-corner flex flex-col gap-3 rounded-[var(--r-md)] bg-surface-sunken px-4 py-3.5 text-[0.9375rem] leading-[1.45] sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <span
          className="mt-px shrink-0"
          style={{ "--state-c": color } as CSSProperties}
        >
          <Picto name={icon} className="size-5" />
        </span>
        <div className="grid gap-0.5">
          <p className="font-medium">{title}</p>
          {children ? (
            <div className="text-[0.875rem] text-ink-soft">{children}</div>
          ) : null}
        </div>
      </div>
      {action ? <div className="shrink-0 sm:ml-auto">{action}</div> : null}
    </div>
  );
}

/**
 * État vide (refonte A3) : comme le tableau vide des maquettes, le titre en 15 px demi-gras et l'explication en 13 px
 * grise, centrés entre deux filets.
 */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="grid justify-items-center gap-2 border-y border-line px-6 py-14 text-center">
      <p className="text-[15px] font-semibold">{title}</p>
      {children ? (
        <div className="max-w-md text-[13px] text-ink-muted">{children}</div>
      ) : null}
      {action ? <div className="pt-2">{action}</div> : null}
    </div>
  );
}
