// L'astuce de la semaine : ce que la licence d'une salle ne couvre pas. Chaque phrase s'appuie sur unisono.be (legendes.md).
const SOURCE = "Source : unisono.be, lu le 25 décembre 2026";
const TITRE = "La salle a déjà<br>payé la musique ?<br>Pas tout.";

window.SCENES = {
  "musique-1": conseil(
    TITRE,
    fiche(
      part("Rémunération équitable", "La salle, selon sa licence"),
      part("Droits d’auteur", "Vous", "", "vous"),
    ),
    { classe: "une" },
  ),
  "musique-2": conseil(
    "La licence de la salle<br>ne couvre pas<br>les droits d’auteur.",
    fiche(
      part(
        "Rémunération équitable",
        "La salle, selon sa licence",
        "Pour les artistes et les producteurs.",
      ),
      part(
        "Droits d’auteur",
        "Vous, toujours",
        "Pour les auteurs, les compositeurs et les éditeurs.",
        "vous",
      ),
    ),
    {
      note: `Pour une salle avec une licence « salle polyvalente ».<br>${SOURCE}`,
    },
  ),
  "musique-3": conseil(
    "Et si l’on danse ?",
    `<p>Avec un DJ ou de la musique enregistrée, la licence de la salle doit être « avec danse ».</p>` +
      `<p class="qui">Qui règle la rémunération équitable d’une soirée dansante ?</p>` +
      rangees([
        ["Licence sans boissons", "Ni boissons, ni danse", aVous("Vous")],
        ["Licence avec boissons", "Pas de piste de danse", aVous("Vous")],
        ["Licence avec danse", "Tous les événements", aSalle("La salle")],
      ]),
    { fond: "blanc", note: SOURCE },
  ),
  "musique-4": conseil(
    "La licence de la salle<br>se vérifie en ligne.",
    `<p>Sur unisono.be, MyUnisono<br>répond à deux questions.</p>` +
      cases([
        ["La salle a une licence ?", ["+Oui", "Non"]],
        ["De quel type ?", ["Sans boissons", "Avec boissons", "+Avec danse"]],
      ]),
    { note: `Réponses d’exemple.<br>${SOURCE}` },
  ),
  "musique-5": conseil(
    "Réglez votre<br>licence au moins<br>5 jours avant.",
    `<p>Vous profitez alors<br>du tarif le plus avantageux.</p>` +
      jours(
        ["J-5 ou avant", "4", "3", "2", "1", "J", "J+15"],
        ["J-5 ou avant"],
      ) +
      `<p>Puis, dans les 15 jours après l’événement, envoyez à Unisono la liste des morceaux diffusés.</p>`,
    {
      fond: "rose",
      note: `Chaque cas est différent : vérifiez le vôtre.<br>${SOURCE}`,
    },
  ),
  "musique-6": clinDOeil(
    "La musique est réglée.<br>Pour les billets,<br>il y a Evoly.",
    [
      ["club", -1],
      ["bal", 0],
      ["parc", 1],
    ]
      .map(([k, i]) =>
        pose(
          billet(EV[k], 2.3),
          540 + i * 268,
          690 + i * i * 30,
          i * 8,
          9 - Math.abs(i),
        ),
      )
      .join(""),
  ),
  // deux autres allures pour la première image
  "autre-disque": conseil(
    TITRE,
    `<svg class="disque" viewBox="0 0 1080 1350"><defs><path id="tour" d="M242 1030a298 298 0 0 1 596 0"/></defs><g fill="none" stroke="#3a3a42" stroke-width="2"><circle cx="540" cy="1030" r="452" fill="#121216" stroke="none"/><circle cx="540" cy="1030" r="428"/><circle cx="540" cy="1030" r="410"/><circle cx="540" cy="1030" r="392"/><circle cx="540" cy="1030" r="256"/><circle cx="540" cy="1030" r="238"/></g><circle cx="540" cy="1030" r="206" fill="#ff3d8b"/><text fill="#fff" font-family="Stack Sans Headline" font-size="58" text-anchor="middle"><textPath href="#tour" startOffset="50%">Droits d’auteur : à votre charge</textPath></text></svg><div class="pochette"><p>Licence de la salle</p><p class="quoi">Rémunération équitable</p></div>`,
    { classe: "une" },
  ),
  "autre-reponse": conseil(
    "La salle a déjà payé<br>la musique ?",
    `<p class="geant">Pas tout.</p><p class="suite">Les droits d’auteur sont toujours à votre charge.</p>`,
    { fond: "rose", classe: "reponse" },
  ),
};
