/* E. La personnalisation : les pastilles règlent toutes les scènes de marque et le haut de page (qui les suit, et les
   coche quand on choisit la couleur sur son aperçu) ; le studio règle aussi l'adresse et la mention d'Evoly ; trois
   organisateurs se succèdent dans la même scène. */
(() => {
  const d = document;
  const $$ = (s, c = d) => Array.from(c.querySelectorAll(s));
  const appliquer = (r) => {
    const v = { "--c": r.value, "--c-ink": r.dataset.ink, "--c-glow": r.dataset.glow, "--c-from": r.dataset.from, "--c-to": r.dataset.to };
    for (const sc of $$("[data-e-scene]")) for (const [k, x] of Object.entries(v)) if (x) sc.style.setProperty(k, x);
    /* Les autres jeux de pastilles suivent, sans relancer d'événement */
    for (const autre of $$(`[data-e-sw] input[name="couleur"][value="${r.value}"]`)) if (autre !== r) autre.checked = true;
  };
  d.addEventListener("change", (e) => {
    const r = e.target;
    if (r.matches?.('[data-e-sw] input[name="couleur"]') && r.checked) appliquer(r);
  });

  /* Les noms d'adresse : minuscules, sans accents, des tirets entre les mots (RG-SDM-01). Les ligatures d'abord : la
     décomposition ne sépare ni œ, ni æ, ni ß (« Cœur de Liège » donnait c-ur-de-liege) */
  const propre = (s) =>
    s
      .toLowerCase()
      .replace(/œ/g, "oe")
      .replace(/æ/g, "ae")
      .replace(/ß/g, "ss")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/-{2,}/g, "-")
      .replace(/^-+/, "")
      .slice(0, 50);

  SX.def("E1", (v) => {
    const panel = v.querySelector("[data-e-scene]");
    const url = v.querySelector("[data-e-url]");
    const slug = v.querySelector("[data-e1-slug]");
    const sous = v.querySelector("[data-e1-sous]");
    const dom = v.querySelector("[data-e1-dom]");
    const aide = v.querySelector("[data-e1-help]");
    const modes = $$("[data-e1-mode]", v);
    let mode = "sous";
    const montrerUrl = () => {
      const s = propre(slug.value).replace(/-+$/, "") || "votre-evenement";
      url.textContent = mode === "sous" ? `${s}.evoly.me` : "billets.cercle-droit.be";
    };
    /* Les règles du nom (RG-SDM-01, RG-DOM-02), dites dans l'aide sous le titre, sans bloquer la saisie */
    const RESERVES = ["app", "api", "www", "scanner", "admin", "mail", "support", "blog", "help", "docs", "status", "evoly",
      "auth", "login", "register", "static", "cdn", "r", "e"];
    const AIDE = { sous: "Gratuite, prête tout de suite", dom: "Le certificat SSL se pose tout seul" };
    const aider = () => {
      const s = propre(slug.value).replace(/-+$/, "");
      aide.textContent =
        mode !== "sous" ? AIDE.dom
        : s.length > 0 && s.length < 3 ? "3 caractères au moins"
        : RESERVES.includes(s) ? "Cette adresse est réservée"
        : AIDE.sous;
    };
    /* Le curseur reste où l'on tape, même quand un caractère est corrigé (il sautait à la fin) */
    slug.addEventListener("input", () => {
      const pos = slug.selectionStart ?? slug.value.length;
      const p = propre(slug.value);
      if (p !== slug.value) {
        const avant = propre(slug.value.slice(0, pos)).length;
        slug.value = p;
        slug.setSelectionRange(avant, avant);
      }
      montrerUrl();
      aider();
    });
    /* En quittant le champ, plus de tiret à la fin (l'aperçu l'enlevait déjà) */
    slug.addEventListener("change", () => {
      slug.value = slug.value.replace(/-+$/, "");
      montrerUrl();
      aider();
    });
    for (const b of modes)
      b.addEventListener("click", () => {
        mode = b.dataset.e1Mode;
        for (const x of modes) x.setAttribute("aria-pressed", String(x === b));
        sous.hidden = mode !== "sous";
        dom.hidden = mode !== "dom";
        aider();
        montrerUrl();
      });
    const mention = v.querySelector("[data-e1-mention]");
    mention.addEventListener("change", () => panel.classList.toggle("no-mention", !mention.checked));
  });

  /* E2 : au téléphone, la liste des quatre supports défile de côté ; elle se prend alors au clavier, avec un nom */
  SX.def("E2", (v) => {
    const liste = v.querySelector(".e2-list");
    if (!liste) return;
    const regler = () => {
      const defile = liste.scrollWidth > liste.clientWidth + 1;
      if (defile) {
        liste.tabIndex = 0;
        liste.setAttribute("aria-label", "Quatre supports, à faire défiler");
      } else {
        liste.removeAttribute("tabindex");
        liste.removeAttribute("aria-label");
      }
    };
    regler();
    new ResizeObserver(regler).observe(liste);
  });

  SX.def("E3", (v) => {
    const boutons = $$("[data-e3-go]", v);
    const statut = v.querySelector("[data-e3-status]");
    const noms = { cercle: "cercle étudiant, Bal des Lumières", festival: "festival, Les Nuits du Parc", club: "club sportif, Souper du club" };
    for (const b of boutons)
      b.addEventListener("click", () => {
        const k = b.dataset.e3Go;
        for (const x of boutons) x.setAttribute("aria-pressed", String(x === b));
        for (const el of $$("[data-e3]", v)) el.classList.toggle("is-on", el.dataset.e3 === k);
        statut.textContent = `Exemple affiché : ${noms[k]}.`;
      });
  });
})();

