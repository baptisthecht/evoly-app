import { existsSync, globSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { MESSAGES } from "@evoly/i18n";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import {
  BROWSER_TEXTS,
  browserTexts,
  type BrowserArea,
} from "../src/i18n/browser";

// Le navigateur ne reçoit que les textes de la partie visitée (src/i18n/browser.ts). Un espace oublié s'afficherait par
// son nom (« checkout.pay ») : ce test suit les imports de chaque écran, du serveur aux composants « use client », et
// compare les espaces qu'ils lisent aux listes.
const SRC = path.resolve(import.meta.dirname, "../src");
const SCREENS = globSync("app/**/*.tsx", { cwd: SRC }).filter((f) =>
  /(^|\/)(page|layout|template|default|loading|error|global-error|not-found)\.tsx$/.test(
    f,
  ),
);

interface Module {
  directive: string | null;
  imports: string[];
  /** Espaces lus par useTranslations ; sans espace, ceux des textes nommés en entier dans le fichier. */
  names: string[];
  /** Lecture que ce test ne sait pas suivre (espace calculé, tous les textes d'un coup). */
  unknown: string[];
}

const file = (p: string) =>
  ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]
    .map((end) => p + end)
    .find((f) => existsSync(f) && statSync(f).isFile());
const resolve = (from: string, to: string) =>
  to.startsWith("@/")
    ? file(path.join(SRC, to.slice(2)))
    : to.startsWith(".")
      ? file(path.resolve(path.dirname(from), to))
      : undefined;

const modules = new Map<string, Module>();
function read(f: string): Module {
  const known = modules.get(f);
  if (known) return known;
  const source = ts.createSourceFile(
    f,
    readFileSync(f, "utf8"),
    ts.ScriptTarget.Latest,
    false,
    ts.ScriptKind.TSX,
  );
  const [first] = source.statements;
  const module: Module = {
    directive:
      first &&
      ts.isExpressionStatement(first) &&
      ts.isStringLiteral(first.expression)
        ? first.expression.text
        : null,
    imports: [],
    names: [],
    unknown: [],
  };
  const texts: string[] = [];
  let whole = false;
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      const names = ts.isImportDeclaration(node)
        ? node.importClause?.namedBindings
        : node.exportClause;
      const typeOnly =
        (ts.isImportDeclaration(node)
          ? node.importClause?.isTypeOnly
          : node.isTypeOnly) ||
        (!!names &&
          (ts.isNamedImports(names) || ts.isNamedExports(names)) &&
          names.elements.length > 0 &&
          names.elements.every((e) => e.isTypeOnly) &&
          !(ts.isImportDeclaration(node) && node.importClause?.name));
      const from = node.moduleSpecifier;
      if (!typeOnly && from && ts.isStringLiteral(from))
        module.imports.push(from.text);
    } else if (ts.isCallExpression(node)) {
      const [arg] = node.arguments;
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        if (arg && ts.isStringLiteral(arg)) module.imports.push(arg.text);
      } else if (ts.isIdentifier(node.expression)) {
        if (node.expression.text === "useTranslations") {
          if (!arg) whole = true;
          else if (ts.isStringLiteral(arg))
            module.names.push(arg.text.split(".")[0]!);
          else module.unknown.push("useTranslations(espace calculé)");
        } else if (node.expression.text === "useMessages")
          module.unknown.push("useMessages()");
      }
    } else if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node))
      texts.push(node.text);
    ts.forEachChild(node, visit);
  };
  visit(source);
  if (whole)
    for (const text of texts) {
      const name = /^([a-zA-Z]+)\./.exec(text)?.[1];
      if (name && name in MESSAGES.fr) module.names.push(name);
    }
  modules.set(f, module);
  return module;
}

/** Espaces lus dans le navigateur par ces écrans, et le premier composant qui lit chacun. */
function needed(screens: string[]): Map<string, string> {
  const found = new Map<string, string>();
  const seen = new Set<string>();
  const walk = (f: string, inBrowser: boolean) => {
    const m = read(f);
    // une action serveur appelée depuis le navigateur reste sur le serveur
    if (inBrowser && m.directive === "use server") return;
    const browser = inBrowser || m.directive === "use client";
    if (seen.has(`${f} ${browser}`)) return;
    seen.add(`${f} ${browser}`);
    if (browser)
      for (const name of m.names)
        if (!found.has(name)) found.set(name, path.relative(SRC, f));
    for (const to of m.imports) {
      const next = resolve(f, to);
      if (next) walk(next, browser);
    }
  };
  for (const screen of screens) walk(path.join(SRC, screen), false);
  return found;
}

/** La page introuvable s'affiche partout ; le reste suit les dossiers que l'intercepteur sert à chaque hôte (proxy.ts). */
const everywhere = (f: string) => f === "app/not-found.tsx";
const AREAS: Record<BrowserArea, (f: string) => boolean> = {
  site: (f) => f.startsWith("app/site/"),
  scanner: (f) => f.startsWith("app/scanner/"),
  space: (f) => f.startsWith("app/o/"),
  app: (f) => !/^app\/(site|scanner|o)\//.test(f),
};

describe("textes envoyés au navigateur", () => {
  it.each(Object.keys(AREAS) as BrowserArea[])(
    "%s : tous ceux que ses écrans lisent, et aucun autre",
    (area) => {
      const screens = SCREENS.filter((f) => AREAS[area](f) || everywhere(f));
      expect(screens.length).toBeGreaterThan(1);
      const names = needed(screens);
      const sent = new Set<string>([
        ...BROWSER_TEXTS[area],
        ...(area === "space" ? BROWSER_TEXTS.app : []),
      ]);
      const missing = [...names]
        .filter(([name]) => !sent.has(name))
        .map(([name, by]) => `${name} (lu par ${by})`);
      expect(missing, `à ajouter à BROWSER_TEXTS.${area}`).toEqual([]);
      expect(
        BROWSER_TEXTS[area].filter((name) => !names.has(name)),
        `à retirer de BROWSER_TEXTS.${area}`,
      ).toEqual([]);
    },
  );

  it("un composant du navigateur nomme l'espace qu'il lit : rien d'autre ne se suit", () => {
    needed(SCREENS);
    const odd = [...modules]
      .filter(([, m]) => m.unknown.length)
      .map(([f, m]) => `${path.relative(SRC, f)} : ${m.unknown.join(", ")}`);
    // il ajoute les textes de l'espace à ceux de l'app, sans en lire aucun
    expect(odd).toEqual(["components/MoreTexts.tsx : useMessages()"]);
  });

  it("l'acheteur ne reçoit pas les textes de l'organisateur : moins d'un cinquième du catalogue", () => {
    const weight = (texts: unknown) => JSON.stringify(texts).length;
    for (const locale of ["fr", "de"] as const)
      expect(weight(browserTexts(locale, "site"))).toBeLessThan(
        weight(MESSAGES[locale]) / 5,
      );
    expect(browserTexts("nl", "scanner")).toEqual({
      checkout: MESSAGES.nl.checkout,
      errors: MESSAGES.nl.errors,
      scanner: MESSAGES.nl.scanner,
    });
  });
});
