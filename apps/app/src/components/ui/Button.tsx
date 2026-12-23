import type { ButtonHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { cn } from "./cn";

type Variant = "primary" | "dark" | "secondary" | "ghost" | "danger";
type Size = "md" | "lg" | "sm";

// evoly-btn : repère des icônes des boutons (globals.css), 18 px. Nouvelle charte (UIUX/appli-charte) : trois hauteurs
// (34, 42 et 50 px), chacune son arrondi en super-ellipse, graisse 500, aucun contour ; désactivé, le gris de la charte
// (inactif: dans globals.css), sauf pendant que la page devient active (data-attente, useHydrated.ts) : son dessin d'abord
const base =
  "evoly-btn inline-flex items-center justify-center gap-[var(--btn-gap)] [font-weight:var(--control-weight)] leading-[1.25] tracking-[-0.0125em] [corner-shape:var(--corner)] transition-[background-color,color,box-shadow] duration-[var(--motion-base)] ease-[var(--motion-ease-out)] " +
  "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[var(--focus-ring)] select-none " +
  "inactif:cursor-not-allowed inactif:bg-surface-2 inactif:text-ink-mute inactif:shadow-none";

// le bouton principal : l'encre (la couleur de l'organisateur sur sa billetterie, --btn-primary-bg) ; le secondaire :
// le gris, sans contour ; le discret : rien, un voile au survol ; le dangereux : le rouge foncé de la charte
const variants: Record<Variant, string> = {
  primary:
    "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-ink)] shadow-[var(--btn-glint)] hover:bg-[var(--btn-primary-hover,var(--ink-hover))]",
  dark: "bg-surface-inverse text-ink-inverse shadow-[var(--btn-glint)] hover:bg-[var(--ink-hover)]",
  secondary:
    "evoly-btn-secondary bg-surface-sunken text-ink hover:bg-surface-2",
  ghost:
    "bg-transparent text-ink [--attente-bg:transparent] hover:bg-wash inactif:bg-transparent",
  danger:
    "bg-danger text-[var(--on-danger)] hover:bg-[color-mix(in_oklab,var(--color-danger),var(--evoly-encre)_14%)]",
};

// 34, 42 et 50 px de haut (jetons --btn-h-* et --h-l de la charte)
const sizes: Record<Size, string> = {
  sm: "min-h-[var(--btn-h-sm)] px-[var(--btn-px-sm)] text-[length:var(--btn-text-sm)] rounded-[var(--btn-r-sm)]",
  md: "min-h-[var(--btn-h-md)] px-[var(--btn-px-md)] text-[length:var(--control-text-md)] rounded-[var(--btn-r-md)]",
  lg: "min-h-[var(--control-h-lg)] px-[var(--btn-px-lg)] text-[length:var(--control-text-lg)] rounded-[var(--btn-r-lg)]",
};

export function buttonClass(
  variant: Variant = "primary",
  size: Size = "md",
  extra?: string,
) {
  return cn(base, variants[variant], sizes[size], extra);
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
}) {
  return (
    <button className={buttonClass(variant, size, className)} {...rest}>
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  prefetch,
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  /** false pour une route qui fait un travail (un export) : le préchargement le lancerait à chaque visite. */
  prefetch?: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      prefetch={prefetch}
      className={buttonClass(variant, size, className)}
    >
      {children}
    </Link>
  );
}
