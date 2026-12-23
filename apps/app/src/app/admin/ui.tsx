import { inkOn } from "@evoly/ui";
import { orgInitials } from "@/components/shell/initials";

/** Titre d'un écran (« .h-screen » de la maquette) : 28 px, graisse 400. */
export const screenTitle =
  "font-display text-[1.75rem] leading-[1.15] font-normal tracking-[-0.01em] text-balance";
/** Titre d'un bloc (« .h-block ») : 18 px, graisse 500. */
export const blockTitle =
  "font-display text-lg leading-[1.3] font-medium tracking-[-0.005em]";
/** Lien dans le texte (« .link ») : souligné fin et gris, qui prend la couleur du texte au survol. */
export const adminLink =
  "font-medium underline decoration-line-strong decoration-1 underline-offset-[0.28em] transition-[text-decoration-color] hover:decoration-current";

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
      className="inline-grid size-8 flex-none place-items-center rounded-[0.375rem] bg-surface-sunken text-[0.72rem] leading-none font-semibold text-ink"
      style={valid ? { background: color, color: inkOn(color) } : undefined}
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
