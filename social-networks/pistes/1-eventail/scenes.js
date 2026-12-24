// Piste 1, l'éventail : retenue pour le profil le 24 décembre 2026. Les billets du site, comme sur l'image de partage.
const file = [
  ["jazz", 0],
  ["club", 1],
  ["parc", 2],
  ["gala", 3],
  ["bal", 4],
];
const ouvert = [
  ["gala", -2, "aide/"],
  ["club", 2, "tarifs/"],
  ["printemps", -1, "start/"],
  ["parc", 1, "scanner/"],
  ["bal", 0, "accueil"],
];
const valide = `<span class="posee a-droite">${etat("ok", "Billet valide")}</span>`;

window.SCENES = {
  "eventail-1": eventail(
    "Votre billetterie,<br>en 2 minutes.",
    ouvert
      .map(([k, i, q]) =>
        pose(
          billet(EV[k], 1.95, { q }),
          540 + i * 268,
          596 + i * i * 17,
          i * 8,
          9 - Math.abs(i),
        ),
      )
      .join(""),
  ),
  "eventail-2": eventail(
    "Evoly ne vous<br>coûte rien.",
    pose(billet(ZERO, 2.6), 540, 560, -4),
  ),
  "eventail-3": eventail(
    "Des billets Wallet<br>toujours à jour.",
    file
      .map(([k, i]) =>
        pose(
          billet(EV[k], 2.2, { ombre: i === 0 }),
          540,
          530 + i * 106,
          0,
          i + 1,
        ),
      )
      .join(""),
  ),
  "eventail-4": eventail(
    "La revente,<br>sans fraude.",
    pose(billet(ANCIEN, 1.56), 312, 530, -5, 1) +
      pose(billet(NOUVEAU, 1.56), 768, 530, 5, 2) +
      pastille("ko", "Désactivé", 330, 1268) +
      pastille("ok", "Billet valide", 752, 1268),
  ),
  "eventail-5": eventail(
    "Un coup d’œil<br>suffit à l’entrée.",
    pose(
      billet(EV.gala, 1.86, { viseur: true, apres: valide }),
      540,
      520,
      0,
      1,
    ),
  ),
  "eventail-6": eventail(
    "Vos couleurs,<br>sur chaque billet.",
    `<div class="bandes">${["violet", "bleu", "vert", "orange"].map((t, i) => `<div style="--k:${i}">${billet(EV.bal, 2.72, { t, ombre: i === 0 })}</div>`).join("")}</div>`,
  ),
  "eventail-banniere": banniere(
    ouvert
      .map(([k, i]) =>
        pose(
          billet(EV[k], 0.7),
          1296 + i * 100,
          47 + i * i * 6,
          i * 8,
          9 - Math.abs(i),
        ),
      )
      .join(""),
  ),
};
