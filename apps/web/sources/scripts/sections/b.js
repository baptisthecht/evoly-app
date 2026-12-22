/* B. Les étapes : la saisie qui se tape (B1, B2, B3) et les onglets qui avancent seuls (B2). Tout reste immobile avec
   le mouvement réduit : le texte est déjà écrit, les onglets ne changent qu'au clic. */
(() => {
  /* Tape le texte d'un élément [data-*-type], lettre par lettre ; le curseur clignote quatre fois puis s'éteint */
  const taper = (el, caret, delai = 0, fin) => {
    const texte = el.dataset.b1Type || el.dataset.b2Type || el.dataset.b3Type || el.textContent;
    el.textContent = "";
    caret?.classList.add("is-on", "on");
    caret?.classList.remove("is-blink");
    let i = 0;
    const pas = () => {
      el.textContent = texte.slice(0, ++i);
      if (i < texte.length) el._t = setTimeout(pas, 55 + Math.random() * 45);
      else {
        caret?.classList.add("is-blink");
        fin?.();
      }
    };
    el._t = setTimeout(pas, delai);
  };
  const arreter = (el) => clearTimeout(el?._t);
  const une = (cible, f, marge = "0px 0px -15% 0px") => {
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        f();
      },
      { rootMargin: marge },
    );
    io.observe(cible);
  };

  /* B1 : le nom de l'événement se tape dans le champ, une fois les objets éclos */
  SX.def("B1", (v, SX) => {
    const el = v.querySelector("[data-b1-type]");
    const caret = v.querySelector(".b1-caret");
    if (!el || SX.reduce()) return;
    une(v.querySelector(".b1-t"), () => taper(el, caret, 1100));
  });

  /* B3 : la saisie de la première carte, à l'entrée de la grille */
  SX.def("B3", (v, SX) => {
    const el = v.querySelector("[data-b3-type]");
    const caret = v.querySelector("[data-b3-caret]");
    if (!el || SX.reduce()) return;
    une(v.querySelector(".b3-grid"), () => taper(el, caret, 700));
  });

  /* B2 : trois étapes, 4 s chacune (7 s au premier tour, jugé trop long) ; un clic choisit l'étape et relance le compte ; pause par le bouton ; rien ne
     tourne hors de l'écran. Chaque étape joue son petit moment : la saisie, le lien copié, la vente qui arrive. */
  SX.def("B2", (v, SX) => {
    const DUREE = 4000;
    const steps = SX.$$(".b2-step", v);
    const tabs = SX.$$(".b2-tab", v);
    const scrs = SX.$$(".scr", v);
    const sc = v.querySelector(".b2-sc");
    const nom = v.querySelector("[data-b2-type]");
    const caret = v.querySelector("[data-b2-caret]");
    const saved = v.querySelector("[data-b2-saved]");
    const toast = v.querySelector("[data-b2-toast]");
    const nouvelle = v.querySelector("[data-b2-new]");
    const somme = v.querySelector("[data-b2-sum]");
    const reduit = SX.reduce();
    const euros = (n) => (!EVF.fr ? EVF.eur(Math.round(n * 100)) : n.toFixed(2).replace(".", ",") + " €");
    let actif = 0;
    let t0 = performance.now();
    let ecoule = 0;
    let vu = false;
    let raf = 0;
    const timers = [];
    const plus_tard = (f, ms) => timers.push(setTimeout(f, ms));
    const moment = (k) => {
      timers.splice(0).forEach(clearTimeout);
      arreter(nom);
      saved?.classList.remove("on");
      toast?.classList.remove("on");
      sc.classList.remove("is-paid");
      if (k === 0) {
        if (reduit) {
          saved?.classList.add("on");
          return;
        }
        taper(nom, caret, 500, () => plus_tard(() => saved?.classList.add("on"), 500));
      } else if (k === 1) {
        plus_tard(() => toast?.classList.add("on"), reduit ? 0 : 1600);
      } else {
        nouvelle?.classList.add("is-hidden");
        somme.textContent = euros(18);
        const vendre = () => {
          sc.classList.add("is-paid");
          nouvelle?.classList.remove("is-hidden");
          SX.compter(somme, 62, 1200, (n) => euros(n < 18 ? 18 : n));
        };
        if (reduit) vendre();
        else plus_tard(vendre, 700);
      }
    };
    const montrer = (k) => {
      actif = k;
      steps.forEach((s, j) => s.classList.toggle("is-on", j === k));
      tabs.forEach((b, j) => b.setAttribute("aria-expanded", String(j === k)));
      scrs.forEach((s, j) => s.classList.toggle("on", j === k));
      t0 = performance.now();
      ecoule = 0;
      steps.forEach((s) => s.querySelector(".b2-bar b")?.style.setProperty("--p", "0"));
      moment(k);
    };
    tabs.forEach((b, j) => b.addEventListener("click", () => montrer(j)));
    /* la boucle ne tourne que lorsque la section est à l'écran */
    const lancer = () => {
      if (!raf && !reduit) raf = requestAnimationFrame(boucle);
    };
    new IntersectionObserver(([e]) => {
      const avant = vu;
      vu = e.isIntersecting;
      if (vu && !avant) {
        t0 = performance.now() - ecoule;
        if (actif === 0 && !nom.dataset.fait) {
          nom.dataset.fait = "1";
          moment(0);
        }
        lancer();
      }
    }).observe(v);
    if (reduit) {
      moment(0);
      return;
    }
    nom.textContent = "";
    function boucle(t) {
      if (!vu) {
        raf = 0;
        return;
      }
      if (v.hasAttribute("data-mq-paused") || document.hidden) t0 = t - ecoule;
      else {
        ecoule = t - t0;
        const p = Math.min(1, ecoule / DUREE);
        steps[actif].querySelector(".b2-bar b")?.style.setProperty("--p", p.toFixed(4));
        if (p >= 1) montrer((actif + 1) % steps.length);
      }
      raf = requestAnimationFrame(boucle);
    }
  });
})();
