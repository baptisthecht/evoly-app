// Prépare la page privée d'un post pour un compte personnel, faite pour l'iPhone du porteur : le texte à copier, l'image, les gestes.
//
//   node social-networks/outils/page-perso.cjs <post.md> <dossier de l'image> <dossier de sortie>
//
// post.md reste hors du dépôt public, dans marketing/posts-perso/ : un titre, une phrase, les lignes « Image : » et « Description : »,
// puis « ## Texte » et, au besoin, « ## Premier commentaire ». Les autres sections (« ## Pour publier ») suivent telles quelles, sauf
// « ## Notes », gardée pour nous. Le dossier de sortie se publie tel quel en artefact privé (README, « Un profil personnel »).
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
    "Usage : node social-networks/outils/page-perso.cjs <post.md> <dossier de l'image> <dossier de sortie>",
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
const champ = (n) => tete.match(new RegExp(`^${n}\\s:\\s(.+)$`, "m"))?.[1];
const titre = tete.match(/^# (.+)$/m)?.[1];
const image = champ("Image");
const description = champ("Description");
if (!titre || !image || !description || !texte)
  throw new Error(
    "il faut un titre, « Image : », « Description : » et « ## Texte »",
  );
const intro = tete.replace(/^(# |Image\s:|Description\s:).*$/gm, "");

// la fin d'une adresse suivie reste copiée, mais ne prend pas toute la place
const aCopier = (id, s, bouton) =>
  `<pre id="${id}">${html(s).replace(/(https:\/\/[^\s?]+)(\?\S+)/g, "$1<small>$2</small>")}</pre><button type="button" data-copie="${id}">${bouton}</button>`;

const contenu = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${html(titre)}</title>
<meta name="claude:search" content="Un post pour un profil personnel sur un réseau social : le texte à copier, l’image à enregistrer et les gestes pour publier depuis un téléphone.">
<style>
@font-face{font-family:Titres;src:url(polices/stack-sans-headline.woff2) format("woff2");font-weight:200 700;font-display:swap}
@font-face{font-family:Textes;src:url(polices/stack-sans-text.woff2) format("woff2");font-weight:200 700;font-display:swap}
:root{color-scheme:light dark;--fond:light-dark(#fff,#121216);--encre:light-dark(#121216,#f4f4f6);--gris:light-dark(#f4f4f6,#1d1d23);--trait:light-dark(#e6e6ea,#2b2b32);--doux:light-dark(#5a5a64,#a9a9b4)}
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
header p,figcaption{color:var(--doux)}
main{padding-bottom:72px}
.post{display:grid;gap:22px}
.mots,.commentaire{display:grid;gap:16px}
.commentaire{padding:20px;border-radius:20px;background:var(--gris)}
.commentaire h2{font:500 1.0625rem/1.3 Textes,system-ui,sans-serif;letter-spacing:0}
pre{font:inherit;white-space:pre-wrap;overflow-wrap:anywhere}
small{display:inline-block;word-break:break-all;color:var(--doux);font-size:.8125rem;line-height:1.4}
figure{display:grid;gap:12px;margin-inline:-20px}
figcaption{margin-inline:20px;font-size:.9375rem}
button{justify-self:start;min-height:48px;padding:0 22px;border:0;border-radius:15px;background:var(--encre);color:var(--fond);font:500 1.0625rem/1.2 Textes,system-ui,sans-serif;cursor:pointer}
a:focus-visible,button:focus-visible{outline:2px solid var(--encre);outline-offset:3px}
ul,ol{display:grid;gap:12px;padding-left:24px}
li::marker{color:var(--doux);font-variant-numeric:tabular-nums}
.plus{padding-top:64px;display:grid;gap:18px}
@media(min-width:680px){figure{margin-inline:0}img{border-radius:20px}figcaption{margin-inline:0}}
</style>
</head>
<body>
<header class="cadre"><h1>${html(titre)}</h1>${blocs(intro)}</header>
<main class="cadre">
<section class="post">
<div class="mots">${aCopier("texte", texte, "Copier le texte")}</div>
<figure><img src="images/${image}" alt="${html(description)}" width="1080" height="1350"><figcaption>Appuyez longuement sur l’image, puis enregistrez-la dans vos photos.</figcaption></figure>
${commentaire ? `<div class="commentaire"><h2>Premier commentaire</h2>${aCopier("commentaire", commentaire, "Copier le commentaire")}</div>` : ""}
</section>
${Object.entries(autres)
  .filter(([nom]) => !/^Notes/.test(nom))
  .map(
    ([nom, corps]) =>
      `<section class="plus"><h2>${html(nom)}</h2>${blocs(corps)}</section>`,
  )
  .join("\n")}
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
copyFileSync(join(dossier, image), join(sortie, "images", image));
for (const p of ["stack-sans-headline.woff2", "stack-sans-text.woff2"])
  copyFileSync(
    join(__dirname, "../../apps/web/static/fonts", p),
    join(sortie, "polices", p),
  );
console.log(`page prête dans ${sortie}`);
