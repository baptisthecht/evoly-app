import { CoreError } from "./errors";
import { sameWords } from "./venue";

/**
 * RG-ORG-09 et RG-EVT-17 : le numéro de licence d'entrepreneur de spectacles vivants, obligatoire en France sur les
 * billets, les affiches et les sites (code du travail, R7122-12). Sa forme est vérifiée, jamais sa validité.
 */

/** Au plus par organisation et par événement : la ligne du billet reste courte. */
export const MAX_LICENCES = 6;

/**
 * Les formes du ministère de la Culture : « 2-123456 » (la catégorie, puis le numéro) depuis le 29 avril 2025, et celles
 * d'avant, toujours valables : « PLATESV-D-2020-001234 », ou en abrégé « L-D-20-1234 ». Des espaces peuvent entourer les
 * tirets.
 */
const NUMBER =
  /(?<![A-Z\d])(?:[123] ?- ?\d{4,7}|PLATESV ?- ?[DR] ?- ?(?:\d{4}|\d{2}) ?- ?\d{4,6}|L ?- ?[DR] ?- ?\d{2} ?- ?\d{1,6})(?![A-Z\d])/g;

const list = (numbers: string[]) => [...new Set(numbers)].join(", ") || null;

/**
 * Les numéros saisis, nettoyés et joints par une virgule ; null sans saisie. Les mots autour sont ignorés (« Licences n°
 * 2-123456 et 3-123457 ») ; un chiffre qui n'appartient à aucun numéro est refusé : c'est le plus souvent le numéro du
 * dossier, pas celui du récépissé.
 */
export function parseLicences(input: string | null | undefined): string | null {
  const text = (input ?? "")
    .replace(/[°º№]/g, " ")
    .replace(/[\p{Pd}\u2212]/gu, "-")
    .replace(/\s+/g, " ")
    .toUpperCase();
  if (!text.trim()) return null;
  const numbers = list(
    (text.match(NUMBER) ?? []).map((n) => n.replace(/ /g, "")),
  );
  if (!numbers || /\d/.test(text.replace(NUMBER, " ")))
    throw new CoreError("LICENCE_NUMBER_INVALID");
  if (numbers.split(", ").length > MAX_LICENCES)
    throw new CoreError("TOO_MANY_LICENCES");
  return numbers;
}

/** RG-EVT-17 : les numéros à écrire, sans doublon : ceux de l'organisation, puis ceux des producteurs invités. */
export function joinLicences(
  ...lists: (string | null | undefined)[]
): string | null {
  return list(lists.flatMap((l) => (l ? l.split(", ") : [])));
}

/** Le nom affiché de l'organisateur et sa raison sociale entre parenthèses, si elle dit autre chose (RG-ORG-09). */
export function organizerName(
  name: string,
  legalName: string | null | undefined,
): string {
  const legal = legalName?.trim();
  return legal && !sameWords(name, legal) ? `${name} (${legal})` : name;
}
