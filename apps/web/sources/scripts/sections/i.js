/* I1 : sur grand écran, la fenêtre reste collée pendant qu'on défile et glisse de la droite au centre. Le défilement
   n'est jamais détourné : on lit seulement la position de la scène. Immobile avec « réduire les animations ». */
SX.def("I1", (v) => {
  const scene = v.querySelector("[data-i1]");
  const fen = v.querySelector(".i1-move");
  if (!scene || !fen) return;
  const mq = matchMedia("(width >= 62.5em) and (prefers-reduced-motion: no-preference)");
  const lisse = (t) => t * t * (3 - 2 * t);
  let raf = 0;
  let vue = false;
  const maj = () => {
    raf = 0;
    const r = scene.getBoundingClientRect();
    const vh = innerHeight;
    const fh = fen.offsetHeight;
    const course = r.height - fh;
    const debut = vh; // la scène entre par le bas de l'écran
    const fin = (vh - fh) / 2 - course * 0.7; // centrée aux sept dixièmes de la course collée
    const p = Math.min(1, Math.max(0, (debut - r.top) / (debut - fin)));
    scene.style.setProperty("--x", (1 - lisse(p)).toFixed(4));
  };
  const demander = () => {
    if (vue && !raf) raf = requestAnimationFrame(maj);
  };
  new IntersectionObserver(([e]) => {
    vue = e.isIntersecting;
    demander();
  }).observe(scene);
  const appliquer = () => {
    const actif = mq.matches;
    scene.toggleAttribute("data-live", actif);
    if (actif) {
      addEventListener("scroll", demander, { passive: true });
      addEventListener("resize", demander);
      demander();
    } else {
      removeEventListener("scroll", demander);
      removeEventListener("resize", demander);
      scene.style.removeProperty("--x");
    }
  };
  mq.addEventListener("change", appliquer);
  appliquer();
});

/* I2 : au survol de la courbe (souris ou doigt), un trait suit le jour le plus proche et donne son total. Au clavier,
   la courbe est un curseur (rôle slider) : ← et → d'un jour, Page précédente et suivante d'une semaine, Origine et Fin ;
   le lecteur d'écran lit le jour et le total. */
SX.def("I2", (v) => {
  const plot = v.querySelector("[data-i2]");
  if (!plot) return;
  const pts = JSON.parse(plot.dataset.pts);
  const sc = plot.querySelector(".i2-scrub");
  const b = sc.querySelector("b");
  const s = sc.querySelector("span");
  const NB = "\u00a0";
  const billets = (n) => n + NB + (n > 1 ? "billets" : "billet");
  const dernier = pts.length - 1;
  let k = dernier;
  plot.tabIndex = 0;
  plot.setAttribute("role", "slider");
  plot.setAttribute("aria-label", "Billets vendus, jour par jour");
  plot.setAttribute("aria-valuemin", "1");
  plot.setAttribute("aria-valuemax", String(pts.length));
  const placer = (i) => {
    k = i;
    const [px, py, jour, total] = pts[i];
    sc.style.setProperty("--sx", px);
    sc.style.setProperty("--sy", py);
    sc.style.setProperty("--tx", px < 12 ? "calc(-0.5 * var(--rem))" : px > 88 ? "calc(-100% + 0.5 * var(--rem))" : "-50%");
    b.textContent = jour;
    s.textContent = billets(total);
    plot.setAttribute("aria-valuenow", String(i + 1));
    plot.setAttribute("aria-valuetext", `${jour}${NB}: ${billets(total)} vendus depuis la mise en vente`);
    plot.classList.add("is-scrub");
  };
  placer(k);
  plot.classList.remove("is-scrub");
  // La lecture reste affichée tant que la courbe a le focus du clavier
  const cacher = () => {
    if (!plot.matches(":focus-visible")) plot.classList.remove("is-scrub");
  };
  const montrer = (e) => {
    const r = plot.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100;
    if (x < -2 || x > 102) return cacher();
    let j = 0;
    for (let i = 1; i < pts.length; i++) if (Math.abs(pts[i][0] - x) < Math.abs(pts[j][0] - x)) j = i;
    placer(j);
  };
  plot.addEventListener("pointermove", montrer);
  plot.addEventListener("pointerdown", montrer);
  plot.addEventListener("pointerleave", cacher);
  plot.addEventListener("focus", () => {
    if (plot.matches(":focus-visible")) placer(k);
  });
  plot.addEventListener("blur", () => plot.classList.remove("is-scrub"));
  plot.addEventListener("keydown", (e) => {
    const pas = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 7, PageDown: -7 }[e.key];
    let i;
    if (pas) i = Math.min(dernier, Math.max(0, k + pas));
    else if (e.key === "Home") i = 0;
    else if (e.key === "End") i = dernier;
    else return;
    e.preventDefault();
    placer(i);
  });
});
