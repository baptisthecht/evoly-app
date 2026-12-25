// Dessine les images des réseaux sociaux avec les vrais composants du site : billets, téléphones, cartes, barre de création.
//
//   node social-networks/outils/rendre.cjs <dossier> [début du nom] [--png] [--pdf NOM] [--vers DOSSIER] [--site ADRESSE]
//
// <dossier> contient un scenes.js (window.SCENES : un nom, une image). Les images arrivent dans <dossier>/images, en JPEG.
// Le site est construit et servi le temps du rendu ; --site en prend un qui tourne déjà. Un titre trop long, un texte coupé
// ou trop près du bord sont signalés, et le code de sortie vaut alors 2. --pdf NOM ajoute <dossier>/NOM.pdf, une image
// par page, pour un « document » LinkedIn ; --titre TEXTE lui donne son titre.
const { execFileSync } = require("node:child_process");
const {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
} = require("node:fs");
const http = require("node:http");
const { createRequire } = require("node:module");
const { tmpdir } = require("node:os");
const { extname, join, normalize, resolve } = require("node:path");

const RACINE = join(__dirname, "../..");
const appli = createRequire(join(RACINE, "apps/app/package.json"));
const { chromium } = appli("@playwright/test");
const QRCode = appli("qrcode");

const args = process.argv.slice(2);
const option = (nom) => {
  const i = args.indexOf(nom);
  return i < 0 ? null : args.splice(i, 2)[1];
};
const vers = option("--vers");
const site = option("--site");
const pdf = option("--pdf");
const titrePdf = option("--titre");
const png = args.includes("--png");
const [dossier, filtre = ""] = args.filter((a) => a !== "--png");
if (!dossier || !existsSync(join(dossier, "scenes.js"))) {
  console.error(
    "Usage : node social-networks/outils/rendre.cjs <dossier avec un scenes.js> [début du nom] [--png] [--pdf NOM] [--vers DOSSIER]",
  );
  process.exit(1);
}
const sortie = resolve(vers || join(dossier, "images"));

// Les codes QR des billets mènent à de vraies pages : quelqu'un les scannera.
const PAGES = [
  "",
  "fonctionnalites/",
  "tarifs/",
  "associations/",
  "scanner/",
  "start/",
  "aide/",
];
const dessinerQr = (adresse) => {
  const { modules } = QRCode.create(adresse, { errorCorrectionLevel: "M" });
  let d = "";
  for (let y = 0; y < modules.size; y++)
    for (let x = 0; x < modules.size; x++)
      if (modules.get(x, y)) d += `M${x} ${y}h1v1h-1z`;
  return { n: modules.size, d };
};
const QRS = Object.fromEntries(
  PAGES.map((page) => [
    page || "accueil",
    dessinerQr(`https://evoly.me/${page}`),
  ]),
);

const TYPES = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

