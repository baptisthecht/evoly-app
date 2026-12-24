// Piste 3, le gros plan : un morceau réel du produit qui remplit la vue, une phrase dessous. Gardée pour LinkedIn.
const recu = `<div class="recu"><p><span>Abonnement</span><b>0 €</b></p><p><span>Commission sur vos ventes</span><b>0 €</b></p><p class="total"><span>Ce que vous payez</span><b>0 €</b></p></div>`;
const desactive = `<span class="posee au-milieu">${etat("ko", "Désactivé")}</span>`;
// un montant d'exemple le dit : hors du site, il passerait pour celui d'un vrai client
const ventes = copie(".n4-card").replace(
  /<span class="state state-ok">.*?<\/span>/,
  '<span class="state ex">Exemple</span>',
);
const teintes = [
  "violet",
  "vert",
  "rose",
  "jaune",
  "bleu",
  "orange",
  "bordeaux",
  "noir",
];

window.SCENES = {
  "gros-plan-1": grosPlan(
    "Votre billetterie,<br>en 2 minutes.",
    pose(relief(formulaire(), 2.18, 8, 14, -5), 540, 64),
  ),
  "gros-plan-2": grosPlan(
    "Evoly ne vous<br>coûte rien.",
    pose(relief(recu, 2.3, 8, 12, -5), 540, 96),
  ),
  "gros-plan-3": grosPlan(
    "Un coup d’œil<br>suffit à l’entrée.",
    pose(relief(scan("21:07", "312", true), 4, 6, -16, 5), 600, -1080),
    "#0d0d10",
  ),
  "gros-plan-4": grosPlan(
    "Votre couleur,<br>partout.",
    `<div class="pastilles">${teintes.map((t) => `<i class="${t === "bleu" ? "on" : ""}" style="background:${TH[t][0]}"></i>`).join("")}<i style="background:#e0e0e6"></i></div>`,
  ),
  "gros-plan-5": grosPlan(
    "La revente,<br>sans fraude.",
    pose(
      billet(ANCIEN, 6.3, { ombre: false, apres: desactive }),
      540,
      -1762,
      -7,
    ),
  ),
  "gros-plan-6": grosPlan(
    "Vos ventes,<br>en direct.",
    pose(relief(ventes, 3.6, 8, -16, 4), 556, 96),
  ),
  "gros-plan-banniere": banniere(
    pose(relief(formulaire(false), 1.12, 6, -14, 3), 1200, 26),
  ),
};
