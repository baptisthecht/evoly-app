// Accessibilité du site vitrine (docs/SEO.md, « Titres, extraits et accessibilité ») : axe, règles WCAG 2.2 A et AA
// (contraste compris), sur chaque page du plan du site, à 1440 et à 375 px, avec le Playwright et l'axe des tests de
// l'app (apps/app). Rien n'est envoyé hors de la machine.
//
//   node apps/web/tools/axe.mjs [http://127.0.0.1:8081] [--largeurs 1440,375] [--pages /,/tarifs/] [--bandeau]
//
// Les pages sont analysées le bandeau des cookies fermé (un choix déjà fait) ; avec --bandeau, ouvert, tel qu'à la
// première visite (tools/suivi.mjs l'analyse aussi ouvert sur ses choix).
//
// Le site construit est servi en local (tools/caddy.py ou tools/apercu.py). Sortie : chaque règle enfreinte, ses
// pages et quelques exemples, puis un bilan ; code de sortie 1 s'il y a au moins une violation.
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
const depuisApp = createRequire(join(WEB, "../app/package.json"));
const { chromium } = depuisApp("@playwright/test");
const { AxeBuilder } = depuisApp("@axe-core/playwright");

const args = process.argv.slice(2);
const option = (nom) => {
  const i = args.indexOf(nom);
  return i >= 0 ? args.splice(i, 2)[1] : null;
};
const largeurs = (option("--largeurs") || "1440,375").split(",").map(Number);
const choisies = option("--pages");
const bandeau =
  args.includes("--bandeau") && args.splice(args.indexOf("--bandeau"), 1);
const BASE = (args[0] || "http://127.0.0.1:8081").replace(/\/$/, "");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
// Le bandeau des cookies (tracking.js) n'est dans aucune maquette : un choix déjà fait (tout refusé) le garde fermé
const CHOIX = encodeURIComponent(
  JSON.stringify({
    v: 2,
    analytics: false,
    ads: false,
    at: "2026-12-22T00:00:00.000Z",
  }),
);

const plan = await (await fetch(`${BASE}/sitemap.xml`)).text();
const chemins = choisies
  ? choisies.split(",")
  : [...plan.matchAll(/<loc>https:\/\/evoly\.me([^<]*)<\/loc>/g)].map(
      (m) => m[1] || "/",
    );

const navigateur = await chromium.launch();
const regles = new Map(); // id → { aide, impact, pages: Set, exemples: [] }
let analyses = 0;

async function analyser(chemin, largeur) {
  const ctx = await navigateur.newContext({
    viewport: { width: largeur, height: 900 },
    reducedMotion: "reduce",
  });
  if (!bandeau)
    await ctx.addCookies([{ name: "evoly_consent", value: CHOIX, url: BASE }]);
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + chemin, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    // les apparitions au défilement : tout est visible avant l'analyse
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += 400) {
        scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 20));
      }
      scrollTo(0, 0);
    });
    await page.waitForTimeout(300);
    const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    analyses += 1;
    for (const v of r.violations) {
      if (!regles.has(v.id))
        regles.set(v.id, {
          aide: v.help,
          impact: v.impact,
          pages: new Set(),
          exemples: [],
        });
      const regle = regles.get(v.id);
      regle.pages.add(`${chemin} (${largeur})`);
      for (const n of v.nodes.slice(0, 2)) {
        if (regle.exemples.length < 6) {
          regle.exemples.push(
            `${chemin} (${largeur}) ${n.target.join(" ")} : ${(n.failureSummary || "").split("\n").slice(1, 2).join(" ").trim()}`,
          );
        }
      }
    }
  } catch (e) {
    regles.set(`erreur ${chemin} ${largeur}`, {
      aide: String(e).slice(0, 200),
      impact: "",
      pages: new Set([chemin]),
      exemples: [],
    });
  } finally {
    await ctx.close();
  }
}

const travaux = chemins.flatMap((c) => largeurs.map((l) => [c, l]));
const PARALLELE = 4;
await Promise.all(
  Array.from({ length: PARALLELE }, async (_, k) => {
    for (let i = k; i < travaux.length; i += PARALLELE)
      await analyser(...travaux[i]);
  }),
);
await navigateur.close();

for (const [id, r] of [...regles].sort(
  (a, b) => b[1].pages.size - a[1].pages.size,
)) {
  console.log(
    `VIOLATION ${id} (${r.impact}) : ${r.aide} ; ${r.pages.size} pages`,
  );
  for (const e of r.exemples) console.log(`    ${e}`);
}
console.log(
  `Bilan : ${analyses} analyses (${chemins.length} pages x ${largeurs.length} largeurs), ${regles.size} règles enfreintes.`,
);
process.exit(regles.size ? 1 : 0);
