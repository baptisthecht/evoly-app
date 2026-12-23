import { orgInitials } from "../shell/initials";
import { cn } from "../ui/cn";
import { Photo } from "./Photo";

/**
 * Marque de l'organisation (maquette de l'application, « .org-mark ») : son logo, sinon ses initiales dans un carré très
 * arrondi à sa couleur, jamais un cercle ; un logo qui ne se charge pas laisse la place aux initiales. 28 px dans la
 * barre du haut, 56 px en tête de la page de l'organisation.
 */
export function OrgMark({
  name,
  logoUrl,
  size = "sm",
}: {
  name: string;
  logoUrl?: string | null;
  size?: "sm" | "lg";
}) {
  const initials = (
    <span
      aria-hidden="true"
      className={cn(
        "grid flex-none place-items-center rounded-lg bg-[var(--mark)] font-semibold text-[var(--mark-ink)] [corner-shape:var(--corner)]",
        size === "lg" ? "size-14 text-[1.26rem]" : "size-7 text-[0.63rem]",
      )}
    >
      {orgInitials(name)}
    </span>
  );
  return logoUrl ? (
    <Photo
      src={logoUrl}
      className={cn(
        "w-auto flex-none object-contain",
        size === "lg" ? "h-14 max-w-48 object-left" : "h-7 max-w-40",
      )}
      fallback={initials}
    />
  ) : (
    initials
  );
}
