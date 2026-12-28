// Le premier post de son profil Facebook : l'éventail, un titre à la première personne et une soirée jazz devant.
const file = [
  ["electro", -2, "aide/", "violet"],
  ["club", 2, "tarifs/", "vert"],
  ["printemps", -1, "accueil", "rose"],
  ["parc", 1, "scanner/", "orange"],
  ["jazz", 0, "start/", "bleu"],
];

window.SCENES = {
  partage: eventail(
    "J’ai créé Evoly.<br>Un partage, svp ?",
    file
      .map(([k, i, q, t]) =>
        pose(
          billet(EV[k], 1.95, { q, t }),
          540 + i * 268,
          596 + i * i * 17,
          i * 8,
          9 - Math.abs(i),
        ),
      )
      .join(""),
  ),
};
