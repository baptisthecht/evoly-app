/* Les démonstrations « Faites l’essai » (pages de fonction, part F) : chaque bouton montre un état déjà dessiné dans la
   scène ; la scène est décorative, l'état choisi est dit aux lecteurs d'écran (zone vidée puis remplie, pour qu'une
   même phrase soit relue). Sans script, le premier état reste affiché. */
SX.def("pg-essai", (v) => {
  const btns = Array.from(v.querySelectorAll("[data-f1-etat]"));
  const vues = Array.from(v.querySelectorAll("[data-f1-vue]"));
  const statut = v.querySelector("[data-f1-statut]");
  let minuterie = 0;
  const montrer = (b) => {
    const e = b.dataset.f1Etat;
    btns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    vues.forEach((x) => x.classList.toggle("is-on", x.dataset.f1Vue.split(" ").includes(e)));
    clearTimeout(minuterie);
    statut.textContent = "";
    minuterie = setTimeout(() => (statut.textContent = b.dataset.f1Dit), 100);
  };
  btns.forEach((b) => b.addEventListener("click", () => montrer(b)));
});
