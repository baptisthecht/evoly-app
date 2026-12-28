// Les quatre pistes, prêtes à servir : une publication de plus tient en quelques lignes de scenes.js.
//
//   eventail(titre, objets)                    fond gris clair, titre au milieu, objets coupés par le bas (le profil)
//   rebours(couleur, quand, titre, objets)     un moment de l'événement : aplat de couleur, « J-30 » en géant
//   grosPlan(titre, objets, fond)              un morceau du produit agrandi, une phrase dessous
//   anneau(titre, objets, rose)                le symbole en géant ; dansLaFente() y fait passer les billets
//   banniere(objets, genre)                    la bannière de la page LinkedIn, avec la phrase d'Evoly
//   seul(objets, fond)                         des objets sans phrase, pour un profil personnel
//
// Un titre tient sur deux lignes ; <br> choisit la coupure, avant un groupe de mots et jamais au milieu.

const image =
  (classe, contenu, style = "") =>
  (e) => {
    e.className = `post ${classe}`;
    if (style) e.setAttribute("style", style);
    e.innerHTML = contenu;
  };

window.eventail = (titre, objets) =>
  image("eventail", `${logo()}<h1>${titre}</h1>${objets}`);

window.rebours = (couleur, quand, titre, objets) =>
  image(
    "rebours",
    `${logo()}<p class="quand marge">${quand}</p><h1>${titre}</h1>${objets}`,
    couleurs(couleur),
  );

window.grosPlan = (titre, objets, fond = "") =>
  image(
    "gros-plan",
    `<div class="vue" style="${fond ? `background:${fond}` : ""}">${objets}</div><h1>${titre}</h1>${logo()}`,
  );

// L'anneau garde l'angle du logo : sa fente monte vers la droite à 52°, et fait 19,26 % de son diamètre. Un billet y
// glisse tourné de 38°. L'anneau, lui, ne tourne ni ne se déforme jamais (UIUX/logos/final/LISEZMOI.md).
const ANGLE = (52 * Math.PI) / 180;
const GEANT = { d: 1520, x: 470, y: 1260 };
const lelong = ({ x, y }, r) => [
  x + Math.cos(ANGLE) * r,
  y - Math.sin(ANGLE) * r,
];
const symbole = ({ d, x, y }) =>
  `<svg class="symbole-geant" viewBox="0 0 100 100" style="left:${x - d / 2}px;top:${y - d / 2}px;width:${d}px;height:${d}px"><use href="#symbole"/></svg>`;

/** Les billets, l'un derrière l'autre dans la fente ; `depart` avance ou recule la file, en pixels. */
window.dansLaFente = (billets, depart, anneau = GEANT) => {
  const echelle = (anneau.d * 0.1926 - anneau.d * 0.012) / 280;
  const pas = 477 * echelle + anneau.d * 0.016;
  return billets
    .map((b, i) => {
      const [x, y] = lelong(anneau, depart + i * pas);
      return `<div class="obj" style="left:${x}px;top:${y}px;transform:translate(-50%,-50%) rotate(38deg)">${billet(b, echelle, { ombre: false })}</div>`;
    })
    .join("");
};

/** Les moyens de paiement, droits, le long de la fente (noms : les classes pi-- du site). */
window.paiementsDansLaFente = (noms, depart = 40, pas = 234) =>
  noms
    .map((nom, i) => {
      const [x, y] = lelong(GEANT, depart + i * pas);
      return `<div class="obj tuile" style="left:${x}px;top:${y}px;transform:translate(-50%,-50%)"><span class="pi pi--${nom}"></span></div>`;
    })
    .join("");

window.anneau = (titre, objets, rose = false) =>
  image(
    `anneau${rose ? " plein" : ""}`,
    `${symbole(GEANT)}${objets}<h1>${titre}</h1>${logo()}`,
  );

/** Un profil personnel : les objets parlent seuls, sans phrase. Sur l'encre, le logo est blanc. */
window.seul = (objets, fond = "#f4f4f6") =>
  image(
    "seul",
    objets,
    `background:${fond};color:${fond === "#121216" ? "#fff" : "#121216"}`,
  );

window.banniere =
  (objets, genre = "") =>
  (e) => {
    e.className = `banniere ${genre}`;
    e.innerHTML = `${objets}<h1>Votre billetterie,<br>en 2 minutes.</h1>`;
  };

/** L'anneau de la bannière, plus petit, avec ses billets. */
window.anneauDeBanniere = (billets) => {
  const a = { d: 720, x: 1300, y: 350 };
  return symbole(a) + dansLaFente(billets, 0, a);
};
