import { describe, expect, it } from "vitest";
import { EMAIL_MESSAGES, LOCALES, type Locale } from "../src";

/*
 * Les textes des e-mails (`emails/<langue>/<lot>.json`) : pour chaque fichier du français, chaque langue a exactement
 * les mêmes clés ; chaque message s'analyse en ICU, avec l'analyseur qui rend les e-mails (celui de next-intl), et
 * garde les variables et les balises du français ; aucun texte n'a d'apostrophe droite (caractère d'échappement en
 * ICU : ’ à la place), de tiret long ni de demi-cadratin. Un e-mail part entier dans la langue de son destinataire,
 * sans repli sur une autre langue.
 *
 * Les variables : une traduction montre les mêmes que le français (un nombre compté par un pluriel, avec #, reste un
 * pluriel) et n'en utilise aucune que le français n'a pas (le code ne la passe peut-être pas), sauf une autre forme de
 * la même valeur listée dans SAME_VALUE. Seul un choix qui ne sert qu'à l'accord, sans rien montrer (« {count, plural,
 * one {Réservée} other {Réservées}} »), peut manquer dans une langue qui n'accorde pas.
 */

/* Ce paquet n'a pas les types de Node (tsconfig « types: [] ») : un module se charge par un import dont le nom est
 * dans une variable (TypeScript ne le résout pas), avec le type de ce qui sert ici. */
const load = async <T>(id: string) =>
  (await import(/* @vite-ignore */ id)) as T;

const fs = await load<{
  readdirSync(dir: URL): string[];
  readFileSync(file: URL, encoding: "utf8"): string;
}>("node:fs");
const { createRequire } = await load<{
  createRequire(from: string | URL): { resolve(id: string): string };
}>("node:module");
const { pathToFileURL } = await load<{ pathToFileURL(path: string): URL }>(
  "node:url",
);

/** Ce que le test lit de l'arbre d'un message (`@formatjs/icu-messageformat-parser`). */
interface IcuNode {
  type: number;
  value?: string;
  pluralType?: "cardinal" | "ordinal";
  options?: Record<string, { value: IcuNode[] }>;
  children?: IcuNode[];
}
interface IcuParser {
  parse(message: string): IcuNode[];
  TYPE: Record<
    | "argument"
    | "number"
    | "date"
    | "time"
    | "select"
    | "plural"
    | "pound"
    | "tag",
    number
  >;
}

/* L'analyseur ICU de next-intl, pris là où `apps/app` l'installe (next-intl, puis use-intl, intl-messageformat) : le
 * même qui rend les e-mails, sans dépendance de plus dans ce paquet. */
const parserFile = [
  "next-intl",
  "use-intl",
  "intl-messageformat",
  "@formatjs/icu-messageformat-parser",
].reduce<string | URL>(
  (from, name) => createRequire(from).resolve(name),
  new URL("../../../apps/app/package.json", import.meta.url),
);
const icu = await load<IcuParser>(pathToFileURL(String(parserFile)).href);

/* Les seules variables qu'une traduction peut montrer à la place de celle du français : la même valeur sous une autre
 * forme, que le code passe aussi. Une entrée nomme une clé du français et la variable qu'elle remplace (contrôlé). */
const SAME_VALUE: Record<string, Record<string, string>> = {
  /* Les consignes du point de retrait : en minuscule après une virgule (« Retrait : Foyer, sonnez à l’entrée ») ou
   * telles quelles après un point, en anglais et en allemand (les noms allemands gardent leur majuscule) ;
   * shopTemplates.ts passe les deux. */
  "shop.orderReady.preheader": { instructions: "instructionsLower" },
};

const EMAILS = new URL("../emails/", import.meta.url);
const FILES = fs
  .readdirSync(new URL("fr/", EMAILS))
  .filter((f) => f.endsWith(".json"))
  .sort();

/** Le contenu d'un fichier, ou ce qui l'empêche d'être lu. */
function read(
  locale: Locale,
  file: string,
): { data: unknown } | { error: string } {
  let raw: string;
  try {
    raw = fs.readFileSync(new URL(`${locale}/${file}`, EMAILS), "utf8");
  } catch {
    return { error: "fichier absent" };
  }
  try {
    return { data: JSON.parse(raw) as unknown };
  } catch (e) {
    return { error: `JSON invalide (${(e as Error).message})` };
  }
}

/** Les messages à plat : la clé complète (« common.footer.by ») et sa valeur, un texte attendu. */
function flatten(
  node: unknown,
  prefix = "",
  out = new Map<string, unknown>(),
): Map<string, unknown> {
  if (node && typeof node === "object" && !Array.isArray(node))
    for (const [key, value] of Object.entries(node))
      flatten(value, prefix ? `${prefix}.${key}` : key, out);
  else out.set(prefix, node);
  return out;
}

/** Ce qu'un message montre (chaque variable affichée, « {count, plural} » quand un pluriel la compte avec #, et
 *  chaque balise) et toutes les variables qu'il utilise, choix compris. */
