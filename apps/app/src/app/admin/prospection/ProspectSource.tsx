import { adminLink } from "../ui";

/** Une adresse dans un texte, sans la ponctuation qui la suit ; les parenthèses comptent quand elles se referment. */
const ADDRESS =
  /(https?:\/\/(?:[^\s<>"«»()]|\([^\s()]*\))*(?:[^\s<>"«»().,;:!?\]]|\([^\s()]*\)))/;

/**
 * Source d'un e-mail de prospection : un texte libre (« Compte créé le… », « https://… (lu le…) »), où seules les
 * adresses sont des liens. Le texte entier en lien menait à une page qui n'existe pas.
 */
export function ProspectSource({ source }: { source: string }) {
  return source.split(ADDRESS).map((part, i) =>
    i % 2 === 1 ? (
      <a
        key={i}
        href={part}
        target="_blank"
        rel="noreferrer noopener"
        className={adminLink}
      >
        {part}
      </a>
    ) : (
      part
    ),
  );
}
