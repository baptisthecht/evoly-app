// Lighthouse sur le site servi en local (docs/SEO.md, « Outils et tests ») :
// - chaque page du plan du site, sur mobile et sur ordinateur : SEO, Accessibilité et Bonnes pratiques à 100 ;
// - cinq gabarits, trois passages chacun : la médiane en Performances d'au moins 90 sur mobile (l'ordinateur est donné
//   aussi), et la catégorie Navigation agentique, dont l'audit de llms.txt doit passer.
// Lighthouse vient de tools/package.json (apps/web/README.md, « Vérifier le site »), Chrome du Playwright des tests de
// l'app. Les rapports restent sur la machine, dans apps/web/essai/lighthouse : rien n'est envoyé.
//
// L'aperçu doit être construit pour l'adresse où il est servi, sinon l'audit des adresses canoniques échoue :
//   python3 apps/web/build.py --apercu apps/web/essai/site --site http://127.0.0.1:8081
//   python3 -I apps/web/tools/caddy.py apps/web/essai/site
//   node apps/web/tools/lighthouse.mjs [http://127.0.0.1:8081] [--pages /,/tarifs/] [--gabarits /,/tarifs/]
//                                      [--paralleles 4] [--passages 3] [--sans-performances]
//
// Chaque passage est une première visite : Lighthouse efface les cookies, le bandeau des cookies est ouvert. Google et
// PostHog ne se chargent que sur evoly.me : leur poids ne se mesure qu'en production (PageSpeed Insights).
// Code de sortie 1 si une barrière n'est pas atteinte.
import { execFile } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const OUTILS = dirname(fileURLToPath(import.meta.url));
const WEB = join(OUTILS, "..");
const LH = join(OUTILS, "node_modules", "lighthouse");
const VERSION = JSON.parse(
  readFileSync(join(LH, "package.json"), "utf-8"),
).version;
const CHROME =
  process.env.CHROME_PATH ||
  createRequire(join(WEB, "../app/package.json"))(
    "@playwright/test",
  ).chromium.executablePath();

const args = process.argv.slice(2);
const option = (nom) => {
  const i = args.indexOf(nom);
  return i >= 0 ? args.splice(i, 2)[1] : null;
};
const drapeau = (nom) =>
  args.includes(nom) && Boolean(args.splice(args.indexOf(nom), 1));
const choisies = option("--pages");
const GABARITS = (
  option("--gabarits") ||
  "/,/fonctionnalites/,/tarifs/,/billetterie-cercles-et-td/,/evoly-ou-eventbrite/"
).split(",");
const PARALLELES = Number(option("--paralleles") || 4);
const PASSAGES = Number(option("--passages") || 3);
const sansPerf = drapeau("--sans-performances");
const BASE = (args[0] || "http://127.0.0.1:8081").replace(/\/$/, "");
const CENT = ["seo", "accessibility", "best-practices"];
const NOMS = {
  seo: "SEO",
  accessibility: "Accessibilité",
  "best-practices": "Bonnes pratiques",
  performance: "Performances",
  "agentic-browsing": "Navigation agentique",
};
// Le mobile de Lighthouse par défaut, et son préréglage pour ordinateur
const APPAREILS = { mobile: [], ordinateur: ["--preset=desktop"] };
const TMP = mkdtempSync(join(tmpdir(), "evoly-lighthouse-"));
const executer = promisify(execFile);
let compteur = 0;

const horodatage = new Date()
  .toISOString()
  .slice(0, 16)
  .replace(/[-:]/g, "")
  .replace("T", "-");
const RAPPORTS = join(WEB, "essai", "lighthouse", horodatage);
mkdirSync(RAPPORTS, { recursive: true });
const nomDe = (url, appareil, n = "") =>
  `${
    url
      .slice(BASE.length)
      .replace(/^\/|\/$/g, "")
      .replace(/\//g, "-") || "accueil"
  }-${appareil}${n}.html`;

