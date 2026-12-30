/* Barre de création des pages intérieures (20 décembre 2026).
   La même barre que celle du haut de l'accueil (classes hx-bar, hx-cell…), sans la scène : nom, date dans le calendrier
   maison (la fenêtre #dp de l'accueil), prix vérifié comme sur l'accueil et d'au moins 1 € s'il n'est pas nul (un billet
   payant coûte au moins 1 €, RG-TKT-01 ; 0 est un billet gratuit), puis « Créer mon événement » mène au parcours
   (https://app.evoly.me/start, avec ce qui est tapé). Plusieurs barres sur une page restent d'accord entre elles.
   Chaque changement envoie l'événement « gbar:change » au document : { nom, date, prix } (prix en centimes, ou null),
   pour les pages qui montrent un aperçu ou un calcul en direct. Dans la maquette, comme sur l'accueil, « Créer mon
   événement » (de la barre, de la barre du site ou de l'appel final) mène à la maquette du parcours de création avec ce
   qui est tapé ; en ligne, le formulaire va à https://app.evoly.me/start. Le calendrier se pilote au clavier comme celui de
   l'accueil (modèle de l'APG) ; seul le clavier fait paraître un anneau autour de la case active. */
(() => {
  "use strict";
  const d = document;
  const root = d.documentElement;
  const barres = Array.from(d.querySelectorAll("form[data-gbar]"));
  if (!barres.length) return;
  const $ = (s, el = d) => el.querySelector(s);
  const $$ = (s, el = d) => Array.from(el.querySelectorAll(s));
  const mqTel = matchMedia("(max-width: 47.99em)");
  const nbsp = "\u00a0";
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  addEventListener("keydown", (e) => e.key === "Tab" && (root.dataset.kbd = ""), true);
  addEventListener("pointerdown", () => delete root.dataset.kbd, true);

  const prixNet = (v) => v.replace(/\s|€|euros?/gi, "");
  const prixFormat = (v) => /^\d+([.,]\d{1,2})?$/.test(prixNet(v));
  const cents = (v) => Math.round(parseFloat(prixNet(v).replace(",", ".")) * 100);
  const prixOk = (v) => prixFormat(v) && (cents(v) === 0 || cents(v) >= 100);
  const MSG_FORMAT = "Le prix s’écrit en chiffres, par exemple 12 ou 12,50.";
  const MSG_MIN = "Un billet payant coûte au moins 1\u00a0€.";
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const lire = (v) => {
    const [y, m, j] = v.split("-").map(Number);
    return new Date(y, m - 1, j, 12);
  };
  const fmt = (x, o) => x.toLocaleDateString("fr-BE", o);
  const fmtLong = (x) => cap(fmt(x, { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
  const fmtBarre = (x) => fmt(x, { day: "numeric", month: "long", year: "numeric" });
  const fmtCourt = (x) => fmt(x, { day: "numeric", month: "short", year: "numeric" });

  const champs = (form) => ({
    form,
    nom: $('[name="evenement"]', form),
    date: $('input[name="date"]', form),
    prix: $('[name="prix"]', form),
    dateBtn: $("[data-date-btn]", form),
    dateV: $(".hx-date-v", form),
    err: $(".hx-err", form),
  });
  const F = barres.map(champs);
  /* Le champ ne cite son message que quand il s'affiche : un message caché, cité, serait lu comme une description */
  for (const f of F) f.prix.removeAttribute("aria-describedby");
  /* L'exemple de la case Date, en gris tant qu'aucune date n'est choisie (comme sur l'accueil) */
  /* La date d'exemple : celle de l'événement du téléphone de la page (data-ex, AAAA-MM-JJ), sinon le Concert acoustique */
  const EX = (() => {
    const [a, m, j] = (barres[0].dataset.ex || "2027-10-09").split("-").map(Number);
    return new Date(a, m - 1, j, 12);
  })();

  const valeurs = () => {
    const f = F[0];
    const p = prixNet(f.prix.value);
    return { nom: f.nom.value.trim(), date: f.date.value, prix: p !== "" && prixOk(p) ? cents(p) : null };
  };
  const annoncer = () => d.dispatchEvent(new CustomEvent("gbar:change", { detail: valeurs() }));

  const montrerErreur = (oui, champ) => {
    /* Le message dit ce qui ne va pas : l'écriture du prix, ou un prix payant sous 1 € */
    const msg = champ && prixFormat(champ.value) ? MSG_MIN : MSG_FORMAT;
    for (const f of F) {
      f.err.hidden = !oui || f.prix !== champ;
      if (oui && f.err.lastChild && f.err.lastChild.nodeType === 3) f.err.lastChild.textContent = msg;
      if (oui) f.prix.setAttribute("aria-invalid", "true");
      else f.prix.removeAttribute("aria-invalid");
      if (oui && f.prix === champ) f.prix.setAttribute("aria-describedby", f.err.id);
      else f.prix.removeAttribute("aria-describedby");
    }
  };

  const rendreDate = () => {
    const v = F[0].date.value;
    for (const f of F) {
      f.date.value = v;
      const x = v ? lire(v) : null;
      /* Le mois s'abrège quand la case est trop étroite, pour la date choisie comme pour l'exemple */
      f.dateV.textContent = fmtBarre(x || EX);
      if (f.dateV.scrollWidth > f.dateV.clientWidth + 1) f.dateV.textContent = fmtCourt(x || EX);
      f.dateV.classList.toggle("is-ph", !v);
      f.dateBtn.setAttribute("aria-label", x ? `Date : ${fmtLong(x)}` : "Date : aucune, choisir une date");
    }
  };

  for (const f of F) {
    for (const k of ["nom", "prix"]) {
      f[k].addEventListener("input", () => {
        for (const g of F) if (g !== f) g[k].value = f[k].value;
        if (k === "prix" && (prixNet(f.prix.value) === "" || prixOk(f.prix.value))) montrerErreur(false);
        annoncer();
      });
    }
    f.prix.addEventListener("blur", () => {
      const v = f.prix.value;
      montrerErreur(prixNet(v) !== "" && !prixOk(v), f.prix);
    });
    f.form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (prixNet(f.prix.value) !== "" && !prixOk(f.prix.value)) {
        montrerErreur(true, f.prix);
        f.prix.focus();
        return;
      }
      partir(f);
    });
  }

  /* ---------- Vers la maquette du parcours de création, comme depuis l'accueil (même adresse, mêmes classes de
     départ : la page s'efface, sauf sous « mouvement réduit ») ; ce qui est tapé reste pour le retour arrière ---------- */
  const CIBLE = "creation-rapide-tour-2-1.html";
  const CLE = "evoly-barre";
  let parti = false;
  function partir(f) {
    if (parti) return;
    const g = { evenement: f.nom.value.trim(), date: f.date.value, prix: f.prix.value.trim() };
    try {
      sessionStorage.setItem(CLE, JSON.stringify({ ...g, couleur: "" }));
    } catch {}
    const u = new URL(CIBLE, location.href);
    for (const n of ["evenement", "date", "prix"]) if (g[n]) u.searchParams.set(n, g[n]);
    u.searchParams.set("depuis", "accueil");
    /* La campagne de l'arrivée suit (utm_*, clic sur une annonce) : l'accord aux cookies vient parfois à la page
       suivante, qui sans elle ne saurait plus d'où vient la visite */
    for (const [k, v] of new URLSearchParams(location.search))
      if (/^(utm_[a-z]+|gclid|gbraid|wbraid)$/.test(k)) u.searchParams.set(k, v);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return location.assign(u.href);
    parti = true;
    root.classList.add("hx-part", "hx-part-tout");
    setTimeout(() => location.assign(u.href), 240);
  }
  addEventListener("pageshow", () => {
    parti = false;
    root.classList.remove("hx-part", "hx-part-tout");
  });
  /* Les autres « Créer mon événement » (barre du site, menu, appel final) emportent ce qui est tapé : la barre visible
     contrôle d'abord le prix, comme pour son propre bouton */
  addEventListener(
    "click",
    (e) => {
      const a = e.target.closest?.('a[href="https://app.evoly.me/start"]');
      if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      const f = F.find((g) => g.form.getClientRects().length && !g.form.closest("[inert]")) || F[0];
      f.form.requestSubmit();
    },
    true,
  );
  /* Retour arrière, page rechargée : la barre retrouve ce qui y était tapé */
  try {
    const nav = (performance.getEntriesByType("navigation")[0] || {}).type;
    const g = nav === "back_forward" ? JSON.parse(sessionStorage.getItem(CLE) || "null") : null;
    if (g && !F[0].nom.value && !F[0].prix.value) {
      for (const f of F) {
        f.nom.value = g.evenement || "";
        f.prix.value = g.prix || "";
        f.date.value = g.date || "";
      }
      rendreDate();
      setTimeout(annoncer);
    }
  } catch {}

  /* ---------- Placer une fenêtre contre son déclencheur, en restant dans l'écran ---------- */
  const placer = (pop, ancre) => {
    const a = ancre.getBoundingClientRect();
    const m = 12;
    const g = 10;
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    const enBas = a.bottom + g + h <= innerHeight - m;
    const enHaut = a.top - g - h >= m;
    const haut = !enBas && enHaut;
    pop.style.left = clamp(a.left, m, innerWidth - w - m) + "px";
    pop.style.top = clamp(haut ? a.top - g - h : a.bottom + g, m, innerHeight - h - m) + "px";
  };

  /* ---------- Le calendrier de l'accueil : un mois à la fois, des flèches, une rangée de mois ---------- */
  const dp = $("#dp");
  if (!dp) return;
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
  if (!dpMois.children.length)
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
    if (k <= 0 && d.activeElement === prevB) nextB.focus();
    if (k >= NBM - 1 && d.activeElement === nextB) prevB.focus();
    prevB.disabled = k <= 0;
    nextB.disabled = k >= NBM - 1;
    $$(".dp-m", dpMois).forEach((b) => {
      const on = Number(b.dataset.k) === k;
      b.setAttribute("aria-pressed", String(on));
      b.tabIndex = on ? 0 : -1;
    });
    const choisi = F[0].date.value;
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
    placer(dp, dpBtn.closest(".hx-cell") || dpBtn);
  };
  const ouvrirDp = (btn) => {
    dpBtn = btn;
    const v = F[0].date.value;
    /* sans date choisie, le mois en cours : la date d'exemple est trop loin pour servir de départ */
    foc = v ? lire(v) : new Date(auj);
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
    F[0].date.value = iso(x);
    rendreDate();
    annoncer();
    fermerDp(true);
  };
  for (const f of F) f.dateBtn.addEventListener("click", () => ouvrirDp(f.dateBtn));
  /* Un bouton posé plus bas dans la page ouvre le même calendrier (guides : la date dont partent les démarches) */
  for (const b of $$("[data-date-ouvre]")) b.addEventListener("click", () => ouvrirDp(b));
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
  $("[data-dp-clear]", dp).addEventListener("click", () => {
    F[0].date.value = "";
    rendreDate();
    annoncer();
    fermerDp(true);
  });
  $("[data-dp-close]", dp).addEventListener("click", () => fermerDp(true));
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
  addEventListener("resize", placerDp);
  let rq = 0;
  addEventListener("resize", () => {
    cancelAnimationFrame(rq);
    rq = requestAnimationFrame(rendreDate);
  });
  addEventListener("scroll", placerDp, { passive: true });
  rendreDate();
  /* Les polices changent la largeur de la date : le mois s'abrège encore si elle ne tient plus, une fois chaque police
     chargée */
  document.fonts?.ready.then(rendreDate);
  document.fonts?.addEventListener("loadingdone", rendreDate);
})();
