// Le carrousel « L'astuce de la semaine » : cinq ou six images, une idée par image, Evoly sur la dernière seulement.
//
//   conseil(titre, contenu, { fond, note, classe })   une image : titre à gauche, contenu dessous, note en petit en bas
//   fiche(...parts)                      une fiche détachable, coupée entre ses parts : part(qui, quoi, texte, "vous")
//   rangees([[nom, precision, etat]])    un tableau à trois colonnes au plus ; etat : aSalle("…") ou aVous("…")
//   cases([[question, [réponses]]])      des réponses à trouver ; « +Oui » est cochée
//   jours(["J-5", "4", …], [allumés])    une suite de jours, ceux qui comptent sont pleins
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

window.clinDOeil = (titre, objets) => (e) => {
  e.className = "post conseil clin";
  e.innerHTML = `${logo()}<h1>${titre}</h1><p class="adresse marge">evoly.me</p>${objets}`;
};
