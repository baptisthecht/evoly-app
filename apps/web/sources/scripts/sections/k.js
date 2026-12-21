/* K2 : le simulateur de prix (grille du 13 décembre : 0,49 € plus 3 %, 1,49 € au plus ; rien sur un billet gratuit) */
SX.def("K2", (v) => {
  const frais = (c) => (c > 0 ? Math.min(149, Math.floor((4900 + 3 * c + 50) / 100)) : 0);
  const eur = (c) => `${Math.floor(c / 100)},${String(c % 100).padStart(2, "0")} €`;
  const champs = {};
  for (const k of ["net", "tot", "prix", "frais"]) champs[k] = v.querySelector(`[data-k2-${k}]`);
  const puces = Array.from(v.querySelectorAll("[data-k2]"));
  for (const b of puces)
    b.addEventListener("click", () => {
      const c = Number(b.dataset.k2);
      for (const x of puces) x.setAttribute("aria-pressed", String(x === b));
      champs.net.textContent = eur(c);
      champs.tot.textContent = eur(c + frais(c));
      champs.prix.textContent = eur(c);
      champs.frais.textContent = eur(frais(c));
    });
});

/* K1 : la phrase de la page validée se remplit au défilement (même calcul que son script, retiré avec les anciennes
   sections) ; entière d'emblée si le mouvement est réduit */
SX.def("K1", (v) => {
  const fill = v.querySelector("[data-fill]");
  if (!fill || fill.dataset.pret) return;
  fill.dataset.pret = "1";
  const mots = fill.textContent.trim().split(/\s+/);
  fill.textContent = "";
  const spans = mots.map((w, k) => {
    const s = document.createElement("span");
    s.className = "w";
    s.textContent = w;
    fill.appendChild(s);
    if (k < mots.length - 1) fill.appendChild(document.createTextNode(" "));
    return s;
  });
  if (SX.reduce()) return spans.forEach((s) => s.classList.add("on"));
  let raf = 0;
  const maj = () => {
    raf = 0;
    const vh = innerHeight;
    const r = fill.getBoundingClientRect();
    if (r.bottom < -vh || r.top > vh * 2) return;
    const p = Math.min(1, Math.max(0, (vh * 0.9 - r.top) / (vh * 0.35 + r.height / 2)));
    const n = Math.round(p * spans.length);
    spans.forEach((s, k) => s.classList.toggle("on", k < n));
  };
  addEventListener("scroll", () => raf || (raf = requestAnimationFrame(maj)), { passive: true });
  addEventListener("resize", maj);
  maj();
});
