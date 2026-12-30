/* Haut de page final (17 décembre 2026).
   La saisie remplit l'écran de l'iPhone, le billet et l'aperçu ; la couleur se choisit sur l'aperçu ; la date se
   choisit dans un calendrier maison ; au défilement, la barre se pose en bas de l'écran (bureau), une deuxième barre
   arrive (tablette) ou un bouton ramène au formulaire (téléphone) ; la scène suit le pointeur ; la phrase des moyens de
   paiement apparaît comme celle de Saro. */
(() => {
  const d = document;
  const root = d.documentElement;
  const hx = d.querySelector("[data-hx]");
  if (!hx) return;
  const $ = (s, el = d) => el.querySelector(s);
  const $$ = (s, el = d) => Array.from(el.querySelectorAll(s));
  const conf = JSON.parse($("#hx-conf").textContent);
  const mqReduce = matchMedia("(prefers-reduced-motion: reduce)");
  const mqDesk = matchMedia("(min-width: 62.5em)");
  const mqTel = matchMedia("(max-width: 47.99em)");
  const mqFine = matchMedia("(hover: hover) and (pointer: fine)");
  const nbsp = "\u00a0";
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rem = () => parseFloat(getComputedStyle(root).fontSize) || 16;

  /* Au clavier seulement, la case active de la barre montre un contour ; au clic, elle prend un fond blanc */
  addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Tab") root.dataset.kbd = "";
    },
    true,
  );
  addEventListener("pointerdown", () => delete root.dataset.kbd, true);

  /* ---------- Codes QR décoratifs : le même dessin que ceux de la page ---------- */
  const qr = (svg) => {
    if (svg.firstChild) return;
    let s = Number(svg.dataset.qr) * 9973 + 17;
    const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    const inFinder = (x, y) => (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
    let p = "";
    for (const [x, y] of [
      [0, 0],
      [14, 0],
      [0, 14],
    ])
      p += `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`;
    for (let y = 0; y < 21; y++)
      for (let x = 0; x < 21; x++) if (!inFinder(x, y) && rnd() > 0.52) p += `M${x} ${y}h1v1h-1z`;
    const path = d.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", p);
    path.setAttribute("fill-rule", "evenodd");
    svg.setAttribute("shape-rendering", "crispEdges");
    svg.appendChild(path);
  };
  $$("svg[data-qr]", hx).forEach(qr);

  /* ---------- La saisie : un seul jeu de valeurs pour la barre du haut de page et la deuxième barre ---------- */
  const bar = $("[data-bar]");
  const fbar = $("[data-fbar]");
  const slot = $("[data-slot]");
  const flo = $("[data-float]");
  const champs = (form) => ({
    nom: $('[name="evenement"]', form),
    date: $('input[name="date"]', form),
    prix: $('[name="prix"]', form),
    dateBtn: $("[data-date-btn]", form),
    dateV: $(".hx-date-v", form),
  });
  const A = champs(bar);
  const B = fbar ? champs(fbar) : null;
  const err = $("#hx-prix-err");
  const errF = $("#hxf-prix-err");

  const DEF = conf.defaut; /* { date, prix } : la page de vente du système */
  const ex = conf.ex; /* le nom d'exemple, « Concert acoustique » */
  const prixNet = (v) => v.replace(/\s|€|euros?/gi, "");
  const prixOk = (v) => /^\d+([.,]\d{1,2})?$/.test(prixNet(v));
  const cents = (v) => Math.round(parseFloat(prixNet(v).replace(",", ".")) * 100);
  const eur = (c) =>
    !EVF.fr ? EVF.eur(c) : (c / 100).toLocaleString("fr-BE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + nbsp + "€";
  const eurCourt = (c) =>
    !EVF.fr ? EVF.eur(c, true) : (c / 100).toLocaleString("fr-BE", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 }) +
    nbsp +
    "€";
  /* RG-FEE-01 : 0,49 € + 3 % du prix, arrondis au centime le plus proche, plafonnés à 1,49 € ; RG-FEE-03 : rien sur
     un billet gratuit. Calcul en centimes entiers. */
  const frais = (c) => (c > 0 ? Math.min(149, Math.floor((4900 + c * 3 + 50) / 100)) : 0);
  const slug = (s) =>
    s
      .toLowerCase()
      .replace(/œ/g, "oe")
      .replace(/æ/g, "ae")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+/, "")
      .slice(0, 40)
      .replace(/-+$/, "");
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const lire = (v) => {
    const [y, m, j] = v.split("-").map(Number);
    return new Date(y, m - 1, j, 12);
  };
  const dt = (v) => lire(v || DEF.date);
  const fmt = (x, o) => x.toLocaleDateString("fr-BE", o);
  const fmtLong = (x) => cap(fmt(x, { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
  const fmtBarre = (x) => fmt(x, { day: "numeric", month: "long", year: "numeric" });
  const fmtCourt = (x) => fmt(x, { day: "numeric", month: "short", year: "numeric" });

  const out = (k) => $$(`[data-o="${k}"]`, hx);
  const set = (k, v) => out(k).forEach((el) => (el.textContent = v));
  const setHTML = (k, v) => out(k).forEach((el) => (el.innerHTML = v));
  const prev = $("[data-prev]");

  const montrerErreur = (oui, champ) => {
    const flottante = !!champ && !!fbar?.contains(champ);
    err.hidden = !oui || flottante;
    if (errF) errF.hidden = !oui || !flottante;
    for (const f of [A.prix, B?.prix]) {
      if (!f) continue;
      if (oui) f.setAttribute("aria-invalid", "true");
      else f.removeAttribute("aria-invalid");
    }
  };

  const rendre = () => {
    const nom = A.nom.value.trim();
    const x = dt(A.date.value);
    const p = prixOk(A.prix.value) ? cents(A.prix.value) : DEF.prix;
    /* Couverture : le nom tapé ; par défaut, celui de l'exemple coupé en deux lignes */
    if (nom) set("cover", nom);
    else setHTML("cover", ex.cover);
    set("nom", nom || ex.nom);
    set("dateLong", fmtLong(x));
    set("dateCourte", fmtBarre(x));
    set("jour", fmt(x, { day: "numeric" }));
    set("mois", fmt(x, { month: "short" }));
    set("datePass", cap(EVF.fr ? fmt(x, { weekday: "short", day: "numeric", month: "short" }) : EVF.court(x)) + ", " + (EVF.fr ? "20" + nbsp + "h" : EVF.heure(20)));
    /* Les trois tarifs de la page : le prix tapé est le tarif normal, les deux autres en suivent les proportions de la
       maquette (18 et 15 € pour 22 €) */
    const prev18 = p ? Math.min(p, Math.max(100, Math.round((p * 0.82) / 100) * 100)) : 0;
    const red15 = p ? Math.min(p, Math.max(100, Math.round((p * 0.68) / 100) * 100)) : 0;
    set("prix", p ? eur(p) : "Gratuit");
    set("prixPrev", prev18 ? eur(prev18) : "Gratuit");
    set("prixRed", red15 ? eur(red15) + " · étudiants" : "Gratuit · étudiants");
    set("prixPass", p ? eur(p) : "Gratuit");
    set("total", p ? eur(2 * (p + frais(p))) : "Gratuit");
    set("totalK", p ? "2 billets, frais de service compris" : "2 billets");
    /* L'aperçu sous la barre */
    set("pNom", nom || ex.nom);
    set("pDate", fmtLong(x));
    set("pPrix", p ? "billet à " + eurCourt(p) : "billet gratuit");
    set("pUrl", (slug(nom) || slug(ex.nom)) + ".evoly.me");
    /* La case Date : la date choisie ; sinon, celle de l'exemple en gris (comme les autres cases), ou son nom quand la
       barre est posée et dans la deuxième barre */
    for (const f of [A, B]) {
      if (!f) continue;
      const montre = A.date.value || (f === A && !bar.classList.contains("is-float"));
      f.dateV.textContent = montre ? fmtBarre(x) : "Date";
      if (montre && f.dateV.scrollWidth > f.dateV.clientWidth + 1) f.dateV.textContent = fmtCourt(x);
      f.dateV.classList.toggle("is-ph", !A.date.value);
      f.dateBtn.setAttribute("aria-label", A.date.value ? `Date : ${fmtLong(x)}` : "Date : aucune, choisir une date");
    }
    prev?.classList.toggle("is-live", !!(nom || A.date.value || A.prix.value));
  };

  /* Un champ change : l'autre barre suit, puis tout se redessine */
  const lier = (src, dst) => {
    for (const k of ["nom", "prix"]) {
      src[k].addEventListener("input", () => {
        if (dst) dst[k].value = src[k].value;
        if (k === "prix" && (!err.hidden || !errF?.hidden) && (prixNet(src.prix.value) === "" || prixOk(src.prix.value)))
          montrerErreur(false);
        rendre();
      });
    }
    src.prix.addEventListener("blur", () => {
      const v = src.prix.value;
      montrerErreur(prixNet(v) !== "" && !prixOk(v), src.prix);
    });
  };
  lier(A, B);
  if (B) lier(B, A);
  for (const form of [bar, fbar]) {
    form?.addEventListener("submit", (e) => {
      const f = champs(form);
      if (prixNet(f.prix.value) !== "" && !prixOk(f.prix.value)) {
        e.preventDefault();
        montrerErreur(true, f.prix);
        f.prix.focus();
      }
    });
  }

  /* ---------- Placer une fenêtre contre son déclencheur, en restant dans l'écran ---------- */
  const placer = (pop, ancre, pref) => {
    const a = ancre.getBoundingClientRect();
    const m = 12;
    const g = 10;
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    const enBas = a.bottom + g + h <= innerHeight - m;
    const enHaut = a.top - g - h >= m;
    const haut = pref === "haut" ? enHaut || !enBas : !enBas && enHaut;
    pop.style.left = clamp(a.left, m, innerWidth - w - m) + "px";
    pop.style.top = clamp(haut ? a.top - g - h : a.bottom + g, m, innerHeight - h - m) + "px";
  };

  /* ---------- Les couleurs de l'événement : sur l'aperçu et dans la section marque ---------- */
  const THEMES = conf.themes;
  const lum = (hex) => {
    const c = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255);
    const l = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
  };
  const contraste = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const colBtn = $("[data-col-btn]");
  const cp = $("#cp");
  let theme = 0;
  const setTheme = (i, source) => {
    const t = THEMES[i];
    if (!t) return;
    theme = i;
    const L = lum(t.c);
    const ink = contraste(L, 1) >= contraste(L, lum("#121216")) ? "#ffffff" : "#121216";
    for (const [k, v] of [
      ["--c", t.c],
      ["--c-ink", ink],
      ["--c-glow", t.glow],
      ["--c-from", t.from],
      ["--c-to", t.to],
    ])
      hx.style.setProperty(k, v);
    colBtn.setAttribute("aria-label", `Couleur de l’événement : ${t.n.toLowerCase()}`);
    $$(".cp-sw", cp).forEach((b, k) => {
      b.setAttribute("aria-checked", String(k === i));
      b.tabIndex = k === i ? 0 : -1;
    });
    if (source !== "marque") {
      const r = $(`input[name="couleur"][value="${t.c}"]`);
      if (r && !r.checked) {
        r.checked = true;
        r.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
  };
  /* La section « à votre image » plus bas règle aussi la couleur du haut de page */
  $$('input[name="couleur"]').forEach((r) =>
    r.addEventListener("change", () => {
      const k = THEMES.findIndex((t) => t.c === r.value);
      if (k >= 0 && k !== theme) setTheme(k, "marque");
    }),
  );

  const ouvrirCp = () => {
    cp.show();
    placer(cp, colBtn, "haut");
    colBtn.setAttribute("aria-expanded", "true");
    $('.cp-sw[aria-checked="true"]', cp)?.focus({ preventScroll: true });
  };
  const fermerCp = (rendreFocus) => {
    if (!cp.open) return;
    cp.close();
    colBtn.setAttribute("aria-expanded", "false");
    if (rendreFocus) colBtn.focus({ preventScroll: true });
  };
  colBtn.addEventListener("click", () => (cp.open ? fermerCp(true) : ouvrirCp()));
  $$(".cp-sw", cp).forEach((b, k) => b.addEventListener("click", () => setTheme(k)));
  cp.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      fermerCp(true);
      return;
    }
    if (e.key === "Tab") {
      const f = $$('.cp-sw[tabindex="0"], a', cp);
      const i = f.indexOf(d.activeElement);
      /* Avant le premier arrêt : retour au carré ; après le dernier : la suite de la page, depuis le carré */
      if (e.shiftKey && i === 0) {
        e.preventDefault();
        fermerCp(true);
      } else if (!e.shiftKey && i === f.length - 1) {
        fermerCp(true);
      }
      return;
    }
    const sw = $$(".cp-sw", cp);
    const k = sw.indexOf(d.activeElement);
    if (k < 0) return;
    const n = { ArrowRight: k + 1, ArrowDown: k + 1, ArrowLeft: k - 1, ArrowUp: k - 1, Home: 0, End: sw.length - 1 }[e.key];
    if (n === undefined) return;
    e.preventDefault();
    const j = (n + sw.length) % sw.length;
    setTheme(j);
    sw[j].focus();
  });
  d.addEventListener("pointerdown", (e) => {
    if (cp.open && !cp.contains(e.target) && !colBtn.contains(e.target)) fermerCp(false);
  });
  cp.addEventListener("focusout", (e) => {
    const vers = e.relatedTarget;
    if (cp.open && vers && !cp.contains(vers) && vers !== colBtn) fermerCp(false);
  });
  $$("a", cp).forEach((a) => a.addEventListener("click", () => fermerCp(false)));

  /* ---------- Le calendrier : un mois à la fois, des flèches, une rangée de mois pour sauter vite ----------
     Clavier (modèle de l'APG) : flèches, début et fin de semaine, page précédente et suivante pour les mois (avec
     Maj pour les années), Entrée pour choisir, Échap pour fermer. Les jours passés ne se choisissent pas. */
  const dp = $("#dp");
  const dpT = $("#dp-t", dp);
  const dpBody = $("tbody", dp);
  const dpMois = $(".dp-months", dp);
  const prevB = $("[data-dp-prev]", dp);
  const nextB = $("[data-dp-next]", dp);
  const MOIS = "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(" ");
  const MOISC = "janv. févr. mars avr. mai juin juil. août sept. oct. nov. déc.".split(" ");
  const JOURS = "lundi mardi mercredi jeudi vendredi samedi dimanche".split(" ");
  const auj = new Date();
  auj.setHours(12, 0, 0, 0);
  const iso = (x) =>
    `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  const NBM = 24;
  const premier = new Date(auj.getFullYear(), auj.getMonth(), 1, 12);
  const dernier = new Date(auj.getFullYear(), auj.getMonth() + NBM, 0, 12);
  const idxM = (x) => (x.getFullYear() - premier.getFullYear()) * 12 + x.getMonth() - premier.getMonth();
  let vue = premier;
  let foc = auj;
  let dpBtn = null;
  for (let k = 0; k < NBM; k++) {
    const m = new Date(premier.getFullYear(), premier.getMonth() + k, 1, 12);
    const b = d.createElement("button");
    b.type = "button";
    b.className = "dp-m";
    b.dataset.k = String(k);
    b.setAttribute("aria-label", MOIS[m.getMonth()] + " " + m.getFullYear());
    b.innerHTML = MOISC[m.getMonth()] + (k === 0 || m.getMonth() === 0 ? `<small>${m.getFullYear()}</small>` : "");
    dpMois.append(b);
  }
  const dessiner = () => {
    dpT.textContent = cap(MOIS[vue.getMonth()]) + " " + vue.getFullYear();
    const k = idxM(vue);
    /* Le bouton qui se désactive sous le focus le passe à l'autre */
    if (k <= 0 && d.activeElement === prevB) nextB.focus();
    if (k >= NBM - 1 && d.activeElement === nextB) prevB.focus();
    prevB.disabled = k <= 0;
    nextB.disabled = k >= NBM - 1;
    $$(".dp-m", dpMois).forEach((b) => {
      const on = Number(b.dataset.k) === k;
      b.setAttribute("aria-pressed", String(on));
      b.tabIndex = on ? 0 : -1;
    });
    const choisi = A.date.value;
    const fo = iso(foc);
    const dec = (vue.getDay() + 6) % 7;
    const nj = new Date(vue.getFullYear(), vue.getMonth() + 1, 0).getDate();
    let h = "";
    let c = 0;
    const cellule = (s) => {
      h += (c % 7 === 0 ? "<tr>" : "") + s + (c % 7 === 6 ? "</tr>" : "");
      c++;
    };
    for (let i = 0; i < dec; i++) cellule("<td></td>");
    for (let j = 1; j <= nj; j++) {
      const x = new Date(vue.getFullYear(), vue.getMonth(), j, 12);
      const v = iso(x);
      const att = [
        `data-iso="${v}"`,
        `tabindex="${v === fo ? 0 : -1}"`,
        `aria-label="${JOURS[(x.getDay() + 6) % 7]} ${j} ${MOIS[x.getMonth()]} ${x.getFullYear()}"`,
      ];
      if (v === choisi) att.push('aria-selected="true"');
      if (v === iso(auj)) att.push('aria-current="date"');
      if (x < auj) att.push('aria-disabled="true"');
      cellule(`<td ${att.join(" ")}><span class="dp-d">${j}</span></td>`);
    }
    while (c % 7) cellule("<td></td>");
    dpBody.innerHTML = h;
    const on = $('.dp-m[aria-pressed="true"]', dpMois);
    if (on) dpMois.scrollLeft = on.offsetLeft - (dpMois.clientWidth - on.offsetWidth) / 2;
  };
  const focusJour = () => $(`td[data-iso="${iso(foc)}"]`, dpBody)?.focus({ preventScroll: true });
  const allerA = (x) => {
    if (x < auj) x = new Date(auj);
    if (x > dernier) x = new Date(dernier);
    foc = x;
    vue = new Date(x.getFullYear(), x.getMonth(), 1, 12);
    dessiner();
    focusJour();
  };
  const montrerMois = (k) => {
    k = clamp(k, 0, NBM - 1);
    vue = new Date(premier.getFullYear(), premier.getMonth() + k, 1, 12);
    const nj = new Date(vue.getFullYear(), vue.getMonth() + 1, 0).getDate();
    let x = new Date(vue.getFullYear(), vue.getMonth(), Math.min(foc.getDate(), nj), 12);
    if (x < auj) x = new Date(auj);
    foc = x;
    dessiner();
  };
  const placerDp = () => {
    if (!dp.open) return;
    if (mqTel.matches) {
      dp.style.left = dp.style.top = "";
      return;
    }
    placer(dp, dpBtn.closest(".hx-cell") || dpBtn, "bas");
  };
  const ouvrirDp = (btn) => {
    fermerCp(false);
    dpBtn = btn;
    /* sans date choisie, le mois en cours : la date d'exemple est trop loin pour servir de départ */
    foc = A.date.value ? lire(A.date.value) : new Date(auj);
    if (foc < auj) foc = new Date(auj);
    if (foc > dernier) foc = new Date(dernier);
    vue = new Date(foc.getFullYear(), foc.getMonth(), 1, 12);
    dessiner();
    dp.showModal();
    placerDp();
    btn.setAttribute("aria-expanded", "true");
    focusJour();
  };
  const fermerDp = (rendreFocus) => {
    if (!dp.open) return;
    dp.close();
    dpBtn?.setAttribute("aria-expanded", "false");
    if (rendreFocus) dpBtn?.focus({ preventScroll: true });
  };
  const choisir = (x) => {
    for (const f of [A, B]) if (f) f.date.value = iso(x);
    rendre();
    fermerDp(true);
  };
  $$("[data-date-btn]").forEach((b) => b.addEventListener("click", () => ouvrirDp(b)));
  dpBody.addEventListener("click", (e) => {
    const td = e.target.closest("td[data-iso]");
    if (td && td.getAttribute("aria-disabled") !== "true") choisir(lire(td.dataset.iso));
  });
  prevB.addEventListener("click", () => montrerMois(idxM(vue) - 1));
  nextB.addEventListener("click", () => montrerMois(idxM(vue) + 1));
  dpMois.addEventListener("click", (e) => {
    const b = e.target.closest(".dp-m");
    if (b) montrerMois(Number(b.dataset.k));
  });
  dpMois.addEventListener("keydown", (e) => {
    const b = e.target.closest(".dp-m");
    if (!b) return;
    const k = Number(b.dataset.k);
    const n = { ArrowLeft: k - 1, ArrowRight: k + 1, Home: 0, End: NBM - 1 }[e.key];
    if (n === undefined) return;
    e.preventDefault();
    montrerMois(n);
    $('.dp-m[aria-pressed="true"]', dpMois)?.focus();
  });
  dpMois.addEventListener(
    "wheel",
    (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      dpMois.scrollLeft += e.deltaY;
    },
    { passive: false },
  );
  $("[data-dp-clear]", dp).addEventListener("click", () => {
    for (const f of [A, B]) if (f) f.date.value = "";
    rendre();
    fermerDp(true);
  });
  $("[data-dp-close]", dp).addEventListener("click", () => fermerDp(true));
  /* Un clic hors de la fenêtre (sur son fond) la ferme */
  dp.addEventListener("click", (e) => {
    if (e.target !== dp) return;
    const r = dp.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) fermerDp(false);
  });
  dp.addEventListener("cancel", (e) => {
    e.preventDefault();
    fermerDp(true);
  });
  dp.addEventListener("keydown", (e) => {
    if (e.key === "Tab") {
      const f = $$("button:not(:disabled), td[tabindex='0']", dp).filter((el) => el.getClientRects().length);
      const i = f.indexOf(d.activeElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        f[f.length - 1].focus();
      } else if (!e.shiftKey && i === f.length - 1) {
        e.preventDefault();
        f[0].focus();
      }
      return;
    }
    const td = e.target.closest?.("td[data-iso]");
    if (!td) return;
    const dow = (foc.getDay() + 6) % 7;
    const pas = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -dow, End: 6 - dow }[e.key];
    if (pas !== undefined) {
      e.preventDefault();
      const x = new Date(foc);
      x.setDate(x.getDate() + pas);
      allerA(x);
      return;
    }
    if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      const n = (e.key === "PageUp" ? -1 : 1) * (e.shiftKey ? 12 : 1);
      const x = new Date(foc.getFullYear(), foc.getMonth() + n, 1, 12);
      x.setDate(Math.min(foc.getDate(), new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate()));
      allerA(x);
      return;
    }
    if ((e.key === "Enter" || e.key === " ") && td.getAttribute("aria-disabled") !== "true") {
      e.preventDefault();
      choisir(foc);
    }
  });

  /* ---------- Au défilement ----------
     « La même barre » (bureau) : dès qu'on fait défiler, la barre du haut de page se détache, descend jusqu'à 16 px du
     bas, se resserre et passe en verre, au rythme du défilement (240 px) ; elle s'efface sur l'appel final. Entre
     768 et 1 000 px, la barre est sur deux lignes : c'est la deuxième barre qui prend le relais. Au téléphone, un seul
     bouton en verre ramène au formulaire (un champ fixé en bas passerait sous le clavier). */
  const fins = $$(".final, [data-final]");
  const fin = fins.length > 0;
  const dock = $(".hx-dock");
  const nuits = $$("[data-night]");
  /* Décors sombres hors du bloc de nuit : téléphones, scène, billet et pastilles de couleur de la section marque, carte
     sombre, paiements. Sous 1 000 px, les pastilles ne sont plus à côté de la scène : sans elles, un texte de la
     deuxième barre tombait à 4,41:1 au-dessus de la pastille noire (relecture) */
  const decors = $$('[data-theme="nuit"]:not([data-night]), .phone, .b-stage, .sw-list, .pay-list, [data-decor]').filter(
    (el) => !el.closest("[data-night]"),
  );
  const L = 240;
  let finale = false;
  let pret = mqReduce.matches;
  let saisie = false;
  let slotVu = true;
  let passee = false;
  let geo = null;
  let rafS = 0;
  const meme = () => mqDesk.matches;
  const marge = () => (parseFloat(getComputedStyle(hx).getPropertyValue("--marge")) || 2.5) * rem();
  /* Posée, la barre n'a plus de libellés : ses cases disent alors leur nom, comme dans la deuxième barre, au lieu des
     exemples, qui s'y lisaient comme des valeurs déjà saisies (relecture) */
  const phNom = A.nom.placeholder;
  const phPrix = A.prix.placeholder;
  const indications = () => {
    const posee = bar.classList.contains("is-float");
    A.nom.placeholder = posee ? "Nom de l’événement" : phNom;
    A.prix.placeholder = posee ? "Prix" : phPrix;
    rendre();
  };
  const libere = () => {
    const flottait = bar.classList.contains("is-float");
    bar.classList.remove("is-pin", "is-float", "is-away");
    for (const k of ["--q", "--b0", "--w0", "--w1"]) bar.style.removeProperty(k);
    bar.inert = false;
    delete bar.dataset.tone;
    slot.style.height = "";
    geo = null;
    if (flottait) indications();
  };
  /* La place de la barre dans la page, sans la translation de l'entrée : pendant qu'elle joue, le bloc est encore
     16 px plus bas, et une mesure prise à ce moment faisait sauter la barre de 16 px en se posant comme en revenant
     (relecture) */
  const decalage = () => {
    const t = getComputedStyle(dock).transform;
    return t && t !== "none" ? new DOMMatrixReadOnly(t).m42 : 0;
  };
  const mesurer = () => {
    bar.classList.remove("is-pin");
    bar.style.setProperty("--q", "0");
    slot.style.height = "";
    const r = slot.getBoundingClientRect();
    geo = { yb: r.bottom + scrollY - decalage(), w: r.width };
    slot.style.height = r.height + "px";
  };
  /* Sur le bloc de nuit, le verre s'assombrit */
  /* La teinte du verre : sombre dès que le bloc de nuit passe sous la barre, même en partie ; voile plus dense sur un
     décor sombre ; sinon le verre très transparent */
  const croise = (a, b) => a.top < b.bottom && a.bottom > b.top && a.left < b.right && a.right > b.left;
  const teinte = (el, actif) => {
    let ton = "";
    if (actif) {
      const parts = el === flo ? [fbar, $(".hx-fone", flo)].filter((x) => x && x.getClientRects().length) : [el];
      const rs = parts.map((x) => x.getBoundingClientRect());
      const sous = (n) => {
        const r = n.getBoundingClientRect();
        return rs.some((b) => croise(r, b));
      };
      if (nuits.some(sous)) ton = "sombre";
      else if (decors.some(sous)) ton = "voile";
    }
    if (ton) el.dataset.tone = ton;
    else delete el.dataset.tone;
  };
  const montrer = () => {
    let on = false;
    /* Au téléphone, le bouton n'apparaît que quand le formulaire est entièrement hors de l'écran : il ne le couvre
       jamais. Une barre qui a le focus reste là tant qu'elle le garde. */
    if (mqTel.matches) on = pret && !slotVu && !saisie && !finale;
    else if (!meme()) on = pret && passee && !finale;
    if (flo.contains(d.activeElement)) on = true;
    if (on !== flo.classList.contains("is-on")) {
      flo.classList.toggle("is-on", on);
      flo.inert = !on;
      flo.setAttribute("aria-hidden", String(!on));
      if (!on && errF) errF.hidden = true;
    }
    const posee = meme() && bar.classList.contains("is-pin") && !bar.classList.contains("is-away");
    root.classList.toggle("has-float", on || posee);
  };
  const majScroll = () => {
    rafS = 0;
    if (meme()) {
      if (!geo) mesurer();
      const s0 = Math.max(0, geo.yb - (innerHeight - rem()));
      const p = clamp((scrollY - s0) / L, 0, 1);
      /* Mouvement réduit : la barre prend sa forme flottante d'un coup */
      const q = mqReduce.matches ? (p > 0 ? 1 : 0) : p * p * (3 - 2 * p);
      if (p > 0) {
        /* L'entrée du bloc se termine d'un coup : pendant qu'elle joue, la barre fixée suivrait le bloc */
        dock.getAnimations().forEach((a) => a.finish());
        bar.classList.add("is-pin");
        bar.style.setProperty("--q", q.toFixed(4));
        bar.style.setProperty("--b0", Math.max(rem(), innerHeight - geo.yb) + "px");
        bar.style.setProperty("--w0", geo.w + "px");
        bar.style.setProperty("--w1", Math.min(52 * rem(), innerWidth - 2 * marge()) + "px");
      } else {
        bar.classList.remove("is-pin");
        bar.style.setProperty("--q", "0");
      }
      if (q > 0.5 !== bar.classList.contains("is-float")) {
        bar.classList.toggle("is-float", q > 0.5);
        indications();
      }
      const loin = finale && p >= 1 && !bar.contains(d.activeElement);
      if (loin !== bar.classList.contains("is-away")) {
        bar.classList.toggle("is-away", loin);
        bar.inert = loin;
        if (loin) montrerErreur(false);
      }
      teinte(bar, p > 0);
    }
    montrer();
    teinte(flo, flo.classList.contains("is-on"));
    if (dp.open) placerDp();
    if (cp.open) {
      const r = colBtn.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) fermerCp(false);
      else placer(cp, colBtn, "haut");
    }
  };
  const surScroll = () => {
    if (!rafS) rafS = requestAnimationFrame(majScroll);
  };
  const majDefil = () => {
    libere();
    surScroll();
  };
  addEventListener("scroll", surScroll, { passive: true });
  /* Les polices chargées, la page peut avoir bougé : on mesure à nouveau tant que la barre est à sa place */
  d.fonts?.ready.then(() => {
    if (!bar.classList.contains("is-pin")) geo = null;
    surScroll();
  });
  addEventListener("resize", () => {
    if (meme()) libere();
    surScroll();
  });
  mqDesk.addEventListener("change", majDefil);
  mqTel.addEventListener("change", surScroll);

  /* La deuxième barre arrive quand celle du haut de page est passée par le haut ; la zone observée descend très loin
     sous l'écran, pour qu'un saut d'ancre ne la trompe pas */
  new IntersectionObserver(
    ([e]) => {
      passee = !e.isIntersecting;
      surScroll();
    },
    { rootMargin: "-56px 0px 100000px 0px" },
  ).observe(slot);
  /* Au téléphone, le bouton est là tant que celui du formulaire n'est pas entièrement visible */
  new IntersectionObserver(
    ([e]) => {
      slotVu = e.isIntersecting;
      surScroll();
    },
    { rootMargin: "-56px 0px 0px 0px" },
  ).observe(slot);
  flo.addEventListener("focusout", () => setTimeout(surScroll));
  bar.addEventListener("focusout", () => setTimeout(surScroll));
  /* La barre s'efface dès qu'un appel final est à l'écran */
  if (fin) {
    const vus = new Set();
    const io = new IntersectionObserver((es) => {
      for (const e of es) e.isIntersecting ? vus.add(e.target) : vus.delete(e.target);
      finale = vus.size > 0;
      surScroll();
    });
    fins.forEach((f) => io.observe(f));
  }
  bar.addEventListener("focusin", () => {
    saisie = true;
    hx.classList.add("is-typing");
    surScroll();
  });
  bar.addEventListener("focusout", () =>
    setTimeout(() => {
      saisie = bar.contains(d.activeElement) || (dp.open && dpBtn === A.dateBtn);
      if (!saisie) hx.classList.remove("is-typing");
      surScroll();
    }),
  );
  dp.addEventListener("close", () =>
    setTimeout(() => {
      saisie = bar.contains(d.activeElement);
      if (!saisie) hx.classList.remove("is-typing");
      surScroll();
    }),
  );
  new ResizeObserver(() => root.style.setProperty("--fh", $(".hx-fone", flo).offsetHeight + "px")).observe(flo);
  new ResizeObserver(() => rendre()).observe(A.dateBtn);
  if (!pret)
    setTimeout(() => {
      pret = true;
      surScroll();
    }, 1400);
  /* Le bouton du téléphone ramène au formulaire et place le curseur dans la première case vide */
  $("[data-fbtn]", flo).addEventListener("click", (e) => {
    e.preventDefault();
    bar.scrollIntoView({ behavior: mqReduce.matches ? "auto" : "smooth", block: "center" });
    const vide = !A.nom.value ? A.nom : !A.date.value ? A.dateBtn : !A.prix.value ? A.prix : A.nom;
    setTimeout(() => vide.focus({ preventScroll: true }), mqReduce.matches ? 0 : 450);
  });

  /* ---------- La scène : sa taille suit la place laissée par le texte et la barre ---------- */
  const vis = $(".hx-vis");
  const sc = $("[data-sc]");
  const num = (k, def) => parseFloat(getComputedStyle(vis).getPropertyValue(k)) || def;
  const ajuster = () => {
    const refW = num("--ref-w", 760);
    const refH = num("--ref-h", 840);
    const r = vis.getBoundingClientRect();
    let fit;
    if (mqDesk.matches) {
      vis.style.height = "";
      fit = Math.min(r.height / refH, r.width / refW);
      fit = Math.max(num("--fit-min", 0.5), Math.min(num("--fit-max", 1.1), fit));
    } else {
      fit = Math.max(num("--fit-min", 0.4), Math.min(num("--fit-m", 0.6), r.width / refW));
      vis.style.height = Math.round(refH * fit) + "px";
    }
    sc.style.setProperty("--fit", fit.toFixed(3));
    sc.style.setProperty("--rf", (rem() / 16).toFixed(3));
  };
  new ResizeObserver(ajuster).observe(vis);
  mqDesk.addEventListener("change", ajuster);

  /* ---------- Le pointeur : la scène se tourne doucement vers lui ---------- */
  let tx = 0;
  let ty = 0;
  let cx = 0;
  let cy = 0;
  let raf = 0;
  let vu = true;
  const pas = () => {
    raf = 0;
    cx += (tx - cx) * 0.075;
    cy += (ty - cy) * 0.075;
    sc.style.setProperty("--px", cx.toFixed(3));
    sc.style.setProperty("--py", cy.toFixed(3));
    if (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001) raf = requestAnimationFrame(pas);
  };
  const viser = (x, y) => {
    tx = x;
    ty = y;
    if (!raf) raf = requestAnimationFrame(pas);
  };
  addEventListener(
    "pointermove",
    (e) => {
      if (!vu || mqReduce.matches || !mqFine.matches || e.pointerType !== "mouse") return;
      const r = sc.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2);
      const y = (e.clientY - (r.top + r.height / 2)) / (innerHeight / 2);
      viser(clamp(x, -1, 1), clamp(y, -1, 1));
    },
    { passive: true },
  );
  d.addEventListener("pointerleave", () => viser(0, 0));
  new IntersectionObserver(([e]) => {
    vu = e.isIntersecting;
    if (!vu) viser(0, 0);
  }).observe(hx);

  /* ---------- La phrase des moyens de paiement : l'apparition de Saro, case par case ---------- */
  const liste = $(".pay-list");
  if (liste) {
    let k = 0;
    for (const pm of $$(".pm", liste)) {
      const noeuds = Array.from(pm.childNodes);
      pm.textContent = "";
      for (const n of noeuds) {
        if (n.nodeType === 3) {
          for (const morceau of n.textContent.split(/( +)/)) {
            if (!morceau) continue;
            if (/^ +$/.test(morceau)) {
              pm.append(morceau);
              continue;
            }
            const w = d.createElement("span");
            w.className = "sw";
            w.textContent = morceau;
            w.style.setProperty("--sd", (k * 0.04).toFixed(2) + "s");
            k++;
            pm.append(w);
          }
        } else {
          if (n.classList?.contains("pi")) {
            n.style.setProperty("--sd", (k * 0.04 + 0.15).toFixed(2) + "s");
            k++;
          }
          pm.append(n);
        }
      }
    }
    liste.classList.add("is-split");
    new IntersectionObserver(([e]) => liste.classList.toggle("is-in", e.isIntersecting), {
      rootMargin: "0px 0px -12% 0px",
    }).observe(liste);
  }

  /* ---------- Au chargement ---------- */
  setTheme(0, "init");
  rendre();
  surScroll();
})();

    
