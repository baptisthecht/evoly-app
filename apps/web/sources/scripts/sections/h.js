/* H1 : l'éventail suit le défilement, dans les deux sens. --p passe de 0 à 1 entre le moment où le haut de la scène
   touche le bas de l'écran et celui où il arrive aux 40 % de sa hauteur ; on remonte, il se referme. La transition
   courte des billets lisse les crans de la molette. Rien avec le mouvement réduit : l'éventail reste ouvert. */
SX.def("H1", (v, SX) => {
  const sc = v.querySelector(".h1-sc");
  if (!sc || SX.reduce()) return;
  let raf = 0;
  const maj = () => {
    raf = 0;
    if (v.hidden) return;
    const r = sc.getBoundingClientRect();
    const h = innerHeight;
    const p = Math.min(1, Math.max(0, (h - r.top) / (h * 0.6)));
    sc.style.setProperty("--p", p.toFixed(3));
  };
  const demander = () => {
    if (!raf) raf = requestAnimationFrame(maj);
  };
  addEventListener("scroll", demander, { passive: true });
  addEventListener("resize", demander);
  new MutationObserver(demander).observe(v, { attributes: true, attributeFilter: ["hidden"] });
  maj();
});

/* H2 : à l'écran, l'heure passe de 20:00 à 21:00 dans la fiche de l'événement ; la fiche s'enregistre, puis la date du
   billet change. Une seule fois. Avec le mouvement réduit, tout est déjà à jour. */
SX.def("H2", (v, SX) => {
  const sc = v.querySelector(".h2-sc");
  const el = v.querySelector("[data-h2-type]");
  const inp = v.querySelector("[data-h2-inp]");
  const caret = v.querySelector("[data-h2-caret]");
  const saved = v.querySelector("[data-h2-saved]");
  if (!sc || !el || !inp) return;
  if (SX.reduce()) {
    sc.classList.add("is-maj");
    saved?.classList.add("on");
    return;
  }
  const avant = "20:00";
  const apres = el.dataset.h2Type;
  el.textContent = avant;
  const jouer = () => {
    inp.classList.add("is-focus");
    caret?.classList.add("on");
    let txt = avant;
    /* on efface jusqu'au « 2 », puis on tape la suite de la nouvelle heure */
    const effacer = () => {
      txt = txt.slice(0, -1);
      el.textContent = txt;
      if (txt.length > 1) setTimeout(effacer, 70);
      else setTimeout(taper, 260);
    };
    const taper = () => {
      txt = apres.slice(0, txt.length + 1);
      el.textContent = txt;
      if (txt.length < apres.length) setTimeout(taper, 90 + Math.random() * 60);
      else
        setTimeout(() => {
          inp.classList.remove("is-focus");
          caret?.classList.remove("on");
          saved?.classList.add("on");
          setTimeout(() => sc.classList.add("is-maj"), 900);
        }, 450);
    };
    effacer();
  };
  const io = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      setTimeout(jouer, 800);
    },
    { rootMargin: "0px 0px -20% 0px" },
  );
  io.observe(sc);
});