/* E4, E5 : la couleur, le logo, l'adresse et la mention d'Evoly sur les quatre supports. E4 passe tout d'un coup de
   « Par défaut » à « À votre marque » ; E5 règle chaque chose. Le logo absent, l'initiale reste en gris. */
(() => {
  const THEME = {
    bleu: { "--c": "#1e6bff", "--c-ink": "#ffffff", "--c-glow": "#3b6dff", "--c-from": "#1a2a66", "--c-to": "#0b1230" },
  };
  const DOM = ["bal-des-lumieres.evoly.me", "billets.cercle-droit.be"];
  const NOIR = { "--c": "#17171c", "--c-ink": "#ffffff", "--c-glow": "#55555f", "--c-from": "#26262c", "--c-to": "#0b0b0e" };
  // Chaque marque de l'organisation reçoit le logo du cercle à côté de son initiale ; la classe no-logo choisit
  const logos = (liste) =>
    liste.querySelectorAll(".pz-org, .e-org").forEach((o) => {
      if (o.querySelector(".e45-logo")) return;
      const ini = document.createElement("span");
      ini.className = "e45-ini";
      ini.textContent = o.textContent.trim();
      o.replaceChildren(ini);
      o.insertAdjacentHTML("beforeend", '<svg class="e45-logo" aria-hidden="true"><use href="#e45-logo" /></svg>');
    });
  SX.def("E4", (v) => {
    const liste = v.querySelector("[data-e45]");
    const url = v.querySelector("[data-e45-url]");
    const note = v.querySelector("[data-e4-note]");
    const btns = Array.from(v.querySelectorAll("[data-e4]"));
    const NOTES = {
      defaut: "Sans réglage\u00a0: votre initiale, une adresse en evoly.me et la mention d’Evoly.",
      marque: "À votre marque\u00a0: votre couleur, votre logo, votre domaine, et plus de mention d’Evoly.",
    };
    logos(liste);
    /* « À votre marque » prend la couleur choisie dans le haut de page (bleu par défaut), comme les billets des autres
       sections : un seul Bal des Lumières (relecture du deuxième tour) */
    const choisie = () => {
      const r = document.querySelector('[data-e-sw] input[name="couleur"]:checked');
      return r ? { "--c": r.value, "--c-ink": r.dataset.ink, "--c-glow": r.dataset.glow, "--c-from": r.dataset.from, "--c-to": r.dataset.to } : THEME.bleu;
    };
    let mode = "defaut";
    const montrer = (m) => {
      mode = m;
      const marque = m === "marque";
      for (const [k, x] of Object.entries(marque ? choisie() : NOIR)) if (x) liste.style.setProperty(k, x);
      liste.classList.toggle("no-logo", !marque);
      liste.classList.toggle("no-mention", marque);
      url.textContent = DOM[marque ? 1 : 0];
      note.textContent = NOTES[m];
      btns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.e4 === m)));
    };
    btns.forEach((b) => b.addEventListener("click", () => montrer(b.dataset.e4)));
    document.addEventListener("change", (e) => {
      if (mode === "marque" && e.target.matches?.('[data-e-sw] input[name="couleur"]') && e.target.checked) montrer("marque");
    });
    montrer("defaut");
  });
  SX.def("E5", (v) => {
    const liste = v.querySelector("[data-e45]");
    const url = v.querySelector("[data-e45-url]");
    const logo = v.querySelector('[data-e5="logo"]');
    const mention = v.querySelector('[data-e5="mention"]');
    const doms = Array.from(v.querySelectorAll("[data-e5-dom]"));
    logos(liste);
    logo.addEventListener("change", () => liste.classList.toggle("no-logo", !logo.checked));
    mention.addEventListener("change", () => liste.classList.toggle("no-mention", !mention.checked));
    doms.forEach((b) =>
      b.addEventListener("click", () => {
        doms.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        url.textContent = DOM[Number(b.dataset.e5Dom)];
      }),
    );
  });
})();
