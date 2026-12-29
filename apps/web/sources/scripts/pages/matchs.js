/* Guide « Organiser un tournoi » : la durée des matchs, selon le temps que prend chacun. Chaque case porte son nombre de
   créneaux (data-cr) ; le choix d'un rythme les convertit en heures. Au-delà de dix heures de jeu, la durée passe en
   gris : elle ne tient pas dans une journée. La case de l'exemple (is-ex) n'est en gras qu'au rythme dont parle le texte,
   trente minutes ; sans script, le tableau garde ce rythme. */
SX.def("pg-matchs", (v) => {
  const rythmes = [...v.querySelectorAll('input[name="rythme"]')];
  const cases = [...v.querySelectorAll("[data-cr]")];
  const exemple = v.querySelector(".is-ex");
  const dire = (min) => {
    const h = Math.floor(min / 60);
    const m = min % 60;
    if (!h) return m + "\u00a0min";
    return h + "\u00a0h" + (m ? "\u00a0" + String(m).padStart(2, "0") : "");
  };
  const poser = () => {
    const rythme = Number(rythmes.find((r) => r.checked).value);
    for (const c of cases) {
      const min = rythme * Number(c.dataset.cr);
      c.textContent = dire(min);
      c.classList.toggle("is-long", min > 600);
    }
    if (exemple) exemple.classList.toggle("is-ex", rythme === 30);
  };
  for (const r of rythmes) r.addEventListener("change", poser);
  poser();
});
