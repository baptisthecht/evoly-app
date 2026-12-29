/* Guides « Organiser un concert » et « Organiser un tournoi » : les dates des démarches se comptent depuis la date de
   l'événement, choisie dans la barre de création ou par le bouton de la partie (le même calendrier, barre.js). Chaque
   tuile porte sa règle (data-rb) : m-2 (deux mois avant), j-30 (trente jours avant), j0 (le jour même), j15 (quinze
   jours après), f3 (le dernier jour du troisième mois qui suit), t10 (le 10 du mois qui suit le trimestre). Sans date
   choisie, ou sans script, la page garde les dates de son exemple. */
SX.def("pg-calendrier", (v) => {
  const bouton = v.querySelector("[data-rb-jour]");
  const dit = v.querySelector("[data-rb-dit]");
  const champ = document.querySelector('form[data-gbar] input[name="date"]');
  if (!bouton || !dit) return;
  const phrase = dit.textContent;
  const lignes = [...v.querySelectorAll("[data-rb]")].map((t) => {
    const quand = t.parentElement.querySelector(".or-q");
    return { t, quand, texte: quand.textContent };
  });
  const lire = (s) => {
    const [a, m, j] = s.split("-").map(Number);
    return new Date(a, m - 1, j, 12);
  };
  const iso = (x) => [x.getFullYear(), x.getMonth() + 1, x.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
  const calcul = (x, regle) => {
    const n = Number(regle.slice(1));
    const a = x.getFullYear();
    const m = x.getMonth();
    const j = x.getDate();
    if (regle[0] === "j") return new Date(a, m, j + n, 12);
    if (regle[0] === "f") return new Date(a, m + n + 1, 0, 12);
    if (regle[0] === "t") return new Date(a, 3 * Math.floor(m / 3) + 3, n, 12);
    return new Date(a, m + n, Math.min(j, new Date(a, m + n + 1, 0).getDate()), 12);
  };
  const poser = (date) => {
    const x = lire(date || bouton.dataset.rbJour);
    const auj = new Date();
    auj.setHours(0, 0, 0, 0);
    let passes = 0;
    for (const { t, quand, texte } of lignes) {
      const y = calcul(x, t.dataset.rb);
      const passe = Boolean(date) && y < auj;
      t.dateTime = iso(y);
      t.querySelector("b").textContent = y.getDate();
      t.querySelector("span").textContent = y.toLocaleDateString("fr-BE", { month: "short" });
      t.querySelector("small").textContent = y.getFullYear() === x.getFullYear() ? "" : y.getFullYear();
      t.classList.toggle("is-passe", passe);
      quand.textContent = passe ? texte + "\u00a0: déjà passé" : texte;
      if (passe) passes++;
    }
    const jour = x.toLocaleDateString("fr-BE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    bouton.textContent = jour.charAt(0).toUpperCase() + jour.slice(1).replace(" 1 ", " 1er ").replace(/(\d(?:er)?) /g, "$1\u00a0");
    dit.classList.toggle("is-alerte", passes > 0);
    dit.textContent = !date
      ? phrase
      : !passes
        ? "Le calendrier part de votre date."
        : passes === 1
          ? "Un délai est déjà passé. Si cette démarche vous concerne, commencez par elle."
          : passes + "\u00a0délais sont déjà passés. Si ces démarches vous concernent, commencez par elles.";
  };
  document.addEventListener("gbar:change", (e) => poser(e.detail.date));
  if (champ && champ.value) poser(champ.value);
});
