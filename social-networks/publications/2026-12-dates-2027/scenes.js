// L'astuce de la semaine : les week-ends de 2027 sans vacances scolaires ni long week-end, en France. Le compte et ses choix : legendes.md.
const LIBRES = {
  1: [9, 16, 23, 30],
  3: [13, 20],
  5: [22, 29],
  6: [5, 12, 19, 26],
  9: [4, 11, 18, 25],
  10: [2, 9, 16],
  11: [20, 27],
  12: [4, 11],
};

window.SCENES = {
  "dates-1": conseil(
    "52 week-ends<br>en 2027.<br>Il en reste 23.",
    annee(2027, LIBRES),
    {
      classe: "une",
      note: "En rose : ni vacances scolaires, ni long week-end.",
    },
  ),
  "dates-2": conseil(
    "25 sont pris par les<br>vacances scolaires.",
    comptes([
      ["Hiver", "Samedis du 6 février au 6 mars", 5],
      ["Printemps", "Samedis du 3 avril au 1er mai", 5],
      ["Été", "Samedis du 3 juillet au 28 août", 9],
      ["Toussaint", "Samedis du 23 octobre au 6 novembre", 3],
      ["Noël", "Samedis 2 janvier, 18 et 25 décembre", 3],
    ]),
    {
      classe: "tasse",
      note: "Pris dès qu’une des trois zones est en vacances.<br>Source : service-public.gouv.fr, décembre 2026",
    },
  ),
  "dates-3": conseil(
    "4 autres pris par<br>les longs week-ends.",
    semaine([
      ["Pâques", "Lundi 29 mars", ["S 27", "D 28", "+L 29"]],
      ["Ascension", "Jeudi 6 mai, pont", ["+J 6", "V 7", "S 8", "D 9"]],
      ["Pentecôte", "Lundi 17 mai", ["S 15", "D 16", "+L 17"]],
      ["Armistice", "Jeudi 11 nov., pont", ["+J 11", "V 12", "S 13", "D 14"]],
    ]),
    {
      fond: "blanc",
      classe: "tasse",
      note: "Vendredi 7 mai : pas d’école dans les zones A, B et C.<br>Le 8 mai, férié, tombe ce samedi-là.<br>Sources : service-public.gouv.fr et api.gouv.fr",
    },
  ),
  "dates-4": conseil(
    "En février et en avril,<br>il n’en reste aucun.",
    dates([
      [
        "Février : en vacances",
        [
          ["6", "Zone C", "pris"],
          ["13", "A et C", "pris"],
          ["20", "Toutes", "pris"],
          ["27", "A et B", "pris"],
        ],
      ],
      [
        "Avril : en vacances",
        [
          ["3", "Zone C", "pris"],
          ["10", "A et C", "pris"],
          ["17", "Toutes", "pris"],
          ["24", "A et B", "pris"],
        ],
      ],
    ]) + `<p class="quoi">Une seule zone ? Il en reste 27.</p>`,
    {
      classe: "tasse",
      note: "Élection présidentielle les dimanches 11 et 25 avril :<br>demandez si la salle sert de bureau de vote.<br>Sources : service-public.gouv.fr et elysee.fr",
    },
  ),
  "dates-5": conseil(
    "23 samedis pour 2027.",
    mois([
      ["Janvier", LIBRES[1]],
      ["Février", "Selon votre zone"],
      ["Mars", LIBRES[3]],
      ["Avril", "Selon votre zone"],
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
      note: "Pour une seule zone, 4 dates de plus :<br>A : 6 février, 6 mars, 3 avril, 1er mai.<br>B : 6 et 13 février, 3 et 10 avril.<br>C : 27 février, 6 mars, 24 avril, 1er mai.<br>Hors Corse et outre-mer.",
    },
  ),
  "dates-6": clinDOeil(
    "Votre date est choisie ?<br>Ouvrez les ventes.",
    pose(billet(EV.jazz, 3.1), 540, 600, -5),
  ),
  // la première image de deux sujets à venir
  "suite-file": conseil(
    "300 personnes,<br>un seul scanner :<br>50 minutes de file.",
    `<div class="file"><i></i></div><p class="geant">À deux, 25.</p>`,
    {
      classe: "une",
      note: "Hypothèse : 10 secondes par personne, tout le monde<br>arrivé en même temps. C’est l’attente du dernier.",
    },
  ),
  "suite-affiche": conseil(
    "20 h : les portes<br>ou le concert ?",
    `<div class="affiche"><p>Concert</p><p>Samedi 9 octobre</p><strong>20 h</strong></div>`,
    { classe: "une" },
  ),
};
