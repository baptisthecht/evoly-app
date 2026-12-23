import { orgInitials } from "../shell/initials";
import { cn } from "../ui/cn";

/**
 * Marque de l'organisation (maquette de l'application, « .org-mark ») : son logo, sinon ses initiales dans un carré très
 * arrondi à sa couleur, jamais un cercle. 28 px dans la barre du haut, 56 px en tête de la page de l'organisation.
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
  if (logoUrl)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logoUrl}
        alt=""
        className={cn(
          "w-auto flex-none object-contain",
          size === "lg" ? "h-14 max-w-48 object-left" : "h-7 max-w-40",
        )}
      />
    );
  return (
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
}