// Un passage dans son propre processus, avec son propre Chrome : Lighthouse ne tourne pas deux fois en même temps dans
// un même processus (son journal est global)
async function passage(url, appareil, categories) {
  const sortie = join(TMP, String(compteur++));
  const argv = [
    join(LH, "cli", "index.js"),
    url,
    `--only-categories=${categories.join(",")}`,
    "--output=json",
    "--output=html",
    `--output-path=${sortie}`,
    "--quiet",
    "--chrome-flags=--headless=new --no-first-run",
    ...APPAREILS[appareil],
  ];
  await executer(process.execPath, argv, {
    env: { ...process.env, CHROME_PATH: CHROME },
    maxBuffer: 1 << 26,
  });
  try {
    return {
      lhr: JSON.parse(readFileSync(`${sortie}.report.json`, "utf-8")),
      report: readFileSync(`${sortie}.report.html`, "utf-8"),
    };
  } finally {
    rmSync(`${sortie}.report.json`, { force: true });
    rmSync(`${sortie}.report.html`, { force: true });
  }
}

async function enParallele(taches, n, f) {
  const out = new Array(taches.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, taches.length) }, async () => {
      while (i < taches.length) {
        const k = i++;
        out[k] = await f(taches[k], k);
      }
    }),
  );
  return out;
}

const resume = (x) =>
  String(
    x?.node?.snippet ||
      x?.node?.selector ||
      x?.url ||
      x?.source?.url ||
      x?.description ||
      JSON.stringify(x),
  )
    .replace(/\s+/g, " ")
    .slice(0, 160);

// Les audits qui comptent dans le score d'une catégorie et ne passent pas, et ceux qui n'ont pas pu tourner ; avec
// sansMesures, sans les mesures (la Navigation agentique compte le décalage de la mise en page, donné en Performances)
function echecs(lhr, categories, sansMesures = false) {
  const out = [];
  for (const c of categories)
    for (const ref of lhr.categories[c]?.auditRefs || []) {
      const a = lhr.audits[ref.id];
      if (!a) continue;
      if (a.scoreDisplayMode === "error")
        out.push(`${NOMS[c]} : ${a.id} n'a pas pu tourner (${a.errorMessage})`);
      else if (
        ref.weight > 0 &&
        a.score !== null &&
        a.score < 1 &&
        !(sansMesures && a.scoreDisplayMode === "numeric")
      )
        out.push(
          `${NOMS[c]} : ${a.id} (${a.title})` +
            (a.details?.items?.length
              ? ` : ${a.details.items.slice(0, 3).map(resume).join(" | ")}`
              : ""),
        );
    }
  return out;
}

