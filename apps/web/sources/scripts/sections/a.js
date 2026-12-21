/* A4 : une vente arrive toutes les 6 s en haut de la liste, la plus ancienne s'en va. Rien ne bouge hors de l'écran,
   en pause (bouton de la carte) ou avec le mouvement réduit. L'heure de la nouvelle vente suit celle du haut de la liste
   (une ou deux minutes plus tard) : l'heure ne recule jamais, même quand les lignes reviennent de la réserve. */
SX.def("A4", (v, SX) => {
  const card = v.querySelector(".a4-card");
  const list = v.querySelector("[data-a4-list]");
  const pool = v.querySelector("[data-a4-pool]");
  if (!card || !list || !pool || SX.reduce()) return;
  const reserve = Array.from(pool.content.children);
  let pas = 0;
  const apres = (t) => {
    const [h, m] = t.split(":").map(Number);
    const n = h * 60 + m + 1 + (pas++ % 2);
    return `${String(Math.floor(n / 60) % 24).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
  };
  let vu = false;
  new IntersectionObserver(([e]) => (vu = e.isIntersecting)).observe(card);
  const tour = () => {
    if (!vu || card.hasAttribute("data-mq-paused") || document.hidden || !reserve.length) return;
    const neuve = reserve.shift();
    const haut = list.firstElementChild?.querySelector("time");
    const heure = neuve.querySelector("time");
    if (haut && heure) heure.textContent = apres(haut.textContent);
    neuve.classList.add("is-new");
    list.prepend(neuve);
    /* deux images plus tard, la ligne s'ouvre ; la dernière se referme puis retourne dans la réserve */
    requestAnimationFrame(() => requestAnimationFrame(() => neuve.classList.remove("is-new")));
    const vieille = list.lastElementChild;
    vieille.classList.add("is-out");
    setTimeout(() => {
      vieille.remove();
      vieille.classList.remove("is-out");
      reserve.push(vieille);
    }, 750);
  };
  setInterval(tour, 6000);
});

/* A7 : l'orbite tourne avec le défilement, dans les deux sens (de -45° à +45° pendant la traversée de l'écran).
   Rien avec le mouvement réduit : les pastilles restent à leur place. */
SX.def("A7", (v, SX) => {
  const orb = v.querySelector(".a7-orb");
  if (!orb || SX.reduce()) return;
  let raf = 0;
  const maj = () => {
    raf = 0;
    if (v.hidden) return;
    const r = orb.getBoundingClientRect();
    const h = innerHeight;
    const p = Math.min(1, Math.max(0, (h - r.top) / (h + r.height)));
    orb.style.setProperty("--a7-rot", ((p - 0.5) * 90).toFixed(2) + "deg");
  };
  const demander = () => {
    if (!raf) raf = requestAnimationFrame(maj);
  };
  addEventListener("scroll", demander, { passive: true });
  addEventListener("resize", demander);
  new MutationObserver(demander).observe(v, { attributes: true, attributeFilter: ["hidden"] });
  maj();
});
