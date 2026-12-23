import { encreOuBlanc } from "@evoly/ui";
import type { CSSProperties, ReactNode } from "react";
import { orgInitials } from "@/components/shell/initials";
import { FIELD_CONTROL_CLASS } from "@/components/ui/Field";
import { Picto } from "@/components/ui/Picto";

/** Titre d'un écran (« .h-screen » de la maquette) : 28 px, graisse 400. */
export const screenTitle =
  "font-display text-[1.75rem] leading-[1.15] font-normal tracking-[-0.01em] text-balance";
/** Titre d'un bloc (« .h-block ») : 18 px, graisse 500. */
export const blockTitle =
  "font-display text-lg leading-[1.3] font-medium tracking-[-0.005em]";
/** Lien dans le texte (« .link ») : souligné fin et gris, qui prend la couleur du texte au survol. */
export const adminLink =
  "font-medium underline decoration-line-strong decoration-1 underline-offset-[0.28em] transition-[text-decoration-color] hover:decoration-current";

/** Le champ du socle sans sa largeur (« w-full »), pour lui en donner une autre sans classes en conflit. */
export const fieldBare = FIELD_CONTROL_CLASS.replace(/\bw-full\s?/, "");

/** Sélecteur de fichier du navigateur : son bouton au dessin du petit bouton secondaire du socle. */
export const fileInput =
  "text-sm text-ink-muted file:me-3 file:min-h-[var(--btn-h-sm)] file:cursor-pointer file:rounded-[var(--btn-r-sm)] file:border-0 file:bg-surface-sunken file:px-[var(--btn-px-sm)] file:text-[length:var(--btn-text-sm)] file:font-medium file:text-ink hover:file:bg-surface-2";

/** Lien d'un choix de période ou d'onglet, comme les liens de l'en-tête : 34 px, le gris quand il est choisi. */
export const tabLink =
  "evoly-corner inline-flex min-h-[var(--h-s)] shrink-0 items-center rounded-[0.625rem] px-3 text-sm font-medium whitespace-nowrap text-ink-soft no-underline hover:text-ink aria-[current=page]:bg-surface-2 aria-[current=page]:font-semibold aria-[current=page]:text-ink";

/** Tableau simple aux formes des tableaux de l'espace organisateur (DataTable) : en-têtes de 12,5 px en gris, cellules
 * de 10 px à filets ; l'alignement de chaque cellule se donne à part (text-left ou text-right). */
export const tableClass = "w-full border-collapse text-ink";
export const thClass =
  "border-b border-line px-2.5 py-[7px] text-[12.5px] leading-[normal] font-medium whitespace-nowrap text-ink-muted";
export const tdClass = "border-b border-line p-2.5 align-middle";

/** Liste à filets (« .rows ») : un filet au-dessus de la première ligne et sous chacune, 15 px. */
export const rowsList = "border-t border-line text-[0.9375rem]";
/** Ligne d'une liste à filets : 56 px au moins, 12 px entre ses éléments. */
export const rowItem =
  "flex min-h-14 items-center gap-3 border-b border-line py-3";

/** Grille des indicateurs (« .stats.is-6 ») : trois par ligne, un filet à gauche sauf en début de ligne ; au
 * téléphone deux, comme les indicateurs de l'espace organisateur (« .two > .m-stat »), une seule sous 17,25 rem. */
export const statsGrid =
  "grid grid-cols-2 gap-x-6 gap-y-8 max-[19.75rem]:grid-cols-1 sm:grid-cols-3 sm:gap-x-0 sm:[&>*]:border-l sm:[&>*]:border-line sm:[&>*]:px-6 sm:[&>*:nth-child(3n+1)]:border-l-0 sm:[&>*:nth-child(3n+1)]:ps-0";

/** La même grille pour quatre ou huit indicateurs : quatre par ligne sur un grand écran, deux en dessous. */
export const statsGrid4 =
  "grid grid-cols-2 gap-x-6 gap-y-8 max-[19.75rem]:grid-cols-1 lg:grid-cols-4 lg:gap-x-0 lg:[&>*]:border-l lg:[&>*]:border-line lg:[&>*]:px-6 lg:[&>*:nth-child(4n+1)]:border-l-0 lg:[&>*:nth-child(4n+1)]:ps-0";

/**
 * Un indicateur : le libellé, la valeur en grand (28 px, graisse 500), une note ; ses filets viennent de sa grille.
 * Ses trois lignes suivent celles de la grille (subgrid) : quand un libellé passe sur deux lignes, les valeurs de la
 * rangée restent sur la même ligne, et chaque libellé se pose juste au-dessus de sa valeur.
 */
export function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
}) {
  return (
    <div className="row-span-3 grid min-w-0 grid-rows-subgrid gap-1">
      <p className="self-end text-sm text-ink-soft">{label}</p>
      {/* le conteneur des tailles en cqi est la valeur, pas l'indicateur : un conteneur ne peut pas suivre la grille */}
      <div className="@container min-w-0">
        {/* au téléphone, le chiffre suit la largeur de sa colonne (18 à 28 px), comme dans la maquette */}
        <p className="font-display text-[max(1.125rem,min(1.75rem,23.6cqi))] leading-[1.15] font-medium tracking-[-0.01em] sm:text-[1.75rem] sm:whitespace-nowrap">
          {value}
        </p>
      </div>
      {note ? <p className="text-sm text-ink-soft">{note}</p> : null}
    </div>
  );
}

/**
 * Avis après une action (« .notice » de la charte, comme Banner) : la pastille pleine de son état, le texte en 15 px ;
 * une erreur s'annonce comme une alerte.
 */
export function Notice({
  tone,
  children,
}: {
  tone: "success" | "danger";
  children: ReactNode;
}) {
  const danger = tone === "danger";
  return (
    <div
      role={danger ? "alert" : "status"}
      className="evoly-corner flex items-start gap-3 rounded-[var(--r-md)] bg-surface-sunken px-4 py-3.5 text-[0.9375rem] leading-[1.45]"
    >
      <span
        className="mt-px shrink-0"
        style={
          {
            "--state-c": danger ? "var(--danger)" : "var(--positive)",
          } as CSSProperties
        }
      >
        <Picto name={danger ? "s-ko" : "s-ok"} className="size-5" />
      </span>
      <p className="font-medium">{children}</p>
    </div>
  );
}

/**
 * Marque d'une organisation (« .org-mark » de la maquette) : ses initiales sur sa couleur, en encre ou en blanc selon
 * ce qui se lit le mieux ; sans couleur valable, le gris de la charte.
 */
export function OrgMark({
  name,
  color,
}: {
  name: string;
  color: string | null | undefined;
}) {
  const valid = !!color && /^#[0-9a-f]{6}$/i.test(color);
  return (
    <span
      aria-hidden="true"
      className="evoly-corner inline-grid size-8 flex-none place-items-center rounded-[var(--r-sm)] bg-surface-2 text-[0.72rem] leading-none font-semibold text-ink"
      style={
        valid ? { background: color, color: encreOuBlanc(color) } : undefined
      }
    >
      {orgInitials(name)}
    </span>
  );
}

/** Loupe de la recherche (Hugeicons, trait de 1,75 comme les pictogrammes de la maquette). */
export function SearchGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17 17L21 21" />
      <path d="M19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19C15.4183 19 19 15.4183 19 11Z" />
    </svg>
  );
}
