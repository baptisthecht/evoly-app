// Les objets d'Evoly, faits avec le balisage et les styles du site, dans la page d'accueil elle-même : ils suivent le
// produit. Chaque fonction rend du HTML, à poser sur une image avec pose().
//
//   billet(EV.bal, 2)               un billet, à l'échelle 2 (280 px de large à l'échelle 1)
//   telPage(), scan(heure, n, ok)   l'iPhone avec la page de vente, ou avec le scanner
//   formulaire(), paliers, carte()  la barre de création en colonne, les paliers de prix, un e-mail automatique
//   relief(objet, zoom)             le même objet, agrandi et penché comme sur l'accueil
//   etat("ok" | "ko", texte)        une pastille d'état ; pastille(...) la pose droite sur l'image
//   pose(objet, x, y, rotation)     x, y : le milieu de son bord haut, en pixels de l'image

// Les couleurs d'événement du site (apps/web/sources/cadre/themes.json) : couleur, lueur, dégradé, encre lisible dessus.
window.TH = {
  bleu: ["#1e6bff", "#3b6dff", "#1a2a66", "#0b1230", "#ffffff"],
  violet: ["#7c4dff", "#9a7bff", "#2c1a66", "#100a29", "#ffffff"],
  rose: ["#ff4fa3", "#ff6fb3", "#5e1638", "#230814", "#121216"],
  bordeaux: ["#7a1f35", "#c4405f", "#4d1222", "#1d060c", "#ffffff"],
  orange: ["#ff5a1f", "#ff7a45", "#6b2410", "#250b04", "#121216"],
  jaune: ["#ffd43b", "#ffd43b", "#5a4a12", "#1f1a06", "#121216"],
  vert: ["#12b76a", "#2ed18a", "#0e4a33", "#041a12", "#121216"],
  noir: ["#17171c", "#55555f", "#26262c", "#0b0b0e", "#ffffff"],
};
window.EV = {
  // Aucun organisateur ne porte le nom d'un vrai : le chercher sur le web avant d'en ajouter un. Dates de 2027, bons jours.
  bal: {
    t: "bleu",
    l: "D",
    org: "Cercle de droit",
    ev: "Bal des Lumières",
    j: "9",
    m: "oct.",
    f: [
      ["Date", "9 oct., 20 h"],
      ["Lieu", "Dinant"],
      ["Tarif", "Normal · 22 €"],
      ["Titulaire", "Léa Martin"],
    ],
    code: "EV-1048-1",
  },
  gala: {
    t: "violet",
    l: "G",
    org: "Comité du gala",
    ev: "Gala des Ingénieurs",
    j: "13",
    m: "nov.",
    f: [
      ["Date", "13 nov., 19 h"],
      ["Tenue", "Soirée"],
      ["Tarif", "Gala · 45 €"],
      ["Titulaire", "Inès Morel"],
    ],
    code: "EV-2710-1",
  },
  printemps: {
    t: "rose",
    l: "C",
    org: "Comité des fêtes",
    ev: "Bal de Printemps",
    j: "20",
    m: "mars",
    f: [
      ["Date", "20 mars, 20 h"],
      ["Entrée", "Nord"],
      ["Tarif", "Normal · 20 €"],
      ["Titulaire", "Chloé Girard"],
    ],
    code: "EV-1932-1",
  },
  parc: {
    t: "orange",
    l: "N",
    org: "Les Nuits du Parc",
    ev: "Les Nuits du Parc",
    j: "2",
    m: "juil.",
    f: [
      ["Date", "2 juil., 18 h"],
      ["Scène", "Lac"],
      ["Tarif", "1 jour · 35 €"],
      ["Titulaire", "Noah Petit"],
    ],
    code: "EV-2207-1",
  },
  club: {
    t: "vert",
    l: "T",
    org: "Tennis Club du Lac",
    ev: "Souper du club",
    j: "6",
    m: "nov.",
    f: [
      ["Date", "6 nov., 19 h"],
      ["Table", "12"],
      ["Tarif", "Adulte · 25 €"],
      ["Titulaire", "Emma Lens"],
    ],
    code: "EV-0312-1",
  },
  jazz: {
    t: "bordeaux",
    l: "J",
    org: "Les Amis du Jazz",
    ev: "Soirée Jazz & Vin",
    j: "27",
    m: "nov.",
    f: [
      ["Date", "27 nov., 20 h"],
      ["Place", "C 14"],
      ["Tarif", "Normal · 28 €"],
      ["Titulaire", "Lucas Roy"],
    ],
    code: "EV-4418-1",
  },
  electro: {
    t: "noir",
    l: "M",
    org: "Collectif Minuit",
    ev: "Minuit Électro",
    j: "15",
    m: "oct.",
    f: [
      ["Date", "15 oct., 23 h"],
      ["Salle", "2"],
      ["Tarif", "Entrée · 12 €"],
      ["Titulaire", "Sami Benali"],
    ],
    code: "EV-3305-1",
  },
};
// le billet revendu et son remplaçant, comme sur le site : l'ancien est le deuxième billet de Léa
window.ANCIEN = { ...EV.bal, code: "EV-1048-2", cl: "vieux" };
window.NOUVEAU = {
  ...EV.bal,
  code: "EV-2291-1",
  q: "tarifs/",
  f: [
    ["Date", "9 oct., 20 h"],
    ["Lieu", "Dinant"],
    ["Tarif", "Normal · 22 €"],
    ["Titulaire", "Hugo Simon"],
  ],
};
// le prix d'Evoly, écrit comme un billet ; pas de symbole dessus : le logo ne penche jamais
window.ZERO = {
  t: "noir",
  l: "E",
  org: "Evoly",
  k: "Organisateur",
  ev: "Le prix pour vous",
  j: "0 €",
  m: "",
  f: [
    ["Abonnement", "0 €"],
    ["Commission", "0 €"],
    ["Carte bancaire", "Pas demandée"],
    ["Fonctions", "Toutes"],
  ],
  code: "evoly.me/tarifs",
  q: "tarifs/",
  cl: "zero",
};
window.couleurs = (t) => {
  const [c, g, f, to, ink] = TH[t];
  return `--c:${c};--c-glow:${g};--c-from:${f};--c-to:${to};--c-ink:${ink}`;
};
window.qr = (q = "accueil") =>
  `<svg viewBox="-1 -1 ${QRS[q].n + 2} ${QRS[q].n + 2}"><path d="${QRS[q].d}"/></svg>`;
