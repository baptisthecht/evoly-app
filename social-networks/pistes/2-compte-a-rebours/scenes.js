// Piste 2, le compte à rebours : un moment de l'événement par image, une couleur par moment. Gardée pour LinkedIn.
// Les couleurs d'événement vont d'ordinaire aux objets, pas aux fonds (docs/DECISIONS.md) : c'est le parti de la piste.
const rappel = (quand) => relief(carte(lettre(quand)), 2.82, 6, 12, -4);
const telephone = (ecran, y = 732, x = 652) =>
  pose(relief(ecran, 2.15, 6, -14, 3), x, y);

window.SCENES = {
  "rebours-1": rebours(
    "bleu",
    "J-30",
    "Votre billetterie est<br>en ligne, gratuitement.",
    telephone(telPage()),
  ),
  "rebours-2": rebours(
    "orange",
    "J-14",
    "Le prix monte tout seul<br>après 120 billets.",
    pose(relief(paliers, 2.12, 6, 12, -3), 540, 754),
  ),
  "rebours-3": rebours(
    "violet",
    "J-7",
    "Le rappel part<br>à 10&nbsp;h, sans vous.",
    pose(rappel("J-7"), 540, 830),
  ),
  "rebours-4": rebours(
    "jaune",
    "J-1",
    "Votre équipe reçoit<br>un simple lien.",
    telephone(scan("18:42", "0", false)),
  ),
  "rebours-5": rebours(
    "vert",
    "Jour J",
    "Un coup d’œil<br>suffit à l’entrée.",
    telephone(scan("21:07", "312", true), 690, 676) +
      pose(relief(copie(".c2-gc"), 1.8, 6, 12, -4), 300, 1030, 0, 3),
  ),
  "rebours-6": rebours(
    "bordeaux",
    "J+1",
    "Le merci est parti deux<br>heures après la fin.",
    pose(rappel("Après"), 540, 830),
  ),
  "rebours-banniere": banniere(
    [
      ["bleu", ""],
      ["orange", "J-14"],
      ["violet", "J-7"],
      ["jaune", "J-1"],
      ["vert", "Jour J"],
    ]
      .map(([t, q]) => `<p style="${couleurs(t)}"><b>${q}</b></p>`)
      .join(""),
    "en-bandes",
  ),
};
