// Prépare la page privée de l'astuce de la semaine, faite pour l'iPhone du porteur : images à enregistrer, PDF, textes à copier.
//
//   node social-networks/outils/page.cjs <dossier de la publication> <dossier de sortie>
//
// Tout vient de legendes.md : le titre, les trois textes, « ## Textes de remplacement », et deux listes facultatives, « ## Première
// image » (des allures au choix) et « ## Pour la suite » (la première image des sujets à venir). Le PDF est celui du dossier. Le dossier de sortie se publie tel quel en artefact privé (README, « L'astuce de la semaine »).
const {
  copyFileSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} = require("node:fs");
const { join } = require("node:path");

const [dossier, sortie] = process.argv.slice(2);
if (!dossier || !sortie) {
  console.error(
    "Usage : node social-networks/outils/page.cjs <dossier de la publication> <dossier de sortie>",
  );
  process.exit(1);
}
const texte = readFileSync(join(dossier, "legendes.md"), "utf8");
const sections = Object.fromEntries(
  texte
    .split(/^## /m)
    .slice(1)
    .map((s) => [
      s.slice(0, s.indexOf("\n")).trim(),
      s.slice(s.indexOf("\n")).trim(),
    ]),
);
const section = (nom) => {
  if (!sections[nom])
    throw new Error(`legendes.md : il manque la section « ${nom} »`);
  return sections[nom];
};
const liste = (s) =>
  s
    .split(/\n(?=\d+\. |- )/)
    .map((l) => l.replace(/^(\d+\.|-) /, "").replace(/\s*\n\s*/g, " "));
const html = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

const sujet = texte.match(/^# .*?:\s*(.+)$/m)[1];
const pdf = readdirSync(dossier).find((f) => f.endsWith(".pdf"));
const remplacements = liste(section("Textes de remplacement"));
const choix = (nom) =>
  (sections[nom] ? liste(sections[nom]) : [])

    .map((l) => l.match(/^`([^`]+)`\s*:\s*(.+?[.?!]) (.+)$/))
    .map(([, fichier, titre, avis]) => ({
      fichier,
      titre: titre.replace(/\.$/, ""),
      avis,
    }));
const allures = choix("Première image");
const suite = choix("Pour la suite");
const prefixe = readdirSync(join(dossier, "images"))
  .find((f) => /-1\.jpg$/.test(f))
  .replace(/1\.jpg$/, "");
const images = remplacements.map((_, i) => `${prefixe}${i + 1}.jpg`);
// « Titre du document : … » est un champ à part, et une ligne en italique est une consigne : ni l'un ni l'autre dans le texte
const publication = (nom) => {
  const lignes = section(nom).split("\n");
  const titre = lignes
    .find((l) => l.startsWith("Titre du document"))
    ?.replace(/^.*?:\s*/, "");
  const consigne = lignes.find((l) => /^_.+_$/.test(l))?.slice(1, -1);
  const corps = lignes
    .filter((l) => !l.startsWith("Titre du document") && !/^_.+_$/.test(l))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { titre, consigne, corps };
};
const ig = publication("Instagram");
const page = publication("Page LinkedIn");
const profil = publication("Profil LinkedIn personnel");

let n = 0;
const copier = (valeur, nom, visible = true) => {
  const id = `t${++n}`;
  return `<div class="texte"><pre id="${id}"${visible ? "" : ' class="petit"'}>${html(valeur)}</pre><button type="button" data-copie="${id}">${nom}</button></div>`;
};
const gestes = (l) =>
  `<ol class="gestes">${l.map((g) => `<li>${g}</li>`).join("")}</ol>`;
const document_ = (p) =>
  `<h3>Titre du document</h3>${copier(p.titre, "Copier le titre")}<h3>Texte</h3>${copier(p.corps, "Copier le texte")}`;

const bande = (nom, l, alt) =>
  `<ul class="bande" tabindex="0" role="group" aria-label="${nom}">${l.map((a, i) => `<li><img src="images/${a.fichier}" alt="${alt(a, i)}" width="1080" height="1350" loading="lazy"><h3>${i + 1}. ${html(a.titre)}</h3><p>${html(a.avis)}</p></li>`).join("")}</ul>`;

const contenu = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Social network : l’astuce de la semaine</title>
<meta name="claude:search" content="Un kit de publication hebdomadaire pour Instagram et LinkedIn : un carrousel de conseils aux organisateurs d’événements, son PDF, trois textes à copier et les gestes pour publier depuis un téléphone.">
<style>
@font-face{font-family:Titres;src:url(polices/stack-sans-headline.woff2) format("woff2");font-weight:200 700;font-display:swap}
@font-face{font-family:Textes;src:url(polices/stack-sans-text.woff2) format("woff2");font-weight:200 700;font-display:swap}
:root{color-scheme:light dark;--fond:light-dark(#fff,#121216);--encre:light-dark(#121216,#f4f4f6);--gris:light-dark(#f4f4f6,#1b1b20);--gris2:light-dark(#e6e6ea,#2b2b32);--doux:light-dark(#5a5a64,#a9a9b4)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
[hidden]{display:none!important}
html{scroll-padding-top:76px}
body{margin:0;background:var(--fond);color:var(--encre);font:400 1rem/1.5 Textes,system-ui,sans-serif;overflow-x:clip;-webkit-font-smoothing:antialiased}
h1,h2,h3{font-family:Titres,system-ui,sans-serif;font-weight:400;margin:0;text-wrap:balance}
h1{font-size:clamp(2.125rem,7vw,3.25rem);line-height:1.04;letter-spacing:-.015em}
h2{font-size:clamp(1.75rem,5vw,2.5rem);line-height:1.08;letter-spacing:-.01em}
h3{font-size:1.25rem;line-height:1.25;font-weight:500}
p{margin:0}
a{color:inherit}
img{display:block;max-width:100%;height:auto;border-radius:14px;background:var(--gris);box-shadow:0 0 0 1px var(--gris2)}
.cadre{max-width:1240px;margin:0 auto;padding-inline:20px}
.tete{padding-block:44px 28px;display:grid;gap:14px}
.tete p,.dit p{max-width:40em;color:var(--doux)}
nav{position:sticky;top:0;z-index:5;background:var(--fond);border-bottom:1px solid var(--gris2)}
nav .cadre{display:flex;gap:8px;overflow-x:auto;padding-block:10px;scrollbar-width:none}
nav a{flex:none;display:flex;align-items:center;min-height:44px;padding:0 13px;border-radius:14px;background:var(--gris);font-weight:500;text-decoration:none}
a:focus-visible,button:focus-visible,.bande:focus-visible{outline:2px solid var(--encre);outline-offset:3px}
section{padding-block:52px 8px}
.dit{display:grid;gap:12px;margin-bottom:28px}
.bande{display:flex;gap:16px;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -20px;padding:1px 20px 12px;scroll-padding:20px;list-style:none}
.bande li{flex:none;width:min(70vw,300px);scroll-snap-align:start;display:grid;gap:12px;align-content:start}
.images{list-style:none;margin:0;padding:0;display:grid;gap:44px}
.images li{display:grid;gap:14px;align-content:start}
pre{margin:0;font:inherit;white-space:pre-wrap;overflow-wrap:anywhere}
pre.petit{color:var(--doux)}
.texte{display:grid;gap:14px}
button,.bouton{justify-self:start;display:inline-flex;align-items:center;min-height:46px;padding:0 20px;border:0;border-radius:15px;background:var(--encre);color:var(--fond);font:500 1rem/1.2 Textes,system-ui,sans-serif;cursor:pointer;text-decoration:none}
.images button{background:var(--gris);color:var(--encre)}
.gestes{margin:0;padding-left:1.4em;display:grid;gap:8px;max-width:40em}
.gestes li::marker{color:var(--doux);font-variant-numeric:tabular-nums}
.version{display:grid;gap:22px;max-width:44em}
.version h3{margin-top:10px}
.pdf{display:grid;gap:14px}
.doux{color:var(--doux);max-width:40em}
footer{padding-block:44px 60px;color:var(--doux)}
@media(min-width:760px){.images{grid-template-columns:repeat(2,minmax(0,1fr));gap:48px 28px}}
@media(min-width:1080px){.images{grid-template-columns:repeat(3,minmax(0,1fr))}}
</style>
</head>
<body>
<header class="cadre tete"><h1>L’astuce de la semaine</h1><p>${html(sujet[0].toUpperCase() + sujet.slice(1))}. ${images.length} images, leur PDF pour LinkedIn, et trois textes à copier.</p></header>
<nav aria-label="Sur cette page"><div class="cadre">${allures.length ? '<a href="#allure">Allure</a>' : ""}<a href="#images">Images</a><a href="#pdf">PDF</a><a href="#instagram">Instagram</a><a href="#page">Page LinkedIn</a><a href="#profil">Votre profil</a>${suite.length ? '<a href="#suite">La suite</a>' : ""}</div></nav>
<main class="cadre">
${
  allures.length
    ? `<section id="allure"><div class="dit"><h2>D’abord, choisissez l’allure</h2><p>La première est conseillée : elle est déjà dans les images et le PDF. Pour une autre, dites-le avant de publier.</p></div>${bande("Premières images au choix", allures, (a, i) => `Première image, allure ${i + 1}`)}</section>`
    : ""
}
<section id="images"><div class="dit"><h2>Les ${images.length} images, dans l’ordre</h2><p>Un appui long sur une image l’enregistre dans vos photos. Enregistrez-les de la 1 à la ${images.length}.</p></div><ol class="images">${images.map((f, i) => `<li><img src="images/${f}" alt="${html(remplacements[i])}" width="1080" height="1350"${i > 1 ? ' loading="lazy"' : ""}><h3>Image ${i + 1} sur ${images.length}</h3>${copier(remplacements[i], "Copier le texte de remplacement", false)}</li>`).join("")}</ol></section>
<section id="pdf"><div class="dit"><h2>Le PDF pour LinkedIn</h2><p>Les mêmes images, une par page. Enregistrez-le dans l’app Fichiers.</p></div><div class="pdf"><button type="button" id="enregistrer" hidden>Enregistrer le PDF</button><p><a href="${pdf}">Ouvrir le PDF</a></p><p class="doux" id="etat" role="status"></p></div></section>
<section id="instagram"><div class="dit"><h2>Instagram</h2></div><div class="version">${gestes(
  [
    "Copiez le texte ci-dessous.",
    "Dans Instagram, touchez +, puis Publication.",
    `Touchez la sélection de plusieurs photos, puis les images de 1 à ${images.length}, dans cet ordre.`,
    "Vérifiez que l’image entière est visible, sans recadrage carré.",
    "Collez le texte. Le texte de remplacement se règle image par image, dans les options d’accessibilité.",
    "Relisez, puis partagez.",
  ],
)}<h3>Texte</h3>${copier(ig.corps, "Copier le texte")}</div></section>
<section id="page"><div class="dit"><h2>Page LinkedIn d’Evoly</h2></div><div class="version">${gestes(
  [
    "Enregistrez d’abord le PDF.",
    "Dans LinkedIn, touchez Publier, puis votre nom, et choisissez la page Evoly.",
    "Touchez +, puis Document, et prenez le PDF dans Fichiers.",
    "Collez le titre du document, puis Suivant.",
    "Collez le texte, relisez et publiez. Un document ne se remplace plus après la publication.",
  ],
)}<p class="doux">Si « Document » n’apparaît pas pour la page, ajoutez les ${images.length} images à la place.</p>${document_(page)}</div></section>
<section id="profil"><div class="dit"><h2>Votre profil LinkedIn</h2>${profil.consigne ? `<p>${html(profil.consigne)}</p>` : ""}</div><div class="version">${gestes(
  [
    "Dans LinkedIn, touchez Publier, et vérifiez que c’est votre nom qui publie.",
    "Touchez +, puis Document, et prenez le même PDF.",
    "Collez le titre, puis Suivant.",
    "Collez le texte, relisez et publiez.",
  ],
)}${document_(profil)}</div></section>
${
  suite.length
    ? `<section id="suite"><div class="dit"><h2>Et la semaine suivante ?</h2><p>Deux sujets, en première image seulement. Dites lequel vous préférez : la suite est faite ensuite.</p></div>${bande("Sujets à venir", suite, (a) => html(a.titre))}</section>`
    : ""
}
</main>
<footer class="cadre"><p>Une fois publié, dites-le : la date est notée, et les chiffres sont relevés sept jours après.</p></footer>
<script>
{
  for (const b of document.querySelectorAll("[data-copie]")) {
    const nom = b.textContent, cible = document.getElementById(b.dataset.copie);
    b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(cible.textContent); b.textContent = "Copié"; }
      catch { const s = getSelection(), r = document.createRange(); r.selectNodeContents(cible); s.removeAllRanges(); s.addRange(r); b.textContent = "Texte sélectionné"; }
      setTimeout(() => (b.textContent = nom), 2200);
    });
  }
  const bouton = document.getElementById("enregistrer"), etat = document.getElementById("etat");
  (async () => {
    const [d, r] = await Promise.all([window.claude?.use?.("downloads"), fetch("${pdf}")]);
    if (!d || !r.ok) return;
    const data = await r.blob();
    bouton.hidden = false;
    bouton.addEventListener("click", async () => {
      try { await d.save({ filename: "${pdf}", data }); etat.textContent = "PDF enregistré."; }
      catch (e) { etat.textContent = e.code === "declined" ? "" : "L’enregistrement n’a pas marché ici : touchez « Ouvrir le PDF », ou publiez les images."; }
    });
  })().catch(() => {});
}
</script>
</body>
</html>
`;
mkdirSync(join(sortie, "images"), { recursive: true });
mkdirSync(join(sortie, "polices"), { recursive: true });
writeFileSync(join(sortie, "index.html"), contenu);
for (const f of new Set([
  ...images,
  ...[...allures, ...suite].map((a) => a.fichier),
]))
  copyFileSync(join(dossier, "images", f), join(sortie, "images", f));
copyFileSync(join(dossier, pdf), join(sortie, pdf));
for (const p of ["stack-sans-headline.woff2", "stack-sans-text.woff2"])
  copyFileSync(
    join(__dirname, "../../apps/web/static/fonts", p),
    join(sortie, "polices", p),
  );
console.log(`page prête dans ${sortie}`);
