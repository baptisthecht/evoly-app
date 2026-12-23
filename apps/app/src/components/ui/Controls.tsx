import Link from "next/link";
import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "./cn";
import { Picto } from "./Picto";

/**
 * Petites pièces de l'espace organisateur, aux formes de la nouvelle charte (UIUX/appli-charte), une forme chacune,
 * partout la même.
 */

/**
 * Cadre des champs d'une barre d'outils (maquette UIUX/appli-charte, « .affix.is-m » des pages Événements, Commandes et
 * Marketing) : 42 px, coins de 9 px, filet gris (3:1), fond blanc, 15 px ; l'encre au survol et au focus.
 */
export const toolFieldClass =
  "evoly-corner flex h-[var(--h-m)] items-center gap-2 rounded-[var(--r-md)] border border-[var(--field-line)] bg-surface px-4 text-[0.9375rem] text-ink-soft whitespace-nowrap transition-[border-color] duration-[var(--motion-base)] hover:border-ink focus-within:border-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-[var(--focus-ring)]";

/**
 * Champ de recherche d'une barre d'outils : la loupe de 20 px à 16 px du bord, le texte 12 px après (16 px sur téléphone,
 * sinon Safari zoome), l'invite en gris foncé.
 */
export function SearchField({
  label,
  className,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className={cn(toolFieldClass, "gap-3 pr-3", className)}>
      <span className="sr-only">{label}</span>
      <Picto name="i-search" className="size-5 shrink-0 text-ink-soft" />
      {/* l'invite en simple texte, centré par le cadre comme dans la maquette (« .field ») : le texte d'un champ de saisie
          tombe un pixel plus bas ou plus haut selon la position du champ ; le champ, transparent, reste par-dessus pour
          la saisie, et l'invite disparaît dès qu'on écrit */}
      <span className="relative flex min-w-0 flex-1 items-center self-stretch">
        <input
          type="search"
          {...input}
          className="peer absolute inset-0 h-full w-full min-w-0 bg-transparent text-[16px] text-ink outline-none placeholder:text-transparent lg:text-[0.9375rem] [&::-webkit-search-cancel-button]:hidden"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none invisible truncate text-[16px] text-ink-soft peer-placeholder-shown:visible lg:text-[0.9375rem]"
        >
          {input.placeholder}
        </span>
      </span>
    </label>
  );
}

/** Interrupteur et son libellé (« .set-row ») : 44 × 26 px (globals.css), le libellé en 15 px, l'explication en 14 px. */
export function SwitchRow({
  label,
  hint,
  className,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & {
  label: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <label className={cn("flex cursor-pointer items-start gap-3", className)}>
      <input type="checkbox" role="switch" {...input} />
      <span className="min-w-0">
        <span className="block font-medium">{label}</span>
        {hint ? (
          <small className="mt-0.5 block text-[0.875rem] text-ink-muted">
            {hint}
          </small>
        ) : null}
      </span>
    </label>
  );
}

/** Phrase d'exemple qui suit la saisie : l'encart gris de la charte, 14 px. */
export function ExampleNote({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "rounded-[var(--r-md)] bg-surface-sunken px-4 py-3 text-[0.875rem] text-ink-body",
        className,
      )}
    >
      {children}
    </p>
  );
}

/** Section d'un formulaire de réglages (« .set-sec ») : le titre et l'explication à gauche, les champs à droite (32 rem). */
export function SettingsRow({
  title,
  description,
  children,
  className,
  fieldset = false,
  hidden,
  wide = false,
  disabled,
}: {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Un groupe de champs : fieldset, le titre en légende pour les lecteurs d'écran. */
  fieldset?: boolean;
  hidden?: boolean;
  /** Contenu sans largeur maximale (un éditeur avec son aperçu), au lieu des 32 rem des champs. */
  wide?: boolean;
  /** Groupe de champs désactivé (lecture seule). */
  disabled?: boolean;
}) {
  const Tag = fieldset ? "fieldset" : "section";
  // une section nommée par son titre (région pour les lecteurs d'écran) ; un groupe de champs, par sa légende
  const id = useId();
  return (
    <Tag
      hidden={hidden}
      disabled={fieldset ? disabled : undefined}
      aria-labelledby={fieldset ? undefined : `${id}-title`}
      className={cn(
        "grid gap-4 border-b border-line py-6 last:border-b-0 lg:gap-12",
        wide
          ? "lg:grid-cols-[15rem_minmax(0,1fr)]"
          : "lg:grid-cols-[minmax(15rem,1fr)_minmax(0,32rem)]",
        className,
      )}
    >
      {fieldset ? <legend className="sr-only">{title}</legend> : null}
      <div aria-hidden={fieldset || undefined}>
        <h3
          id={`${id}-title`}
          className="font-display text-[1.125rem] leading-[1.3] font-medium tracking-[-0.005em]"
        >
          {title}
        </h3>
        {description ? (
          <p className="mt-2 text-[0.875rem] text-pretty text-ink-muted">
            {description}
          </p>
        ) : null}
      </div>
      <div
        className={cn(
          "grid min-w-0 content-start gap-4",
          !wide && "max-w-[32rem]",
        )}
      >
        {children}
      </div>
    </Tag>
  );
}

