// Comparaison au pixel des pages construites avec leurs maquettes, écran par écran.
//
//   node apps/web/tools/pixels.mjs <dossier UIUX> <adresse de l'aperçu> <sortie> [clé…] [--largeurs 1440,1366,768,375]
//
// Chaque page est ouverte deux fois, maquette et construction, avec « mouvement réduit », polices prêtes, après un
// défilement jusqu'en bas qui déclenche les apparitions ; puis les deux défilent ensemble, un écran à la fois, et
// chaque écran est comparé pixel par pixel. La capture de page entière ne sert pas : Chromium y dessine les calques 3D
// (iPhone, billet) un peu différemment selon la hauteur de la page, d'où des pixels isolés qui ne se voient pas.
// Sortie : un résumé par page et par largeur ; pour chaque écran qui diffère, la maquette, la construction et la
// différence en rouge (<sortie>/<clé>-<largeur>-<y>-{a,b,diff}.png). Rien n'est envoyé hors de la machine.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ICI = path.dirname(fileURLToPath(import.meta.url));
const DEPOT = path.resolve(ICI, "../../..");

function playwright() {
  // Playwright des tests de l'app (apps/app), ou celui de la racine
  const essais = [
    ["apps/app/package.json", "@playwright/test"],
    ["apps/app/package.json", "playwright"],
    ["package.json", "playwright"],
    ["node_modules/.pnpm/node_modules/.keep", "playwright"],
  ];
  for (const [base, nom] of essais) {
    try {
      return createRequire(path.join(DEPOT, base))(nom);
    } catch {}
  }
  throw new Error(
    "Playwright introuvable : lancer pnpm install à la racine du dépôt",
  );
}

const args = process.argv.slice(2);
const iL = args.indexOf("--largeurs");
const largeurs =
  iL >= 0
    ? args.splice(iL, 2)[1].split(",").map(Number)
    : [1440, 1366, 768, 375];
// --requete : ce que la barre de l'accueil envoie (evenement=…&date=…), ajouté aux deux adresses
const iQ = args.indexOf("--requete");
const requete = iQ >= 0 ? "?" + args.splice(iQ, 2)[1] : "";
const [uiux, apercu, sortie, ...cles] = args;
if (!sortie) {
  console.error(
    "node apps/web/tools/pixels.mjs <dossier UIUX> <adresse de l'aperçu> <sortie> [clé…]",
  );
  process.exit(2);
}
const maquettes = JSON.parse(
  fs.readFileSync(path.join(ICI, "../sources/maquettes.json"), "utf8"),
);
// La création rapide, hors du plan du site (build.py, page_start) : sa maquette et son adresse
const HORS_PLAN = {
  start: { maquette: "creation-rapide-tour-2-1.html", chemin: "/start/" },
};
fs.mkdirSync(sortie, { recursive: true });
const HAUTEUR = 900;
// Le bandeau des cookies (tracking.js) n'est dans aucune maquette : un choix déjà fait (tout refusé) le garde fermé
const CHOIX = encodeURIComponent(
  JSON.stringify({
    v: 2,
    analytics: false,
    ads: false,
    at: "2026-12-22T00:00:00.000Z",
  }),
);
const { chromium } = playwright();
const navigateur = await chromium.launch();

async function ouvrir(url, largeur) {
  const ctx = await navigateur.newContext({
    viewport: { width: largeur, height: HAUTEUR },
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
  });
  if (/^https?:/.test(url))
    await ctx.addCookies([{ name: "evoly_consent", value: CHOIX, url }]);
  const p = await ctx.newPage();
  const erreurs = [];
  p.on("pageerror", (e) => erreurs.push(String(e)));
  p.on("console", (m) => m.type() === "error" && erreurs.push(m.text()));
  p.on(
    "response",
    (r) => r.status() >= 400 && erreurs.push(`${r.status()} ${r.url()}`),
  );
  p.on("requestfailed", (r) => erreurs.push(`échec ${r.url()}`));
  await p.goto(url, { waitUntil: "load" });
  await p.evaluate(() => document.fonts.ready);
  await p.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 400) {
      scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 30));
    }
    scrollTo(0, 0);
  });
  await p.waitForTimeout(400);
  const info = await p.evaluate(() => {
    const e = document.querySelector("#pied");
    return {
      h: document.documentElement.scrollHeight,
      pied: e ? Math.round(e.getBoundingClientRect().top + scrollY) : -1,
    };
  });
  return { ctx, p, erreurs, ...info };
}