const plan = await fetch(`${BASE}/sitemap.xml`).then((r) => {
  if (!r.ok)
    throw new Error(
      `${BASE}/sitemap.xml : HTTP ${r.status} (le site est-il servi ? tools/caddy.py)`,
    );
  return r.text();
});
const toutes = [...plan.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (!toutes.length || toutes.some((u) => !u.startsWith(`${BASE}/`))) {
  console.error(
    `Le plan du site ne mène pas à ${BASE} : construire l'aperçu avec --site ${BASE} (voir l'en-tête).`,
  );
  process.exit(2);
}
const urls = choisies ? choisies.split(",").map((p) => BASE + p) : toutes;
console.log(
  `Lighthouse ${VERSION}, ${urls.length} pages, mobile et ordinateur ; rapports dans ${relative(process.cwd(), RAPPORTS)}`,
);

// 1. SEO, Accessibilité et Bonnes pratiques à 100 sur chaque page
const bilan = { lighthouse: VERSION, base: BASE, pages: [], gabarits: [] };
const taches = urls.flatMap((url) =>
  Object.keys(APPAREILS).map((appareil) => ({ url, appareil })),
);
const debut = Date.now();
const resultats = await enParallele(
  taches,
  PARALLELES,
  async ({ url, appareil }) => {
    const { lhr, report } = await passage(url, appareil, CENT);
    const scores = Object.fromEntries(
      CENT.map((c) => [c, lhr.categories[c]?.score ?? null]),
    );
    const e = echecs(lhr, CENT);
    const avertissements = [
      lhr.runtimeError?.message,
      ...(lhr.runWarnings || []),
    ].filter(Boolean);
    const r = { url, appareil, scores, echecs: e, avertissements };
    if (
      e.length ||
      avertissements.length ||
      CENT.some((c) => scores[c] !== 1)
    ) {
      writeFileSync(join(RAPPORTS, nomDe(url, appareil)), report);
      r.rapport = nomDe(url, appareil);
    }
    return r;
  },
);
bilan.pages = resultats;
const rates = resultats.filter(
  (r) =>
    CENT.some((c) => r.scores[c] !== 1) ||
    r.echecs.length ||
    r.avertissements.length,
);
console.log(
  `SEO, Accessibilité, Bonnes pratiques : 100 partout sur ${resultats.length - rates.length} passages sur ` +
    `${resultats.length} (${Math.round((Date.now() - debut) / 1000)} s)`,
);
for (const r of rates) {
  const s = CENT.map(
    (c) =>
      `${NOMS[c]} ${r.scores[c] === null ? "?" : Math.round(r.scores[c] * 100)}`,
  ).join(", ");
  console.log(`  ${r.url.slice(BASE.length)} (${r.appareil}) : ${s}`);
  for (const x of [...r.echecs, ...r.avertissements]) console.log(`    ${x}`);
}

// 2. Performances et Navigation agentique sur les gabarits, trois passages l'un après l'autre (médiane)
const lents = [];
if (!sansPerf) {
  console.log(`Performances, médiane de ${PASSAGES} passages :`);
  const ms = (a) =>
    a?.numericValue === undefined
      ? "?"
      : `${(a.numericValue / 1000).toFixed(2).replace(".", ",")} s`;
  for (const chemin of GABARITS) {
    const url = BASE + chemin;
    const ligne = { url: chemin };
    for (const appareil of Object.keys(APPAREILS)) {
      const runs = [];
      for (let n = 0; n < PASSAGES; n++)
        runs.push(
          await passage(url, appareil, ["performance", "agentic-browsing"]),
        );
      runs.sort(
        (a, b) =>
          a.lhr.categories.performance.score -
          b.lhr.categories.performance.score,
      );
      const { lhr, report } = runs[Math.floor(runs.length / 2)];
      writeFileSync(
        join(RAPPORTS, nomDe(url, appareil, "-performances")),
        report,
      );
      const a = lhr.audits;
      ligne[appareil] = {
        score: lhr.categories.performance.score,
        tous: runs.map((r) => r.lhr.categories.performance.score),
        fcp: a["first-contentful-paint"]?.numericValue,
        lcp: a["largest-contentful-paint"]?.numericValue,
        tbt: a["total-blocking-time"]?.numericValue,
        cls: a["cumulative-layout-shift"]?.numericValue,
        si: a["speed-index"]?.numericValue,
        agentique: lhr.categories["agentic-browsing"]?.score ?? null,
        agentiqueEchecs: echecs(lhr, ["agentic-browsing"], true),
        llms: a["llms-txt"] ? a["llms-txt"].score : null,
      };
      const l = ligne[appareil];
      console.log(
        `  ${chemin} ${appareil} : ${Math.round(l.score * 100)} (passages ${l.tous.map((s) => Math.round(s * 100)).join(", ")} ; ` +
          `FCP ${ms(a["first-contentful-paint"])}, LCP ${ms(a["largest-contentful-paint"])}, ` +
          `TBT ${Math.round(l.tbt ?? 0)} ms, CLS ${(l.cls ?? 0).toFixed(3).replace(".", ",")}, SI ${ms(a["speed-index"])}) ; ` +
          `Navigation agentique ${l.agentique === null ? "?" : Math.round(l.agentique * 100)}, llms.txt ${l.llms === null ? "?" : l.llms === 1 ? "passe" : "échoue"}`,
      );
      for (const x of l.agentiqueEchecs) console.log(`    ${x}`);
      if (appareil === "mobile" && l.score < 0.9)
        lents.push(`${chemin} : ${Math.round(l.score * 100)} sur mobile`);
      if (l.llms !== null && l.llms !== 1)
        lents.push(`${chemin} : l'audit de llms.txt échoue`);
    }
    bilan.gabarits.push(ligne);
  }
}
writeFileSync(
  join(RAPPORTS, "bilan.json"),
  JSON.stringify(bilan, null, 2) + "\n",
);
rmSync(TMP, { recursive: true, force: true });
const ok = !rates.length && !lents.length;
for (const x of lents) console.log(`  Sous la barrière : ${x}`);
console.log(ok ? "Toutes les barrières sont atteintes." : "À corriger.");
process.exit(ok ? 0 : 1);
