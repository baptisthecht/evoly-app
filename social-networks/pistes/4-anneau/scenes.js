// Piste 4, l'anneau : le symbole en géant, les billets passent dans sa fente comme à l'entrée. Gardée pour LinkedIn.
const zero = { ...ZERO, cl: "zero plein-qr", k: "" };
const q = (cles) =>
  cles.map((k, i) => ({
    ...EV[k],
    q: ["accueil", "tarifs/", "start/", "aide/"][i % 4],
  }));

window.SCENES = {
  "anneau-1": anneau(
    "Votre billetterie,<br>en 2 minutes.",
    dansLaFente(q(["electro", "club", "bal", "gala"]), -440),
  ),
  "anneau-2": anneau(
    "Evoly ne vous<br>coûte rien.",
    dansLaFente([zero, zero, zero, zero], -440),
    true,
  ),
  "anneau-3": anneau(
    "Des billets<br>à vos couleurs.",
    dansLaFente(
      ["vert", "violet", "orange", "bleu"].map((t) => ({ ...EV.bal, t })),
      -440,
    ),
  ),
  "anneau-4": anneau(
    "La revente,<br>sans fraude.",
    dansLaFente(
      [q(["club"])[0], ANCIEN, NOUVEAU, { ...EV.parc, q: "aide/" }],
      -342,
    ) +
      pastille("ko", "Désactivé", 300, 1166, 1.9) +
      pastille("ok", "Billet valide", 598, 786, 1.9),
    true,
  ),
  "anneau-5": anneau(
    "Un coup d’œil<br>suffit à l’entrée.",
    dansLaFente(
      [
        ...q(["jazz", "gala"]),
        { ...EV.bal, viseur: true },
        { ...EV.club, q: "aide/" },
      ],
      -440,
    ) + pastille("ok", "Billet valide", 536, 868, 1.9),
  ),
  "anneau-6": anneau(
    "Bancontact, carte<br>ou Apple Pay.",
    paiementsDansLaFente([
      "bancontact",
      "applepay",
      "mastercard",
      "paypal",
      "googlepay",
    ]),
    true,
  ),
  "anneau-banniere": banniere(anneauDeBanniere([EV.electro, EV.bal, EV.gala])),
};
