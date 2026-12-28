// Prépare la page privée d'un post pour un compte personnel, faite pour l'iPhone du porteur : l'image, le texte à copier, les gestes.
//
//   node social-networks/outils/page-perso.cjs <post.md> <dossier des images> <dossier de sortie>
//
// post.md reste hors du dépôt public, dans marketing/posts-perso/ : un titre, une phrase, une ligne « Image : fichier | nom |
// description » par image au choix (la préférée d'abord), puis « ## Texte » et, au besoin, « ## Premier commentaire ». Les autres
// sections (« ## Pour publier ») suivent telles quelles, sauf « ## Notes », gardée pour nous. Quand le porteur a choisi, sa ligne devient
// « Image choisie : » : elle passe en tête, les autres vont en bas de la page et chacune garde son numéro. Le dossier de sortie se publie
// tel quel en artefact privé (README, « Un profil personnel »).
const {
  copyFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} = require("node:fs");
const { join } = require("node:path");

const [source, dossier, sortie] = process.argv.slice(2);
if (!sortie) {
  console.error(
    "Usage : node social-networks/outils/page-perso.cjs <post.md> <dossier des images> <dossier de sortie>",
  );
  process.exit(1);
}
// une espace qui ne coupe jamais la ligne : avant « : ; ? ! % € », dans les guillemets, entre un nombre et son mot
const insecables = (s) =>
  s
    .replace(/ ([:;?!%€»])/g, "\u00a0$1")
    .replace(/« /g, "«\u00a0")
    .replace(/(\d\.?) (?=\p{L}|\d)/gu, "$1\u00a0");
const html = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const ligne = (s) =>
  html(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[(.+?)\]\((https:[^)]+)\)/g, '<a href="$2">$1</a>');
const blocs = (s) =>
  s
    .trim()
    .split(/\n\n+/)
    .map((b) => {
      const l = b.split("\n");
      if (l.every((x) => /^- /.test(x)))
        return `<ul>${l.map((x) => `<li>${ligne(x.slice(2))}</li>`).join("")}</ul>`;
      if (l.every((x) => /^\d+\.\s/.test(x)))
        return `<ol>${l.map((x) => `<li>${ligne(x.replace(/^\d+\.\s/, ""))}</li>`).join("")}</ol>`;
      return `<p>${ligne(l.join(" "))}</p>`;
    })
    .join("");