/** Choix segmenté (« .segmented » de la charte, boutons radio) : le cadre gris et l'option choisie sur le fond, en
 * demi-gras, 28 px de haut. */
export const segClass =
  "evoly-corner inline-flex gap-0.5 rounded-[0.75rem] bg-surface-sunken p-[0.1875rem]";
export const segItemClass =
  "evoly-corner flex min-h-[1.75rem] cursor-pointer items-center rounded-[0.75rem] px-3.5 text-[0.875rem] font-medium whitespace-nowrap text-ink-soft transition-colors duration-[var(--motion-base)] hover:text-ink " +
  "has-[:checked]:bg-[var(--seg-on)] has-[:checked]:font-semibold has-[:checked]:text-ink has-[:checked]:shadow-[var(--seg-shadow)] " +
  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-[var(--focus-ring)]";

/** Une option du choix segmenté en lien (une période dans l'adresse) : choisie, elle porte aria-current. */
export const segLinkClass =
  "evoly-corner flex min-h-[1.75rem] items-center rounded-[0.75rem] px-3.5 text-[0.875rem] font-medium whitespace-nowrap text-ink-soft transition-colors duration-[var(--motion-base)] hover:text-ink " +
  "aria-[current=true]:bg-[var(--seg-on)] aria-[current=true]:font-semibold aria-[current=true]:text-ink aria-[current=true]:shadow-[var(--seg-shadow)] " +
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)]";

/** Choix en carte (« .option » de la charte, boutons radio) : filet gris, l'encre doublée quand il est choisi. */
export function choiceCardClass(selected: boolean) {
  return cn(
    "evoly-corner grid cursor-pointer content-start gap-1 rounded-[var(--r-lg)] border bg-surface p-4 transition-[border-color] duration-[var(--motion-base)]",
    selected
      ? "border-ink shadow-[inset_0_0_0_1px_var(--ink)]"
      : "border-line-strong hover:border-ink-mute",
  );
}

/** État d'un formulaire enregistré tout seul (« .saved ») : la coche et « Enregistré », en vert. */
export function SavedNote({
  children,
  id,
}: {
  children: ReactNode;
  /** Annonce de l'état (role="status"), quand la note est l'état d'un formulaire. */
  id?: string;
}) {
  return (
    <span
      id={id}
      role={id ? "status" : undefined}
      className="inline-flex items-center gap-1.5 text-[0.875rem] font-medium text-success"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        className="size-4 shrink-0"
      >
        <path d="m5 12 5 5 9-10" />
      </svg>
      {children}
    </span>
  );
}

/** Titre d'une partie de page (« .h-block ») : Stack Sans Headline, 18 px, graisse 500 ; un lien souligné à droite, sur
 * la ligne de base. */
export function SectionTitle({
  title,
  id,
  link,
  className,
}: {
  title: ReactNode;
  id?: string;
  /** Le lien à droite ; « phone: false » le cache au téléphone (l'onglet du bas y mène déjà). */
  link?: { href: string; label: ReactNode; phone?: boolean };
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-3 flex items-baseline justify-between gap-3",
        className,
      )}
    >
      <h2
        id={id}
        className="font-display text-[1.125rem] leading-[1.3] font-medium tracking-[-0.005em]"
      >
        {title}
      </h2>
      {link ? (
        <Link
          href={link.href}
          className={cn(
            // maquette « .link » : 14 px, interligne 1,45 (20 px), la rangée garde la hauteur du titre
            "text-[0.875rem] leading-[1.45] font-medium text-ink underline decoration-line-strong decoration-1 underline-offset-[0.28em] transition-[text-decoration-color] duration-[var(--motion-base)] hover:decoration-ink",
            link.phone === false && "max-sm:hidden",
          )}
        >
          {link.label}
        </Link>
      ) : null}
    </div>
  );
}
