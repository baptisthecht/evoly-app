/* Sections de la page d’accueil (page complète du 19 décembre 2026, après trois tours) : apparitions, bandes qui
   défilent, nombres qui comptent ; une variante par sujet, sans réglages de comparaison.
   Chaque sujet ajoute son script après celui-ci (SX.def) ; SX.start() lance le tout à la fin. */
(() => {
  "use strict";
  const d = document;
  const root = d.documentElement;
  const $ = (s, c = d) => c.querySelector(s);
  const $$ = (s, c = d) => Array.from(c.querySelectorAll(s));
  const conf = JSON.parse($("#sx-conf").textContent);
  const mqReduce = matchMedia("(prefers-reduced-motion: reduce)");
  const SX = (window.SX = {
    $,
    $$,
    conf,
    inits: {},
    faits: new Set(),
    reduce: () => mqReduce.matches,
    def: (id, f) => (SX.inits[id] = f),
  });
  /* Les écrans dessinés gardent leurs proportions avec une police agrandie (comme la scène du haut de page) */
  const rf = () => root.style.setProperty("--rf", (parseFloat(getComputedStyle(root).fontSize) / 16).toFixed(3));
  rf();

  /* ---------- Apparitions : une fois, à l'entrée dans l'écran ---------- */
  const une = new IntersectionObserver(
    (es) => {
      for (const e of es)
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          une.unobserve(e.target);
        }
    },
    { rootMargin: "0px 0px -12% 0px" },
  );
  SX.observer = (el) => une.observe(el);

  /* ---------- La phrase de Saro : mot par mot, pastille par pastille ; elle se rejoue à chaque passage ---------- */
  const bascule = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("is-in", e.isIntersecting)), {
    rootMargin: "0px 0px -12% 0px",
  });
  // À l'écran ou non : hors de l'écran, la phrase est transparente (sections.css), ses mots pâles ne s'y lisent pas
  const vu = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("is-vu", e.isIntersecting)));
  const saro = (el) => {
    let k = 0;
    const visiter = (parent) => {
      for (const n of Array.from(parent.childNodes)) {
        if (n.nodeType === 3) {
          const frag = d.createDocumentFragment();
          for (const morceau of n.textContent.split(/(\s+)/)) {
            if (!morceau) continue;
            if (/^\s+$/.test(morceau)) {
              frag.append(morceau);
              continue;
            }
            const w = d.createElement("span");
            w.className = "sx-sw";
            w.textContent = morceau;
            w.style.setProperty("--sd", (k * 0.04).toFixed(2) + "s");
            k++;
            frag.append(w);
          }
          n.replaceWith(frag);
        } else if (n.nodeType === 1) {
          if (n.matches(".pi, .sx-ico")) {
            n.style.setProperty("--sd", (k * 0.04 + 0.15).toFixed(2) + "s");
            k++;
          } else if (!n.matches(".sr-only")) visiter(n);
        }
      }
    };
    visiter(el);
    el.classList.add("is-split");
    bascule.observe(el);
    vu.observe(el);
  };

  /* ---------- Les bandes qui défilent ----------
     La liste est copiée jusqu'à couvrir deux largeurs d'écran ; la distance d'une boucle et sa durée suivent la
     vitesse voulue (px/s). Hors de l'écran, la bande s'arrête. */
  const vue = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("is-off", !e.isIntersecting)));
  const bande = (el) => {
    const track = $(".sx-mq-track", el);
    const liste = $(".sx-mq-list", el);
    if (!track || !liste) return;
    const mesurer = () => {
      $$(".sx-mq-list[data-copie]", track).forEach((c) => c.remove());
      const w = liste.getBoundingClientRect().width;
      if (!w) return;
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      const n = Math.max(1, Math.ceil((innerWidth * 2) / (w + gap)));
      for (let i = 0; i < n; i++) {
        const c = liste.cloneNode(true);
        c.dataset.copie = "";
        c.setAttribute("aria-hidden", "true");
        c.inert = true;
        track.append(c);
      }
      el.style.setProperty("--mq-dist", w + "px");
      el.style.setProperty("--mq-dur", ((w + gap) / (Number(el.dataset.mq) || 18)).toFixed(2) + "s");
      el.classList.add("is-ready");
    };
    mesurer();
    let rt = 0;
    addEventListener("resize", () => {
      clearTimeout(rt);
      rt = setTimeout(mesurer, 150);
    });
    d.fonts?.ready.then(mesurer);
    vue.observe(el);
  };
  /* Le bouton pause/lecture d'un groupe de bandes */
  d.addEventListener("click", (e) => {
    const b = e.target.closest(".sx-pause");
    if (!b) return;
    const g = b.closest("[data-mq-group]") || b.parentElement;
    const pause = !g.hasAttribute("data-mq-paused");
    g.toggleAttribute("data-mq-paused", pause);
    /* Le nom dit ce qui s'arrête : le défilement des bandes par défaut, les étapes de B2 (data-pause, data-reprise) */
    b.setAttribute("aria-label", pause ? b.dataset.reprise || "Reprendre le défilement" : b.dataset.pause || "Mettre en pause le défilement");
  });

  /* ---------- Les nombres qui comptent jusqu'à leur valeur ---------- */
  SX.compter = (el, fin, dur = 1400, fmt = (n) => String(Math.round(n))) => {
    if (SX.reduce()) {
      el.textContent = fmt(fin);
      return;
    }
    const t0 = performance.now();
    const pas = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      el.textContent = fmt(fin * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  };

  /* ---------- Une variante par sujet : chacune est lancée au chargement ---------- */
  const init = (v) => {
    $$(".sx-saro", v).forEach(saro);
    $$(".sx-fold, .sx-rise, .sx-fade, [data-in]", v).forEach((x) => une.observe(x));
    if (v.matches(".sx-fold, .sx-rise, .sx-fade, [data-in]")) une.observe(v);
    $$("[data-mq]", v).forEach(bande);
    const f = SX.inits[v.dataset.v];
    if (f)
      try {
        f(v, SX);
      } catch (err) {
        console.error(v.dataset.v, err);
      }
  };
  SX.start = () => {
    $$(".sx-slot > [data-v]").forEach(init);
    /* L'entrée des titres : mot à mot dans le flou, comme le haut de page (choix du porteur au deuxième tour) */
    d.documentElement.dataset.titres = "mots";
  };
})();
