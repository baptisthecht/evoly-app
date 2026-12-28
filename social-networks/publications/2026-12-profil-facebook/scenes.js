// Cinq images sans phrase pour le premier post de son profil Facebook : il en choisit une (le porteur, 28 décembre 2026).
// Des organisateurs génériques, jamais un nom qui pourrait être vrai, et des dates encore à venir. Tous les codes ouvrent la page du post.
const q = "start/";
const concert = {
  ...EV.jazz,
  q,
  t: "bleu",
  org: "Le club de jazz",
  m: "févr.",
  f: [
    ["Date", "27 févr., 20 h"],
    ["Place", "C 14"],
    ["Tarif", "Normal · 28 €"],
    ["Titulaire", "Lucas Roy"],
  ],
};
const bal = { ...EV.printemps, q, l: "S", org: "La salle des fêtes" };
const festival = {
  ...EV.parc,
  q,
  l: "F",
  org: "Le festival",
  ev: "Fête<br>d’été",
};
const tournoi = {
  ...EV.club,
  q,
  org: "Le club de tennis",
  ev: "Tournoi<br>d’été",
  j: "10",
  m: "juil.",
  f: [
    ["Date", "10 juil., 9 h"],
    ["Court", "3"],
    ["Tarif", "Adulte · 15 €"],
    ["Titulaire", "Emma Lens"],
  ],
};
const humour = {
  ...EV.gala,
  q,
  l: "C",
  org: "Le café-théâtre",
  ev: "Soirée d’humour",
  j: "6",
  m: "mars",
  f: [
    ["Date", "6 mars, 20 h"],
    ["Place", "B 7"],
    ["Tarif", "Normal · 18 €"],
    ["Titulaire", "Inès Morel"],
  ],
};
const match = {
  ...EV.electro,
  q,
  t: "jaune",
  l: "R",
  org: "Le club de rugby",
  ev: "Match de gala",
  j: "17",
  m: "avr.",
  f: [
    ["Date", "17 avr., 15 h"],
    ["Tribune", "Est"],
    ["Tarif", "Adulte · 10 €"],
    ["Titulaire", "Sami Benali"],
  ],
};

const danse = {
  q,
  t: "bordeaux",
  l: "D",
  org: "L’école de danse",
  ev: "Gala<br>de danse",
  j: "12",
  m: "juin",
  f: [
    ["Date", "12 juin, 20 h"],
    ["Rang", "F"],
    ["Tarif", "Adulte · 14 €"],
    ["Titulaire", "Manon Faure"],
  ],
  code: "EV-5120-1",
};
const chorale = {
  q,
  t: "vert",
  l: "C",
  org: "La chorale",
  ev: "Grand<br>concert",
  j: "22",
  m: "mai",
  f: [
    ["Date", "22 mai, 18 h"],
    ["Rang", "C"],
    ["Tarif", "Normal · 12 €"],
    ["Titulaire", "Hugo Perrin"],
  ],
  code: "EV-6034-1",
};

// Cinq billets tenus comme des cartes, de gauche à droite ; `y` est le haut de celui de devant, `rayon` la distance jusqu'à la main.
// Seul celui de devant a une ombre : les cinq s'additionnaient en une tache grise.
const main = (billets, echelle, y, rayon, pas) =>
  billets
    .map((o, k) => {
      const i = k - 2;
      const a = (i * pas * Math.PI) / 180;
      return pose(
        billet(o, echelle, { ombre: i === 0 }),
        540 + Math.sin(a) * rayon,
        y + rayon * (1 - Math.cos(a)),
        i * pas,
        20 - Math.abs(i),
      );
    })
    .join("");

