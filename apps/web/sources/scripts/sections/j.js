/* J1 : la conversation se déroule une fois à l'entrée (question, trois points, réponse), puis à chaque exemple
   choisi. Avec « réduire les animations », la réponse est là tout de suite et rien ne bouge. */
SX.def("J1", (v) => {
  const panneau = v.querySelector(".j1-panel");
  const qas = [...v.querySelectorAll(".j1-qa")];
  const puces = [...v.querySelectorAll("[data-q]")];
  if (!panneau || !qas.length) return;
  let minuteurs = [];
  const arreter = () => {
    minuteurs.forEach(clearTimeout);
    minuteurs = [];
  };
  /* Une tâche : le bouton confirme, le résultat prend sa place et reçoit le focus (démonstration) */
  v.querySelectorAll("[data-j1-ok]").forEach((b) =>
    b.addEventListener("click", () => {
      const carte = b.closest(".j1-act");
      carte.toggleAttribute("data-fait", true);
      carte.querySelector(".j1-done")?.focus({ preventScroll: true });
    }),
  );
  const jouer = (qa) => {
    arreter();
    qa.querySelector(".j1-act")?.removeAttribute("data-fait");
    if (SX.reduce()) return qa.removeAttribute("data-etat");
    qa.dataset.etat = "0";
    void qa.offsetWidth; // l'état de départ est posé avant la transition
    qa.dataset.etat = "q";
    minuteurs.push(setTimeout(() => (qa.dataset.etat = "t"), 600));
    minuteurs.push(setTimeout(() => (qa.dataset.etat = "a"), 1700));
  };
  let io = null;
  const montrer = (k) => {
    if (io) io.disconnect();
    qas.forEach((qa, i) => {
      qa.toggleAttribute("data-on", i === k);
      if (i !== k) qa.removeAttribute("data-etat");
    });
    puces.forEach((p, i) => p.setAttribute("aria-pressed", String(i === k)));
    jouer(qas[k]);
  };
  puces.forEach((p, i) =>
    p.addEventListener("click", () => {
      if (p.getAttribute("aria-pressed") !== "true") montrer(i);
    }),
  );
  if (SX.reduce()) return;
  qas[0].dataset.etat = "0";
  io = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      jouer(qas[0]);
    },
    { threshold: 0.45 },
  );
  io.observe(panneau);
});
