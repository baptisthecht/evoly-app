// Le carrousel « L'astuce de la semaine » : cinq ou six images, une idée par image, Evoly sur la dernière seulement.
//
//   conseil(titre, contenu, { fond, note, classe })   une image : titre à gauche, contenu dessous, note en petit en bas
//   fiche(...parts)                      une fiche détachable, coupée entre ses parts : part(qui, quoi, texte, "vous")
//   rangees([[nom, precision, etat]])    un tableau à trois colonnes au plus ; etat : aSalle("…") ou aVous("…")
//   cases([[question, [réponses]]])      des réponses à trouver ; « +Oui » est cochée
//   jours(["J-5", "4", …], [allumés])    une suite de jours, ceux qui comptent sont pleins
//   annee(2027, { 1: [9, 16], … })       un petit billet par samedi, une colonne par mois : libre en rose, pris en creux gris
//   comptes([[nom, précision, 3]])       des rangées avec autant de billets gris que de week-ends pris
//   semaine([[nom, précision, ["S 27", "D 28", "+L 29"]]])   un long week-end, jour par jour ; « + » est le congé
//   dates([["Mars", [["13", "Libre"], ["27", "Pâques", "pris"]]]])   de grands billets datés, mois par mois
//   mois([["Janvier", [9, 16]], ["Juillet, août", "Vacances"]])   le calendrier à garder
//   clinDOeil(titre, objets)             la dernière image : le logo, une phrase liée au sujet, evoly.me
//
// Un code couleur tient d'une image à l'autre : blanc, ce que la salle couvre ; rose, ce qui revient à l'organisateur. Il est toujours
// doublé par des mots. Le texte courant fait 44 px au moins (16 px au téléphone) ; seule la note descend à 34 px, et
// l'outil de rendu le vérifie.

window.conseil =
  (titre, contenu, { fond = "", note = "", classe = "" } = {}) =>
  (e) => {
    e.className = `post conseil ${fond} ${classe}`;
    e.innerHTML = `<h1>${titre}</h1>${contenu}${note ? `<p class="note marge">${note}</p>` : ""}`;
  };

window.part = (qui, quoi, texte = "", genre = "salle") =>
  `<div class="part ${genre}"><div><p class="qui">${qui}</p><p class="quoi">${quoi}</p>${texte ? `<p>${texte}</p>` : ""}</div></div>`;
window.fiche = (...parts) => `<div class="fiche">${parts.join("")}</div>`;

const etiquette = (genre) => (texte) =>
  `<span class="a a-${genre}">${texte}</span>`;
window.aSalle = etiquette("salle");
window.aVous = etiquette("vous");
window.rangees = (lignes) =>
  `<ul class="rangees">${lignes.map(([nom, precision, etat]) => `<li><div><b>${nom}</b><span>${precision}</span></div>${etat}</li>`).join("")}</ul>`;

window.cases = (questions) =>
  `<div class="cases">${questions.map(([q, reponses]) => `<div><p class="quoi">${q}</p><ul${reponses.length > 2 ? ' class="hautes"' : ""}>${reponses.map((r) => `<li${r[0] === "+" ? ' class="cochee"' : ""}><i></i>${r.replace(/^\+/, "")}</li>`).join("")}</ul></div>`).join("")}</div>`;

window.jours = (noms, pleins) =>
  `<ol class="jours">${noms.map((n) => `<li class="${pleins.includes(n) ? "plein" : ""}">${n}</li>`).join("")}</ol>`;

const NOMS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
window.annee = (an, libres) =>
  `<div class="annee">${NOMS.map((nom, m) => {
    const samedis = [];
    for (let j = 1; j <= new Date(an, m + 1, 0).getDate(); j++)
      if (new Date(an, m, j).getDay() === 6) samedis.push(j);
    return `<div>${samedis.map((j) => `<i class="mini${libres[m + 1]?.includes(j) ? " libre" : ""}"></i>`).join("")}<b>${nom}</b></div>`;
  }).join("")}</div>`;

window.comptes = (lignes) =>
  `<ul class="comptes">${lignes.map(([nom, precision, n]) => `<li><b>${nom}</b><div>${'<i class="mini"></i>'.repeat(n)}</div><strong>${n}</strong><span>${precision}</span></li>`).join("")}</ul>`;

window.semaine = (lignes) =>
  `<ul class="semaine">${lignes.map(([nom, precision, cases]) => `<li><div><b>${nom}</b><span>${precision}</span></div><ol>${cases.map((c) => `<li${c[0] === "+" ? ' class="conge"' : ""}>${c.replace(/^\+/, "").replace(" ", "<br>")}</li>`).join("")}</ol></li>`).join("")}</ul>`;

window.dates = (parMois) =>
  parMois
    .map(
      ([nom, billets]) =>
        `<p class="qui">${nom}</p><div class="dates">${billets.map(([jour, mot, pris]) => `<div class="mini${pris ? "" : " libre"}"><b>${jour}</b><span>${mot}</span></div>`).join("")}</div>`,
    )
    .join("");

window.mois = (lignes) =>
  `<ul class="mois">${lignes.map(([nom, jours]) => `<li><b>${nom}</b>${Array.isArray(jours) ? `<div>${jours.map((j) => `<i>${j}</i>`).join("")}</div>` : `<span>${jours}</span>`}</li>`).join("")}</ul>`;

window.clinDOeil = (titre, objets) => (e) => {
  e.className = "post conseil clin";
  e.innerHTML = `${logo()}<h1>${titre}</h1><p class="adresse marge">evoly.me</p>${objets}`;
};