/** Construit le site dans un dossier temporaire et le sert sur cette machine seulement. */
async function servirLeSite() {
  const racine = mkdtempSync(join(tmpdir(), "evoly-reseaux-"));
  execFileSync("python3", ["apps/web/build.py", "--apercu", racine], {
    cwd: RACINE,
    stdio: "ignore",
  });
  const serveur = http.createServer((demande, reponse) => {
    const chemin = decodeURIComponent(demande.url.split(/[?#]/)[0]);
    let fichier = normalize(
      join(racine, chemin === "/" ? "evoly-billetterie.html" : chemin),
    );
    if (existsSync(fichier) && statSync(fichier).isDirectory())
      fichier = join(fichier, "index.html");
    if (!fichier.startsWith(racine) || !existsSync(fichier)) {
      reponse.writeHead(404).end();
      return;
    }
    reponse.writeHead(200, {
      "content-type": TYPES[extname(fichier)] || "application/octet-stream",
    });
    reponse.end(readFileSync(fichier));
  });
  await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
  return {
    adresse: `http://127.0.0.1:${serveur.address().port}`,
    fermer: () => {
      serveur.close();
      rmSync(racine, { recursive: true, force: true });
    },
  };
}

async function dessiner(adresse) {
  const navigateur = await chromium.launch();
  try {
    const contexte = await navigateur.newContext({
      viewport: { width: 1600, height: 1400 },
      reducedMotion: "reduce",
      locale: "fr-BE",
    });
    // aucune mesure ni connexion : cette visite n'en est pas une
    await contexte.route(
      /relais|googletagmanager|google-analytics|accounts\.google/,
      (r) => r.abort(),
    );
    const page = await contexte.newPage();
    page.on("pageerror", (e) =>
      console.log("erreur de page :", e.message.slice(0, 200)),
    );
    await page.goto(`${adresse}/`, { waitUntil: "load" });
    await page.waitForTimeout(500);
    const lire = (...chemin) => readFileSync(join(...chemin), "utf8");
    // la carte des paliers de prix vient de la page Fonctionnalités : l'accueil n'a pas ses styles
    await page.addStyleTag({
      content: lire(RACINE, "apps/web/sources/styles/sujets/d.css"),
    });
    await page.addStyleTag({ content: lire(__dirname, "style.css") });
    await page.evaluate((q) => {
      window.QRS = q;
    }, QRS);
    for (const script of ["objets.js", "modeles.js", "carrousel.js"])
      await page.addScriptTag({ content: lire(__dirname, script) });
    await page.addScriptTag({ content: lire(dossier, "scenes.js") });
    const noms = await page.evaluate(async (debut) => {
      const atelier = document.createElement("div");
      atelier.className = "atelier";
      document.body.append(atelier);
      const scenes = Object.entries(window.SCENES).filter(([nom]) =>
        nom.startsWith(debut),
      );
      for (const [nom, faire] of scenes) {
        const image = document.createElement("div");
        image.id = nom;
        faire(image);
        atelier.append(image);
      }
      for (const e of document.body.children)
        if (
          e !== atelier &&
          !e.querySelector?.("symbol") &&
          e.localName !== "svg"
        )
          e.style.setProperty("display", "none", "important");
      await Promise.all(
        [
          '400 100px "Stack Sans Headline"',
          '500 40px "Stack Sans Headline"',
          '400 40px "Stack Sans Text"',
          '500 40px "Stack Sans Text"',
          '600 200px "Stack Sans Notch"',
        ].map((police) => document.fonts.load(police)),
      );
      await document.fonts.ready;
      await new Promise((ok) => setTimeout(ok, 300));
      return scenes.map(([nom]) => nom);
    }, filtre);

    mkdirSync(sortie, { recursive: true });
    const avis = [];
    // une image à la fois, calée sur le coin de la page : jamais de bord blanc
    for (const nom of noms) {
      const cadre = await page.evaluate((nom) => {
        for (const e of document.querySelectorAll(".atelier > div"))
          e.style.display = e.id === nom ? "" : "none";
        scrollTo(0, 0);
        const r = document.getElementById(nom).getBoundingClientRect();
        return { x: r.left, y: r.top, width: r.width, height: r.height };
      }, nom);
      if (cadre.x || cadre.y) throw new Error(`${nom} n'est pas dans le coin`);
      await page.setViewportSize({
        width: Math.max(1200, Math.ceil(cadre.width)),
        height: Math.max(1000, Math.ceil(cadre.height)),
      });
      await page.screenshot({
        path: join(sortie, `${nom}.${png ? "png" : "jpg"}`),
        clip: cadre,
        animations: "disabled",
        ...(png ? {} : { type: "jpeg", quality: 95 }),
      });
      avis.push(...(await page.evaluate(relire, nom)));
    }
    if (pdf) {
      // une page à part, sans les styles du site : chaque image remplit sa page
      const document = await contexte.newPage();
      const type = png ? "png" : "jpeg";
      const pages = noms.map((nom) => {
        const octets = readFileSync(
          join(sortie, `${nom}.${png ? "png" : "jpg"}`),
        );
        return `<img src="data:image/${type};base64,${octets.toString("base64")}">`;
      });
      await document.setContent(
        `<!doctype html><html lang="fr"><title>${titrePdf || pdf}</title><style>body{margin:0}img{display:block;width:12in;height:15in;break-after:page}img:last-child{break-after:auto}</style>${pages.join("")}</html>`,
        { waitUntil: "load" },
      );
      await document.pdf({
        path: join(dossier, `${pdf}.pdf`),
        width: "12in",
        height: "15in",
        printBackground: true,
      });
    }
    console.log(
      `${noms.length} image(s) dans ${sortie}`,
      avis.length ? `\n${avis.join("\n")}` : "| marges et textes bons",
    );
    return avis.length;
  } finally {
    await navigateur.close();
  }
}

/** Dans la page : ce qui serait coupé, ou trop près du bord (la grille d'Instagram coupe 34 px de chaque côté). */
function relire(nom) {
  const image = document.getElementById(nom);
  const R = image.getBoundingClientRect();
  const avis = [];
  for (const e of image.querySelectorAll("h1, .marge, .logo-evoly")) {
    const plage = document.createRange();
    plage.selectNodeContents(e);
    const r = (e.localName === "svg" ? e : plage).getBoundingClientRect();
    if (e.localName === "h1") {
      const lignes = Math.round(
        r.height / parseFloat(getComputedStyle(e).lineHeight),
      );
      if (lignes > e.querySelectorAll("br").length + 1)
        avis.push(
          `${nom} : le titre passe sur ${lignes} lignes, il est trop long (longueurs dans le README)`,
        );
    }
    if (image.classList.contains("banniere") && r.left - R.left < 490)
      avis.push(
        `${nom} : le texte commence à ${Math.round(r.left - R.left)} px ; au téléphone, le logo de LinkedIn couvre jusqu'à 470 px`,
      );
    const cotes = Math.min(r.left - R.left, R.right - r.right);
    const hautBas = Math.min(r.top - R.top, R.bottom - r.bottom);
    if (cotes < 60 || hautBas < 40)
      avis.push(
        `${nom} : « ${(e.innerText || "logo").replace(/\s+/g, " ").trim().slice(0, 30)} » à ${Math.round(Math.min(cotes, hautBas))} px du bord`,
      );
  }
  for (const e of image.querySelectorAll(
    ".pz-f b, .pz-top > span:nth-child(2), .pz-ev",
  ))
    if (
      e.scrollWidth > e.clientWidth + 1 ||
      e.scrollHeight > e.clientHeight + 6
    )
      avis.push(`${nom} : texte coupé sur un billet, « ${e.textContent} »`);
  if (image.classList.contains("conseil")) {
    // le carrousel se lit au téléphone : 44 px au moins, sauf la note, et rien qui touche la note
    for (const e of image.querySelectorAll("p, li, span, b")) {
      if (e.closest(".note, .pzw") || !e.innerText.trim()) continue;
      const taille = parseFloat(getComputedStyle(e).fontSize);
      if (taille < 44)
        avis.push(
          `${nom} : « ${e.innerText.trim().slice(0, 30)} » à ${taille} px, 44 au moins`,
        );
    }
    const note = image.querySelector(".note");
    const avant = note?.previousElementSibling?.getBoundingClientRect();
    if (avant && note.getBoundingClientRect().top - avant.bottom < 24)
      avis.push(`${nom} : la note touche ce qui la précède`);
  }
  return avis;
}

(async () => {
  const local = site ? null : await servirLeSite();
  try {
    process.exitCode = (await dessiner(site || local.adresse)) ? 2 : 0;
  } finally {
    local?.fermer();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 800));
  process.exit(1);
});
