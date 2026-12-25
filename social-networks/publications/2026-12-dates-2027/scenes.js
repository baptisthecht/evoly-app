// L'astuce de la semaine : les week-ends de 2027 sans congé scolaire ni long week-end. Le compte et ses choix : legendes.md.
const LIBRES = {
  1: [9, 16, 23, 30],
  2: [6, 13],
  3: [13, 20],
  4: [3, 10, 17],
  5: [22, 29],
  6: [5, 12, 19, 26],
  9: [4, 11, 18],
  10: [2, 9, 16],
  11: [20, 27],
  12: [4, 11, 18],
};
const LU = "lu le 25 décembre 2026";

window.SCENES = {
  "dates-1": conseil(
    "52 week-ends<br>en 2027.<br>Il en reste 28.",
    annee(2027, LIBRES),
    { classe: "une", note: "En rose : ni congé scolaire, ni long week-end." },
  ),
  "dates-2": conseil(
    "20 week-ends pris par<br>les congés scolaires.",
    comptes([
      ["Détente (carnaval)", "Samedis du 20 février au 6 mars", 3],
      ["Printemps", "Samedis du 24 avril au 8 mai", 3],
      ["Été", "Samedis du 3 juillet au 28 août", 9],
      ["Automne", "Samedis du 23 octobre au 6 novembre", 3],
      ["Hiver", "Samedis 2 janvier et 25 décembre", 2],
    ]),
    {
      classe: "tasse",
      note: `Un festival d’été y a son public : tout dépend du vôtre.<br>Source : enseignement.be, ${LU}`,
    },
  ),
  "dates-3": conseil(
    "4 autres pris par<br>les longs week-ends.",
    semaine([
      ["Pâques", "Lundi 29 mars", ["S 27", "D 28", "+L 29"]],
      ["Pentecôte", "Lundi 17 mai", ["S 15", "D 16", "+L 17"]],
      [
        "Fête de la Fédération",
        "Lundi 27 septembre",
        ["S 25", "D 26", "+L 27"],
      ],
      ["Armistice", "Jeudi 11 nov., pont", ["+J 11", "V 12", "S 13", "D 14"]],
    ]),
    {
      fond: "blanc",
      classe: "tasse",
      note: "Fédération Wallonie-Bruxelles : congé scolaire.<br>Mardi gras, le 9 février, n’est pas compté.<br>Sources : enseignement.be et Observatoire royal",
    },
  ),
  "dates-4": conseil(
    "En mars et en avril,<br>il n’en reste que 5.",
    dates([
      [
        "Mars",
        [
          ["6", "Congé", "pris"],
          ["13", "Libre"],
          ["20", "Libre"],
          ["27", "Pâques", "pris"],
        ],
      ],
      [
        "Avril",
        [
          ["3", "Libre"],
          ["10", "Libre"],
          ["17", "Libre"],
          ["24", "Congé", "pris"],
        ],
      ],
    ]) +
      `<p class="quoi">Réservez la salle maintenant.</p><p>Demandez deux dates, gardez-en une.</p>`,
    { classe: "tasse", note: `Source : enseignement.be, ${LU}` },
  ),
  "dates-5": conseil(
    "28 samedis pour 2027.",
    mois([
      ["Janvier", LIBRES[1]],
      ["Février", LIBRES[2]],
      ["Mars", LIBRES[3]],
      ["Avril", LIBRES[4]],
      ["Mai", LIBRES[5]],
      ["Juin", LIBRES[6]],
      ["Juillet, août", "Vacances d’été"],
      ["Septembre", LIBRES[9]],
      ["Octobre", LIBRES[10]],
      ["Novembre", LIBRES[11]],
      ["Décembre", LIBRES[12]],
    ]),
    {
      fond: "blanc",
      classe: "agenda",
      note: "Belgique francophone, sans congé ni long week-end.<br>Étudiants : examens en janvier et dès fin mai,<br>congé dès le 17 avril.<br>Flandre : congés les 6 et 13 février, 3 et 10 avril.",
    },
  ),
  "dates-6": clinDOeil(
    "Votre date est choisie ?<br>Ouvrez les ventes.",
    pose(billet(EV.bal, 3.1), 540, 600, -5),
  ),
  // la première image de deux sujets à venir
  "suite-file": conseil(
    "300 personnes,<br>un seul scanner :<br>50 minutes de file.",
    `<div class="file"><i></i></div><p class="geant">À deux, 25.</p>`,
    {
      classe: "une",
      note: "Hypothèse : 10 secondes par personne, tout le monde<br>arrivé en même temps. C’est l’attente du dernier.",
    },
  ),
  "suite-affiche": conseil(
    "20 h : les portes<br>ou le concert ?",
    `<div class="affiche"><p>Concert</p><p>Samedi 9 octobre</p><strong>20 h</strong></div>`,
    { classe: "une" },
  ),
};