// Evi, le petit billet, avec ses mesures exactes : un corps de 118 sur 152, deux encoches à 68 % de la hauteur.
const evi = `<svg viewBox="0 0 118 152" height="420" style="display:block"><path d="M26 0H92A26 26 0 0 1 118 26V90.86A12.5 12.5 0 0 0 118 115.86V126A26 26 0 0 1 92 152H26A26 26 0 0 1 0 126V115.86A12.5 12.5 0 0 0 0 90.86V26A26 26 0 0 1 26 0Z" fill="#ff3d8b"/><g fill="#fff"><ellipse cx="40" cy="52" rx="15" ry="18"/><ellipse cx="78" cy="52" rx="15" ry="18"/></g><g fill="#121216"><ellipse cx="40" cy="53" rx="8" ry="9"/><ellipse cx="78" cy="53" rx="8" ry="9"/><path d="M41 80H77A2 2 0 0 1 79 82A20 9 0 0 1 39 82A2 2 0 0 1 41 80Z"/></g></svg>`;

// Une corde de fête : chaque billet pend à sa pince, penché comme la corde à cet endroit.
const corde = (y, billets) => {
  const creux = 44;
  const part = (x) => (x + 40) / 1160;
  return `<svg viewBox="0 0 1080 1350" style="position:absolute;inset:0"><path d="M-40 ${y}Q540 ${y + creux * 2} 1120 ${y}" fill="none" stroke="#fff" stroke-width="8"/></svg>${billets
    .map((o, i) => {
      const x = 222 + i * 318;
      const u = part(x);
      const pente = Math.atan((4 * creux * (1 - 2 * u)) / 1160);
      return `<div class="obj pendu" style="left:${x}px;top:${y + 4 * creux * u * (1 - u) - 6}px;transform:translateX(-50%) rotate(${pente}rad)">${billet(o, 1.02)}<i class="pince"></i></div>`;
    })
    .join("")}`;
};

// Un mur de billets, penché, plus grand que l'image : une colonne sur deux monte d'un demi-billet.
const mur = (colonnes, echelle = 1.18) =>
  `<div class="mur" style="--colonne:${280 * echelle}px">${colonnes
    .map(
      (billets, c) =>
        `<div style="transform:translateY(${c % 2 ? -(477 * echelle) / 2 : 0}px)">${billets.map((o) => billet(o, echelle, { ombre: false })).join("")}</div>`,
    )
    .join("")}</div>`;

// La page d'un événement, celle du téléphone de l'accueil, avec la soirée d'humour.
const telephone = () => {
  const x = document.createElement("div");
  x.innerHTML = telPage();
  const ecrire = (sel, texte) => (x.querySelector(sel).innerHTML = texte);
  ecrire(".cover-t", "Soirée<br>d’humour");
  ecrire(".cover-s", "Le café-théâtre · 6 mars 2027");
  ecrire(".h-screen", "Soirée d’humour");
  ecrire("[data-o=dateLong]", "Samedi 6 mars 2027");
  x.querySelector(".m-body .stack").lastElementChild.lastChild.textContent =
    "Le café-théâtre";
  ecrire("[data-o=prixPrev]", "15,00&nbsp;€");
  ecrire("[data-o=prix]", "18,00&nbsp;€");
  ecrire("[data-o=prixRed]", "12,00&nbsp;€ · moins de 26 ans");
  return `<div style="${couleurs("violet")}">${x.innerHTML}</div>`;
};

window.SCENES = {
  evi: seul(
    main([humour, bal, concert, festival, tournoi], 1.6, 520, 1340, 10.5) +
      pose(evi, 540, 184, -4, 19),
  ),
  mur: seul(
    mur([
      [chorale, danse, match, concert],
      [festival, tournoi, humour, bal],
      [danse, concert, festival, match],
      [chorale, match, bal, chorale],
      [humour, tournoi, concert, danse],
    ]),
    "#121216",
  ),
  guirlande: seul(
    corde(112, [bal, concert, tournoi]) + corde(740, [humour, match, festival]),
    "#ff3d8b",
  ),
  eventail: seul(
    logo() +
      main([concert, match, tournoi, festival, danse], 1.78, 290, 1440, 10.5),
    "#f4f4f6",
  ),
  telephone: seul(
    pose(relief(telephone(), 2.35, 6, -14, 3), 560, 150),
    "#ff3d8b",
  ),
};
