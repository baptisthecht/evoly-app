import type { CSSProperties } from "react";
import { personInitials } from "../shell/initials";
import { cn } from "./cn";

/**
 * Initiales d'une personne (nouvelle charte, « .avatar ») : un carré très arrondi, jamais un cercle (docs/DECISIONS.md),
 * le gris de la charte et l'encre ; l'arrondi et le corps suivent la taille.
 */
export function Avatar({
  name,
  size = "2rem",
  className,
}: {
  name: string;
  /** Côté du carré (2 rem par défaut, 1,5 rem dans les listes serrées). */
  size?: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      style={{ "--size": size } as CSSProperties}
      className={cn(
        "evoly-corner inline-grid size-[var(--size)] flex-none place-items-center rounded-[calc(var(--size)*0.36)] bg-surface-2 text-[calc(var(--size)*0.38)] leading-none font-medium text-ink",
        className,
      )}
    >
      {personInitials(name)}
    </span>
  );
}