window.billet = (o, s = 2, plus = {}) => {
  o = { ...o, ...plus };
  return `<div class="pzw${o.cl ? " " + o.cl : ""}" style="${couleurs(o.t)};--s:${s}">${o.ombre === false ? "" : '<i class="pz-sh"></i>'}<div class="pz"><div class="pz-top"><span class="pz-org">${o.l}</span><span>${o.org}</span><span class="pz-k">${o.k ?? "Billet"}</span></div><div class="pz-head"><p class="pz-ev">${o.ev}</p><p class="pz-day"><b>${o.j}</b><span>${o.m}</span></p></div><div class="pz-cut"></div><div class="pz-f">${o.f.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join("")}</div><div class="pz-qr">${o.viseur ? `<span class="viseur">${qr(o.q)}<i></i><i></i><i></i><i></i></span>` : qr(o.q)}<span class="pz-code">${o.code}</span></div></div>${o.apres ?? ""}</div>`;
};
// pose un objet : x, y = le milieu de son bord haut, r = sa rotation
window.pose = (html, x, y, r = 0, z = 1, plus = "") =>
  `<div class="obj" style="left:${x}px;top:${y}px;z-index:${z};transform:translateX(-50%) rotate(${r}deg);${plus}">${html}</div>`;
window.logo = () =>
  `<svg class="logo-evoly" viewBox="0 0 555.93 104.58"><use href="#logo"/></svg>`;
window.etat = (quoi, texte) =>
  `<span class="state state-${quoi}"><svg class="state-ic"><use href="#s-${quoi}"/></svg>${texte}</span>`;
window.copie = (sel) => document.querySelector(sel).cloneNode(true).outerHTML;
// un objet du site, agrandi (z) et penché en relief comme sur l'accueil
window.relief = (html, z = 2, rx = 5, ry = -12, rz = 1.5) =>
  `<div class="relief" style="transform:rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)"><div style="zoom:${z};transform-style:preserve-3d">${html}</div></div>`;
window.telPage = () =>
  copie(".it-phone .ip").replaceAll("9 janvier 2027", "9 octobre 2027");
window.telScan = () =>
  `<div class="c2" style="display:contents">${copie(".c2-phone .ip")}</div>`;
window.carte = (n) => {
  const m = document
    .querySelectorAll(".g1-it")
    [n].querySelector(".g1-mail")
    .cloneNode(true);
  return `<div class="g1" style="display:contents"><div class="courrier" style="${couleurs("bleu")}">${m.outerHTML}</div></div>`;
};
window.lettre = (n) =>
  [...document.querySelectorAll(".g1-it")].findIndex((e) =>
    e.textContent.includes(n),
  );
window.paliers = `<div class="d1-card d1-pal-o paliers" style="${couleurs("violet")}"><p class="d1-ch"><b>Entrée</b><span class="t-k">3 paliers de prix</span></p><ol class="d1-steps" role="list"><li class="is-done"><i></i><div><b>Prévente</b><span class="t-k">120 sur 120</span></div><b class="num">18,00 €</b><span class="state state-ok"><svg class="state-ic"><use href="#s-ok"/></svg>Épuisé</span></li><li class="is-now"><i></i><div><b>Normal</b><span class="t-k">172 sur 280</span><span class="gauge is-thin d1-g"><span style="--w: 61%"></span></span></div><b class="num">22,00 €</b><span class="state state-ok"><i class="state-pt"></i>En cours</span></li><li class="is-next"><i></i><div><b>Jour J</b><span class="t-k">le 9 octobre</span></div><b class="num">25,00 €</b><span class="state"><i class="state-pt"></i>À venir</span></li></ol></div>`;
window.scan = (heure, n, valide) => {
  const x = document.createElement("div");
  x.innerHTML = telScan();
  x.querySelector(".st-t").textContent = heure;
  x.querySelector("[data-c2-count]").textContent = n;
  if (!valide) {
    x.querySelector(".c2-slot").classList.remove("is-on");
    const v = x.querySelector(".c2-vf");
    v.classList.remove("is-ok", "has-qr");
    x.querySelectorAll(".c2-qr").forEach((q) => q.classList.remove("is-shown"));
  }
  return x.innerHTML;
};
window.pastille = (quoi, texte, x, y, z = 1.9) =>
  `<div class="obj pastille-droite" style="left:${x}px;top:${y}px;z-index:9;transform:translate(-50%,-50%)"><div style="zoom:${z}">${etat(quoi, texte)}</div></div>`;
window.formulaire = (bouton = true) => {
  const x = document.createElement("div");
  x.innerHTML = copie(".hx-bar");
  x.querySelector("#hx-nom").setAttribute("value", "Bal des Lumières");
  x.querySelector("#hx-prix").setAttribute("value", "22");
  const v = x.querySelector(".hx-date-v");
  v.classList.remove("is-ph");
  v.textContent = "9 octobre 2027";
  if (!bouton) x.querySelector(".hx-go").remove();
  return `<div class="formulaire">${x.innerHTML}</div>`;
};