interface Shape {
  shown: Set<string>;
  names: Set<string>;
}
function shape(
  nodes: IcuNode[],
  s: Shape = { shown: new Set(), names: new Set() },
  plural?: string,
): Shape {
  const T = icu.TYPE;
  for (const n of nodes) {
    const name = n.value ?? "";
    if (n.type === T.tag) {
      s.shown.add(`<${name}>`);
      shape(n.children ?? [], s, plural);
    } else if (n.type === T.plural || n.type === T.select) {
      s.names.add(name);
      for (const option of Object.values(n.options ?? {}))
        shape(option.value, s, n.type === T.plural ? name : undefined);
    } else if (n.type === T.pound) {
      if (plural) s.shown.add(`{${plural}, plural}`);
    } else if ([T.argument, T.number, T.date, T.time].includes(n.type)) {
      s.names.add(name);
      s.shown.add(`{${name}}`);
    }
  }
  return s;
}

/** L'arbre d'un message, ou l'erreur de l'analyseur. */
function parse(text: string): { nodes: IcuNode[] } | { error: string } {
  try {
    return { nodes: icu.parse(text) };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Les écarts d'un fichier d'une langue : avec le français (clés, variables, balises), et dans chaque texte. */
function problems(locale: Locale, file: string): string[] {
  const source = read("fr", file);
  const own = locale === "fr" ? source : read(locale, file);
  if ("error" in source) return [`fr/${file} : ${source.error}`];
  if ("error" in own) return [`${locale}/${file} : ${own.error}`];
  const fr = flatten(source.data);
  const messages = flatten(own.data);
  const out: string[] = [];
  for (const key of fr.keys())
    if (!messages.has(key)) out.push(`${key} : à traduire`);
  for (const [key, text] of messages) {
    if (!fr.has(key)) {
      out.push(`${key} : clé inconnue du français`);
      continue;
    }
    if (typeof text !== "string") {
      out.push(`${key} : un texte attendu`);
      continue;
    }
    if (!text.trim()) out.push(`${key} : texte vide`);
    if (text.includes("'"))
      out.push(`${key} : apostrophe droite (’ à la place)`);
    if (/[\u2013\u2014]/.test(text))
      out.push(`${key} : tiret long ou demi-cadratin (un tiret normal)`);
    const tree = parse(text);
    if ("error" in tree) {
      out.push(`${key} : ICU invalide (${tree.error})`);
      continue;
    }
    const model = locale === "fr" ? tree : parse(String(fr.get(key)));
    if ("error" in model) continue; /* signalé avec le français */
    const want = shape(model.nodes);
    const got = shape(tree.nodes);
    if (locale !== "fr")
      for (const [other, name] of Object.entries(SAME_VALUE[key] ?? {})) {
        if (got.names.delete(other)) got.names.add(name);
        if (got.shown.delete(`{${other}}`)) got.shown.add(`{${name}}`);
      }
    const list = (s: Set<string>) => [...s].sort().join(" ") || "rien";
    if (list(got.shown) !== list(want.shown))
      out.push(
        `${key} : montre ${list(got.shown)} au lieu de ${list(want.shown)} (variables et balises du français)`,
      );
    for (const name of got.names)
      if (!want.names.has(name))
        out.push(
          `${key} : {${name}} absente du message français (le code ne la passe peut-être pas)`,
        );
  }
  return out;
}

describe("textes des e-mails (emails/<langue>/<lot>.json)", () => {
  it("le français a ses fichiers, chacun avec ses propres espaces de noms (ils sont fusionnés par langue)", () => {
    expect(FILES.length).toBeGreaterThan(0);
    const owner = new Map<string, string>();
    const shared: string[] = [];
    for (const file of FILES) {
      const source = read("fr", file);
      const data = "data" in source ? source.data : {};
      for (const ns of Object.keys(data as object)) {
        if (owner.has(ns))
          shared.push(`${ns} : dans ${owner.get(ns)} et ${file}`);
        owner.set(ns, file);
      }
    }
    expect(shared).toEqual([]);
  });

  it("chaque variable admise à la place d'une autre remplace une variable du message français, et n'y est pas", () => {
    const fr = new Map<string, unknown>();
    for (const file of FILES) {
      const source = read("fr", file);
      if ("data" in source) flatten(source.data, "", fr);
    }
    const stale: string[] = [];
    for (const [key, pairs] of Object.entries(SAME_VALUE)) {
      const tree = fr.has(key) ? parse(String(fr.get(key))) : null;
      const names = tree && "nodes" in tree ? shape(tree.nodes).names : null;
      for (const [other, name] of Object.entries(pairs))
        if (!names?.has(name) || names.has(other))
          stale.push(`${key} : {${other}} à la place de {${name}}`);
    }
    expect(stale).toEqual([]);
  });

  describe.each(FILES)("%s", (file) => {
    it.each(LOCALES)(
      "%s : mêmes clés, variables et balises que le français, ICU valide, typographie",
      (locale) => {
        expect(problems(locale, file)).toEqual([]);
      },
    );

    it.each(LOCALES)("%s : chargé par src/emails.ts", (locale) => {
      const own = read(locale, file);
      const data = ("data" in own ? own.data : {}) as Record<string, unknown>;
      const loaded = EMAIL_MESSAGES[locale] as Record<string, unknown>;
      for (const [ns, content] of Object.entries(data))
        expect(loaded[ns], `${locale}/${file} : ${ns}`).toEqual(content);
    });
  });
});
