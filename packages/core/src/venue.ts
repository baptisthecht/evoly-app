/**
 * RG-EVT-12 : le lieu d'un événement, écrit sans rien redire. Une adresse choisie dans la recherche donne au lieu son nom et sa rue,
 * souvent les mêmes mots (« Rue de Fer 25 ») : ils ne sont écrits qu'une fois, sur la page, les billets, les e-mails et
 * l'agenda.
 */
export interface VenueFields {
  locationName?: string | null;
  addressLine1?: string | null;
  postalCode?: string | null;
  city?: string | null;
}

const clean = (s: string | null | undefined) => (s ?? "").trim();
const key = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
/** Deux textes qui disent la même chose : casse, accents et ponctuation ignorés. */
export const sameWords = (a: string, b: string) => key(a) === key(b);
/** Ce que le nom du lieu dit déjà : « Rue de Fer 25, Namur » donne la rue et la ville. */
const told = (name: string, what: string) =>
  [name, ...name.split(",")].some((part) => sameWords(part, what));

/**
 * Le nom du lieu, puis ce que l'adresse y ajoute : « Salle des fêtes » et « Rue de Fer 25, 5000 Namur » ; sans nom, la
 * rue le remplace, puis la ville. `space` : l'espace entre le code postal et la ville (insécable sur une page).
 */
export function venueLines(
  v: VenueFields,
  space = " ",
): { name: string | null; address: string | null } {
  const line = clean(v.addressLine1);
  const city = clean(v.city);
  const town = [clean(v.postalCode), city].filter(Boolean).join(space);
  const name = clean(v.locationName) || line || town;
  const street = told(name, line) ? "" : line;
  // sans rue à ajouter, une ville déjà dite ne revient pas : le code postal seul n'apprend rien
  const said = !street && (told(name, city) || told(name, town));
  const address = [street, said ? "" : town].filter(Boolean).join(", ");
  return { name: name || null, address: address || null };
}

/** Lieu court : « Salle des fêtes, Namur » ; la ville une seule fois quand le nom la donne déjà. */
export function venueShort(v: VenueFields): string | null {
  const name = clean(v.locationName);
  const city = clean(v.city);
  return (
    [name, told(name, city) ? "" : city].filter(Boolean).join(", ") || null
  );
}

/** Lieu complet, sur une ligne : « Salle des fêtes, Rue de Fer 25, 5000 Namur ». */
export function venueFull(v: VenueFields): string | null {
  const { name, address } = venueLines(v);
  return [name, address].filter(Boolean).join(", ") || null;
}

/** Les mots d'un texte, dans n'importe quel ordre : « 25, rue de Fer » et « Rue de Fer 25 ». */
const words = (s: string | null | undefined) =>
  key(clean(s)).split(" ").sort().join(" ");

/**
 * Le même endroit, écrit autrement (RG-EVT-05) : la même rue dans la même ville, quel que soit le nom du lieu ; sinon, une
 * description qui dit tout ce que l'autre disait, un détail en plus ou en moins.
 */
export function samePlace(a: VenueFields, b: VenueFields): boolean {
  const street = words(a.addressLine1);
  if (
    street &&
    street === words(b.addressLine1) &&
    words(a.city) === words(b.city)
  )
    return true;
  const facts = (v: VenueFields) =>
    [v.locationName, v.addressLine1, v.postalCode, v.city]
      .flatMap((s) => clean(s).split(","))
      .map(words)
      .filter(Boolean);
  const [x, y] = [facts(a), facts(b)];
  return x.every((f) => y.includes(f)) || y.every((f) => x.includes(f));
}
