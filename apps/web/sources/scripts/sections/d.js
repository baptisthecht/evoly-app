/* D1, D2 : le « + » d'une tuile ou d'une carte (ou un clic n'importe où sur elle) ouvre sa fenêtre de détail ;
   Échap, « Fermer » ou un clic à côté la referment, et le focus revient au « + ». */
(() => {
  const fenetres = (v) => {
    v.addEventListener("click", (e) => {
      const b = e.target.closest("[data-dlg]");
      if (!b || !v.contains(b)) return;
      const dlg = document.getElementById(b.dataset.dlg);
      if (!dlg || dlg.open) return;
      dlg.ouvreur = b;
      dlg.showModal();
    });
    v.querySelectorAll("dialog.d-dlg").forEach((dlg) => {
      dlg.addEventListener("click", (e) => {
        if (e.target.closest("[data-close]")) return dlg.close();
        if (e.target !== dlg) return;
        const r = dlg.getBoundingClientRect();
        const dedans = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        if (!dedans) dlg.close();
      });
      dlg.addEventListener("close", () => dlg.ouvreur?.focus({ preventScroll: true }));
    });
  };
  SX.def("D1", fenetres);
  SX.def("D2", fenetres);

  /* D4, D5 : toutes les 2,6 s, une tuile rejoue sa petite animation (la suivante dans l'ordre) ; le survol en rejoue
     une tout de suite et suspend la suite. Seulement à l'écran ; le bouton arrête tout ; rien avec le mouvement
     réduit. */
  const vivant = (v, SX) => {
    fenetres(v);
    const grid = v.querySelector(".d4-grid");
    const tuiles = Array.from(v.querySelectorAll("[data-d4-t]"));
    const btn = v.querySelector(".d4-pause");
    if (!grid || !tuiles.length || SX.reduce()) return;
    let i = -1;
    let vu = false;
    let arret = false;
    let survol = false;
    const fins = new Map();
    const rejouer = (el) => {
      el.classList.add("is-z");
      void el.offsetWidth; // les états de départ sont posés avant la transition
      el.classList.remove("is-z");
      el.classList.add("is-play");
      clearTimeout(fins.get(el));
      fins.set(el, setTimeout(() => el.classList.remove("is-play"), 2300));
    };
    const suivant = () => {
      if (arret || survol || !vu || v.hidden) return;
      i = (i + 1) % tuiles.length;
      rejouer(tuiles[i]);
    };
    new IntersectionObserver(([e]) => (vu = e.isIntersecting), { threshold: 0.2 }).observe(grid);
    // La première tuile part après l'entrée du bento
    setTimeout(() => setInterval(suivant, 2600), 2400);
    tuiles.forEach((el) => {
      el.addEventListener("pointerenter", (e) => {
        if (e.pointerType !== "mouse" || arret) return;
        survol = true;
        rejouer(el);
      });
      el.addEventListener("pointerleave", () => (survol = false));
    });
    btn?.addEventListener("click", () => {
      arret = !arret;
      btn.setAttribute("aria-pressed", String(arret));
      btn.setAttribute("aria-label", arret ? "Relancer les animations des fonctions" : "Arrêter les animations des fonctions");
    });
  };
  SX.def("D4", vivant);
  SX.def("D5", vivant);
})();
