import type { CSSProperties, ReactNode } from "react";
import { cn } from "./cn";
import { Picto, type PictoName } from "./Picto";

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
  inline = false,
  live = true,
}: {
  /** « neutral » : l'avis sans état de la maquette, le « i » à l'encre. */
  tone?: "warning" | "info" | "danger" | "success" | "neutral";
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  /**
   * La phrase de la maquette (« .notice ») : le titre en tête, en graisse 500 et avec son point, le texte en encre, puis
   * l'action en lien ; sans elle, le titre sur sa ligne, le texte en gris dessous et l'action en bouton à droite.
   */
  inline?: boolean;
  /** `false` dans une région que les lecteurs d'écran suivent déjà : l'avis ne se lit pas deux fois. */
  live?: boolean;
}) {
  // nouvelle charte (« .notice ») : un avis gris, plat, coins de 9 px, la pastille pleine de son état (badges A)
  const icons = {
    warning: ["s-warn", "var(--warning)"],
    info: ["s-info", "var(--evoly-info)"],
    danger: ["s-ko", "var(--danger)"],
    success: ["s-ok", "var(--positive)"],
    neutral: ["s-info", "var(--ink)"],
  } as const;
  const [icon, color] = icons[tone];
  if (inline)
    return (
      <div
        role={live ? "status" : undefined}
        data-tone={tone}
        className="evoly-corner flex items-start gap-3 rounded-[var(--r-md)] bg-surface-sunken px-4 py-3.5 text-[0.9375rem] leading-[1.45]"
      >
        <span
          className="mt-px shrink-0"
          style={{ "--state-c": color } as CSSProperties}
        >
          <Picto name={icon} className="size-5" />
        </span>
        <p className="text-pretty">
          <b className="font-medium">{title}</b>
          {children ? <> {children}</> : null}
          {action ? <> {action}</> : null}
        </p>
      </div>
    );
  return (
    <div
      role={live ? "status" : undefined}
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
 * État vide (nouvelle charte, maquette UIUX/appli-charte « .empty ») : un pictogramme dans une tuile grise de 44 px, le
 * titre en Stack Sans Headline 18 px (graisse 500), l'explication en 16 px, tous deux en gris, centrés, puis l'action
 * 24 px plus bas ; sans filets.
 */
export function EmptyState({
  title,
  children,
  action,
  icon,
  first = false,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  /** Le pictogramme de la tuile (maquette : un billet pour les commandes, le réseau coupé pour un chargement raté). */
  icon?: PictoName;
  /**
   * Le premier jour (maquette « .first-empty ») : 48 px au-dessus et au-dessous ; l'action seulement au téléphone, où
   * la barre du haut ne montre que « + » (sur ordinateur, elle porte déjà « Créer un événement »).
   */
  first?: boolean;
}) {
  return (
    <div
      className={`grid justify-items-center gap-2 px-6 text-center ${first ? "py-12" : "py-16"}`}
    >
      {icon ? (
        <span
          aria-hidden="true"
          className="evoly-corner mb-3 grid size-11 place-items-center rounded-[var(--r-sm)] bg-surface-sunken text-ink"
        >
          <Picto name={icon} className="size-[1.375rem]" />
        </span>
      ) : null}
      <p className="font-display text-[1.125rem] leading-[1.3] font-medium tracking-[-0.005em] text-balance [overflow-wrap:anywhere] text-ink-soft">
        {title}
      </p>
      {children ? (
        <div className="max-w-[40ch] text-[1rem] leading-[1.5] text-pretty text-ink-soft">
          {children}
        </div>
      ) : null}
      {action ? (
        <div className={first ? "mt-4 sm:hidden" : "mt-4"}>{action}</div>
      ) : null}
    </div>
  );
}
