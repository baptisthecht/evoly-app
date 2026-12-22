// Validité du HTML et des données structurées du site construit (docs/SEO.md, « Avant chaque envoi ») : html-validate
// sur chaque page, avec ses règles recommandées, d'accessibilité et de document ; puis le validateur hors ligne d'Adobe
// sur les données structurées de chaque page (le vocabulaire de schema.org et les exigences de Google pour les
// résultats enrichis). Les outils sont ceux de tools/package.json (apps/web/README.md, « Vérifier le site ») ; rien
// n'est envoyé hors de la machine, sauf le vocabulaire de schema.org, téléchargé une fois puis gardé en cache.
//
//   node apps/web/tools/html.mjs [apps/web/dist]
//
// Sortie : chaque règle enfreinte, son nombre de pages et un exemple, puis un bilan ; code de sortie 1 s'il y a au
// moins une erreur ou un avertissement.
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import Validator from "@adobe/structured-data-validator";
import WebAutoExtractor from "@marbec/web-auto-extractor";
import { HtmlValidate } from "html-validate";

const OUTILS = dirname(fileURLToPath(import.meta.url));
const DOSSIER = process.argv[2] || join(OUTILS, "..", "dist");
const SCHEMA = "https://schema.org/version/latest/schemaorg-all-https.jsonld";
const CACHE = join(
  OUTILS,
  "node_modules",
  ".cache",
  "schemaorg-all-https.jsonld",
);

// Les règles : toutes les recommandées, avec ces choix, chacun pour une raison écrite.
const REGLES = {
  root: true,
  extends: [
    "html-validate:recommended",
    "html-validate:a11y",
    "html-validate:document",
  ],
  rules: {
    // L'écriture du générateur : balises vides fermées par « /> », doctype en minuscules
    "void-style": ["error", { style: "selfclose" }],
    "doctype-style": ["error", { style: "lowercase" }],
    // Des rôles voulus : role="list" garde la liste aux lecteurs d'écran de Safari quand ses puces sont retirées
    // (list-style: none), et les rôles des tableaux gardent le tableau quand son affichage change sur téléphone
    "no-redundant-role": "off",
    // Les styles en ligne sont des propriétés personnalisées propres à un élément (son rang dans une apparition, les
    // couleurs d'un événement) et la présentation des SVG ; le site n'a pas de CSP qui les refuse
    "no-inline-style": "off",
    // Les titres coupés en mots pour leur apparition (classe sx-fold) donnent la phrase entière par aria-label
    "aria-label-misuse": ["error", { allowAnyNamable: true }],
    // Des composants des maquettes, accessibles et vérifiés par axe : les pastilles de couleur en boutons radio
    // (tabulation itinérante, flèches), la liste du calendrier maison, le bloc de code défilant atteint au clavier
    "prefer-native-element": [
      "error",
      { exclude: ["radio", "listbox", "region"] },
    ],
    // Les scripts sont servis par evoly.me, nommés d'après leur contenu : l'empreinte d'intégrité n'est exigée que d'un
    // fichier d'une autre origine
    "require-sri": ["error", { target: "crossorigin" }],
  },
};

function pages(dossier) {
  const out = [];
  for (const nom of readdirSync(dossier)) {
    const p = join(dossier, nom);
    if (statSync(p).isDirectory()) out.push(...pages(p));
    else if (nom.endsWith(".html")) out.push(p);
  }
  return out.sort();
}

async function vocabulaire() {
  if (!existsSync(CACHE)) {
    const r = await fetch(SCHEMA);
    if (!r.ok) throw new Error(`${SCHEMA} : HTTP ${r.status}`);
    mkdirSync(dirname(CACHE), { recursive: true });
    writeFileSync(CACHE, await r.text());
  }
  return JSON.parse(readFileSync(CACHE, "utf-8"));
}

const fichiers = pages(DOSSIER);
if (!fichiers.length) {
  console.error(
    `Aucune page dans ${DOSSIER} : construire d'abord le site (python3 apps/web/build.py).`,
  );
  process.exit(2);
}

// 1. html-validate
const hv = new HtmlValidate(REGLES);
const regles = new Map();
let messages = 0;
for (const f of fichiers) {
  const rapport = await hv.validateFile(f);
  for (const r of rapport.results)
    for (const m of r.messages) {
      messages++;
      const e = regles.get(m.ruleId) || { pages: new Set(), n: 0, exemple: "" };
      e.n++;
      e.pages.add(f);
      e.exemple ||= `${relative(DOSSIER, f)}:${m.line} ${m.message} (${m.selector || ""})`;
      regles.set(m.ruleId, e);
    }
}
console.log(`html-validate : ${fichiers.length} pages, ${messages} remarques`);
for (const [r, e] of [...regles].sort((a, b) => b[1].n - a[1].n))
  console.log(
    `  ${r} : ${e.n} sur ${e.pages.size} pages, par exemple ${e.exemple}`,
  );

// 2. Données structurées
const validateur = new Validator(await vocabulaire());
const extracteur = new WebAutoExtractor({
  addLocation: true,
  embedSource: ["rdfa", "microdata"],
});
const problemes = new Map();
let blocs = 0;
for (const f of fichiers) {
  const html = readFileSync(f, "utf-8");
  const donnees = extracteur.parse(html);
  blocs += Object.values(donnees.jsonld || {}).reduce(
    (n, v) => n + v.length,
    0,
  );
  for (const p of await validateur.validate(donnees)) {
    const cle = `${p.severity} ${p.issueMessage}`;
    const e = problemes.get(cle) || { pages: new Set(), exemple: "" };
    e.pages.add(f);
    e.exemple ||= `${relative(DOSSIER, f)} ${JSON.stringify(p.path || [])}`;
    problemes.set(cle, e);
  }
}
console.log(
  `Données structurées : ${blocs} objets dans ${fichiers.length} pages, ${problemes.size} problèmes`,
);
for (const [cle, e] of problemes)
  console.log(`  ${cle} : ${e.pages.size} pages, par exemple ${e.exemple}`);

const ok = messages === 0 && problemes.size === 0;
console.log(ok ? "Tout est valide." : "À corriger.");
process.exit(ok ? 0 : 1);