// La comparaison se fait dans une page vide du navigateur : pas de bibliothèque d'images à installer
const atelier = await (await navigateur.newContext()).newPage();
async function comparer(a, b) {
  return atelier.evaluate(
    async ([a, b]) => {
      const lireImage = async (b64) => {
        const img = await createImageBitmap(
          await (await fetch(`data:image/png;base64,${b64}`)).blob(),
        );
        const c = new OffscreenCanvas(img.width, img.height);
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0);
        return g.getImageData(0, 0, img.width, img.height);
      };
      const A = await lireImage(a);
      const B = await lireImage(b);
      const D = new ImageData(A.width, A.height);
      let n = 0;
      let premier = -1;
      for (let i = 0; i < A.data.length; i += 4) {
        const meme =
          A.data[i] === B.data[i] &&
          A.data[i + 1] === B.data[i + 1] &&
          A.data[i + 2] === B.data[i + 2];
        const gris =
          ((A.data[i] + A.data[i + 1] + A.data[i + 2]) / 3) * 0.3 + 178;
        D.data.set(meme ? [gris, gris, gris, 255] : [255, 0, 60, 255], i);
        if (!meme) {
          n++;
          if (premier < 0) premier = Math.floor(i / 4 / A.width);
        }
      }
      if (!n) return { n };
      const c = new OffscreenCanvas(A.width, A.height);
      c.getContext("2d").putImageData(D, 0, 0);
      const blob = await c.convertToBlob({ type: "image/png" });
      const octets = new Uint8Array(await blob.arrayBuffer());
      let s = "";
      for (let i = 0; i < octets.length; i += 0x8000)
        s += String.fromCharCode(...octets.subarray(i, i + 0x8000));
      return { n, premier, diff: btoa(s) };
    },
    [a, b],
  );
}

const bilan = [];
for (const cle of cles.length ? cles : Object.keys(maquettes)) {
  const m = maquettes[cle] || HORS_PLAN[cle];
  for (const largeur of largeurs) {
    const A = await ouvrir(
      `file://${path.resolve(uiux, m.maquette)}${requete}`,
      largeur,
    );
    const B = await ouvrir(new URL(m.chemin + requete, apercu).href, largeur);
    const ecrans = [];
    let total = 0;
    let premiere = Infinity;
    for (let y = 0; y < Math.max(A.h, B.h); y += HAUTEUR) {
      const images = [];
      const defile = [];
      for (const P of [A, B]) {
        await P.p.evaluate((y) => scrollTo(0, y), y);
        await P.p.waitForTimeout(250);
        defile.push(await P.p.evaluate(() => scrollY));
        images.push((await P.p.screenshot()).toString("base64"));
      }
      const r = await comparer(images[0], images[1]);
      if (r.n) {
        const nom = path.join(sortie, `${cle}-${largeur}-${y}`);
        fs.writeFileSync(`${nom}-a.png`, Buffer.from(images[0], "base64"));
        fs.writeFileSync(`${nom}-b.png`, Buffer.from(images[1], "base64"));
        fs.writeFileSync(`${nom}-diff.png`, Buffer.from(r.diff, "base64"));
        ecrans.push(`y${y}:${r.n}`);
        // au bas de la page, si les hauteurs diffèrent, les deux écrans ne sont plus au même défilement
        if (defile[0] === defile[1])
          premiere = Math.min(premiere, defile[0] + r.premier);
        else
          ecrans[ecrans.length - 1] +=
            ` (défilement ${defile[0]} et ${defile[1]})`;
      }
      total += r.n;
    }
    await A.ctx.close();
    await B.ctx.close();
    const ligne = {
      cle,
      largeur,
      hauteurs: [A.h, B.h],
      pied: [A.pied, B.pied],
      pixels: total,
      // la première ligne qui diffère, dans la page : au-dessus du pied, c'est un écart à expliquer
      premiere: Number.isFinite(premiere) ? premiere : null,
      ecrans,
      erreurs: [
        ...A.erreurs.map((e) => `maquette : ${e}`),
        ...B.erreurs.map((e) => `site : ${e}`),
      ],
    };
    bilan.push(ligne);
    console.log(JSON.stringify(ligne));
  }
}
await navigateur.close();
fs.writeFileSync(
  path.join(sortie, "bilan.json"),
  JSON.stringify(bilan, null, 1) + "\n",
);