const [tete, ...suite] = insecables(readFileSync(source, "utf8")).split(
  /^## /m,
);
const {
  Texte: texte,
  "Premier commentaire": commentaire,
  ...autres
} = Object.fromEntries(
  suite.map((x) => {
    const fin = x.indexOf("\n");
    return [x.slice(0, fin).trim(), x.slice(fin).trim()];
  }),
);
const titre = tete.match(/^# (.+)$/m)?.[1];
const images = [...tete.matchAll(/^Image(\schoisie)?\s:\s(.+)$/gm)].map(
  ([, choisie, l], i) => ({ choisie, numero: i + 1, infos: l.split(" | ") }),
);
if (
  !titre ||
  !images.length ||
  images.some((i) => i.infos.length !== 3) ||
  !texte
)
  throw new Error(
    "il faut un titre, « Image : fichier | nom | description » et « ## Texte »",
  );
const intro = tete.replace(/^(# |Image(\schoisie)?\s:).*$/gm, "");
const figures = (liste) =>
  `<div class="images">
${liste
  .map(
    ({ numero, infos: [fichier, nom, description] }) =>
      `<figure><img src="images/${fichier}" alt="${html(description)}" width="1080" height="1350">${images.length > 1 ? `<figcaption>${numero}.\u00a0${html(nom)}</figcaption>` : ""}</figure>`,
  )
  .join("\n")}
</div>`;
const choisies = images.filter((i) => i.choisie);
const enTete = choisies.length ? choisies : images;
const enBas = images.filter((i) => !enTete.includes(i));

// la fin d'une adresse suivie reste copiée, mais ne prend pas toute la place, et ne se coupe qu'entre deux paramètres
const aCopier = (id, s, bouton) =>
  `<pre id="${id}">${html(s).replace(/(https:\/\/[^\s?]+)(\?\S+)/g, (_, page, suivi) => `${page}<small>${suivi.replace(/&amp;/g, "<wbr>&amp;")}</small>`)}</pre><button type="button" data-copie="${id}">${bouton}</button>`;

const contenu = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${html(titre)}</title>
<meta name="claude:search" content="Un post pour un profil personnel sur un réseau social : l’image à enregistrer, le texte à copier et les gestes pour publier depuis un téléphone.">
<style>
@font-face{font-family:Titres;src:url(polices/stack-sans-headline.woff2) format("woff2");font-weight:200 700;font-display:swap}
@font-face{font-family:Textes;src:url(polices/stack-sans-text.woff2) format("woff2");font-weight:200 700;font-display:swap}
:root{color-scheme:light dark;--fond:light-dark(#fff,#121216);--encre:light-dark(#121216,#f4f4f6);--trait:light-dark(#e6e6ea,#62626d);--doux:light-dark(#5a5a64,#a9a9b4)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--fond);color:var(--encre);font:400 1.0625rem/1.5 Textes,system-ui,sans-serif;overflow-x:clip;-webkit-font-smoothing:antialiased}
h1,h2{margin:0;font-family:Titres,system-ui,sans-serif;font-weight:400;text-wrap:balance}
h1{font-size:clamp(2.375rem,10vw,3.5rem);line-height:1.02;letter-spacing:-.015em}
h2{font-size:clamp(1.75rem,7vw,2.25rem);line-height:1.08;letter-spacing:-.01em}
p,pre,ul,ol,figure{margin:0}
strong{font-weight:500}
a{color:inherit;text-underline-offset:3px}
img{display:block;width:100%;height:auto;box-shadow:0 0 0 1px var(--trait)}
.cadre{max-width:640px;margin:0 auto;padding-inline:20px}
header{padding-block:40px 32px;display:grid;gap:14px}
header p{color:var(--doux);text-wrap:balance}
main{padding-bottom:72px}
.images{display:grid;gap:36px}
pre{font:inherit;white-space:pre-wrap;overflow-wrap:anywhere}
small{display:inline-block;color:var(--doux);font-size:.8125rem;line-height:1.4}
figure{display:grid;gap:12px;margin-inline:-20px}
figcaption{margin-inline:20px;font-weight:500;line-height:1.3}
button{justify-self:start;min-height:48px;padding:0 22px;border:0;border-radius:15px;background:var(--encre);color:var(--fond);font:500 1.0625rem/1.2 Textes,system-ui,sans-serif;cursor:pointer}
a:focus-visible,button:focus-visible{outline:2px solid var(--encre);outline-offset:3px}
ul,ol{display:grid;gap:12px;padding-left:19px}
li::marker{color:var(--doux);font-variant-numeric:tabular-nums}
.plus{padding-top:64px;display:grid;gap:18px}
@media(min-width:680px){.images{grid-template-columns:repeat(2,minmax(0,1fr));gap:28px 16px}main>.images>figure:first-child{grid-column:1/-1}figure,figcaption{margin-inline:0}img{border-radius:16px}}
</style>
</head>
<body>
<header class="cadre"><h1>${html(titre)}</h1>${blocs(intro)}</header>
<main class="cadre">
${figures(enTete)}
<section class="plus"><h2>Le texte</h2>${aCopier("texte", texte, "Copier le texte")}</section>
${commentaire ? `<section class="plus"><h2>Le premier commentaire</h2>${aCopier("commentaire", commentaire, "Copier le commentaire")}</section>` : ""}
${Object.entries(autres)
  .filter(([nom]) => !/^Notes/.test(nom))
  .map(
    ([nom, corps]) =>
      `<section class="plus"><h2>${html(nom)}</h2>${blocs(corps)}</section>`,
  )
  .join("\n")}
${enBas.length ? `<section class="plus"><h2>Les autres images</h2>${figures(enBas)}</section>` : ""}
</main>
<script>
for (const b of document.querySelectorAll("[data-copie]")) {
  const nom = b.textContent, cible = document.getElementById(b.dataset.copie);
  b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(cible.textContent); b.textContent = "Copié"; }
    catch { const s = getSelection(), r = document.createRange(); r.selectNodeContents(cible); s.removeAllRanges(); s.addRange(r); b.textContent = "Texte sélectionné"; }
    setTimeout(() => (b.textContent = nom), 2200);
  });
}
</script>
</body>
</html>
`;
for (const d of ["images", "polices"])
  mkdirSync(join(sortie, d), { recursive: true });
writeFileSync(join(sortie, "index.html"), contenu);
for (const {
  infos: [fichier],
} of images)
  copyFileSync(join(dossier, fichier), join(sortie, "images", fichier));
for (const p of ["stack-sans-headline.woff2", "stack-sans-text.woff2"])
  copyFileSync(
    join(__dirname, "../../apps/web/static/fonts", p),
    join(sortie, "polices", p),
  );
console.log(`page prête dans ${sortie}`);
