/* Création rapide (evoly.me/start) : le parcours de la maquette validée le 20 décembre 2026
   (dans UIUX, le parcours 2 du deuxième tour), branché sur l'app (app.evoly.me).
   Ce qui vient de la barre de la page d'accueil (nom, date, prix, couleur) est lu dans l'adresse ; une question à la
   fois (l'heure, le lieu, chacun avec « Plus tard ») ; un compte sans mot de passe (un code par e-mail, Google,
   One Tap ou Apple) ; l'événement créé en brouillon ; ce qui reste avant de publier ; la publication, avant Mollie, et
   le partage. Les appels vont à l'app (`/api/auth/*`, `/api/start/*`), même site, autre origine : le cookie de
   session reste celui d'app.evoly.me (RG-AUTH-10). Le calendrier et le placement des fenêtres sont ceux de la page
   d'accueil, repris tels quels. Jamais de case cochée d'office ni de fausse urgence (docs/DECISIONS.md, 19 décembre). */
(() => {
  "use strict";
  const d = document;
  const root = d.documentElement;
  const conf = JSON.parse(d.getElementById("pf-conf").textContent);
  const APP = conf.app;
  const BASE = conf.base;
  const $ = (s, el = d) => el.querySelector(s);
  const $$ = (s, el = d) => Array.from(el.querySelectorAll(s));
  const nbsp = "\u00a0";
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mqTel = matchMedia("(max-width: 47.99em)");
  const mqReduce = matchMedia("(prefers-reduced-motion: reduce)");
  const echapper = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  /* Au clavier seulement, un anneau ; jamais de contour au clic */
  addEventListener("keydown", (e) => e.key === "Tab" && (root.dataset.kbd = ""), true);
  addEventListener("pointerdown", () => delete root.dataset.kbd, true);

  /* ---------- Codes QR décoratifs (le billet de l'aperçu) : le même dessin que ceux de la page d'accueil ---------- */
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
  $$("svg[data-qr]").forEach(qr);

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

  /* ---------- Les appels à l'app : JSON, avec le cookie d'app.evoly.me et la langue de la page ---------- */
  class Panne extends Error {}
  const appel = async (chemin, corps, methode) => {
    let r;
    try {
      r = await fetch(APP + chemin, {
        method: methode || (corps === undefined ? "GET" : "POST"),
        credentials: "include",
        headers: Object.assign(
          { "x-evoly-locale": conf.langue },
          corps === undefined ? {} : { "content-type": "application/json" },
        ),
        body: corps === undefined ? undefined : JSON.stringify(corps),
      });
    } catch {
      throw new Panne();
    }
    let data = {};
    try {
      data = (await r.json()) || {};
    } catch {}
    if (r.status >= 500) throw new Panne();
    return { ok: r.ok, status: r.status, data, code: data.error || data.code || "" };
  };
  const PANNE = "La connexion avec Evoly a échoué. Vérifiez votre connexion internet, puis réessayez.";
  const TROP = "Trop de demandes en peu de temps. Réessayez dans quelques minutes.";

  /* Le fuseau de l'appareil : l'heure du rappel (RG-ONB-07), le pays de l'organisation (RG-ONB-09) et celui des lieux
     proposés d'abord (RG-EVT-16) */
  const fuseau = () => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
    } catch {
      return undefined;
    }
  };

  /* ---------- Le brouillon : tant que l'événement n'est pas créé, ce qui est saisi reste sur cet appareil sept
     jours. La page d'accueil propose de le reprendre, ou de le supprimer d'une touche. ---------- */
  const BROUILLON = "evoly-brouillon";
  const SEPT_JOURS = 7 * 24 * 3600 * 1000;
  const lireBrouillon = () => {
    try {
      const b = JSON.parse(localStorage.getItem(BROUILLON) || "null");
      if (b && typeof b.nom === "string" && Date.now() - b.t < SEPT_JOURS) return b;
      localStorage.removeItem(BROUILLON);
    } catch {}
    return null;
  };
  const oublierBrouillon = () => {
    try {
      localStorage.removeItem(BROUILLON);
    } catch {}
  };
  /* Le brouillon est lu avant que la page n'écrive quoi que ce soit ; elle n'écrit le sien qu'une fois chargée (sinon
     le premier dessin effacerait l'heure et le lieu à reprendre). Il est repris s'il porte le nom et la date de
     l'adresse : par « Reprendre » sur l'accueil, en rechargeant la page, en revenant de Google ou d'Apple, ou en
     retapant le même événement. */
  const brouillon0 = lireBrouillon();
  let brouillonPret = false;

  /* ---------- L'état : ce que la barre a envoyé (/start/?evenement=…&date=…&prix=…&couleur=…) ---------- */
  /* depuis=accueil, sc (la place de l'iPhone), t (son inclinaison) et sp (la place du billet) servent à l'arrivée
     animée ; depuis=accueil seul (la page Fonctionnalités, ou la barre vide) : l'arrivée vide. retour=google ou
     retour=apple : la page revient de la connexion, le compte est là. */
  const Q = new URLSearchParams(location.search);
  const qNom = (Q.get("evenement") || "").trim().slice(0, 80);
  const qDate = /^\d{4}-\d{2}-\d{2}$/.test(Q.get("date") || "") ? Q.get("date") : "";
  const qPrix = (Q.get("prix") || "").trim().slice(0, 9);
  const prixNet = (v) => v.replace(/\s|€|euros?/gi, "");
  const prixOk = (v) => /^\d+([.,]\d{1,2})?$/.test(prixNet(v));
  const cents = (v) => Math.round(parseFloat(prixNet(v).replace(",", ".")) * 100);
  /* RG-TKT-01 : un billet payant coûte au moins 1 € ; 0 est un billet gratuit */
  const prixValide = (v) => prixOk(v) && (cents(v) === 0 || cents(v) >= 100);
  const vide = qNom.length < 2 || !qDate;
  const retour = ["google", "apple"].includes(Q.get("retour")) ? Q.get("retour") : "";
  let etapesPretes = false;
  /* Ce qui est tapé dans la barre reste, même incomplet (comme dans la maquette) : sans date, le nom, la date et le
     prix s'ouvrent en tête, déjà remplis ; un prix hors des règles n'y reste que là, où il se corrige */
  const S = {
    nom: qNom,
    date: qDate,
    prix: vide ? (prixOk(qPrix) ? qPrix : "") : prixValide(qPrix) ? qPrix : "",
    /* Les questions passées (Continuer, une réponse ou « Plus tard ») */
    passes: new Set(),
    retenue: false,
    heure: "",
    lieu: null,
    org: "",
    orgOk: false,
    email: "",
    via: "",
    moi: null,
    adresse: "",
    cree: false,
    publie: false,
    enCreation: false,
    connexion: false,
    vente: false,
    evt: null,
    orga: null,
    restants: [],
  };
  const faits = new Set();
  /* Un double clic juste après un changement d'écran (question, vue du compte, liste « Avant de publier ») : son second
     clic tomberait sur ce qui vient de prendre la place (« Plus tard » de la question suivante, une heure…). Il est
     ignoré, et le focus reste où il est. Un clic simple, même rapide, et le clavier ne sont jamais concernés. */
  let calme = 0;
  const calmer = () => (calme = performance.now() + 500);
  const bloque = (e) => e.detail >= 2 && performance.now() < calme;
  d.addEventListener("mousedown", (e) => bloque(e) && e.preventDefault(), true);
  for (const type of ["click", "dblclick"])
    d.addEventListener(
      type,
      (e) => {
        if (!bloque(e)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
      },
      true,
    );

  /* ---------- Les mots et les nombres : ceux de la page d'accueil (sources/scripts/commun.js, EVF) ----------
     Le français tel que l'écrit la maquette ; les autres langues par Intl, l'heure à la façon du pays. « fr-BE »
     devient la langue de la page à la construction (plan.py, LOCALES). */
  const FR = conf.langue === "fr";
  const eur = (c) =>
    FR
      ? (c / 100).toLocaleString("fr-BE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + nbsp + "€"
      : new Intl.NumberFormat("fr-BE", { style: "currency", currency: "EUR", minimumFractionDigits: 2 }).format(c / 100);
  const HEURES = {
    en: (h, m) => `${h % 12 || 12}${m ? ":" + m : ""}${nbsp}${h < 12 ? "am" : "pm"}`,
    nl: (h, m) => `${h}${m ? ":" + m : ""}${nbsp}uur`,
    de: (h, m) => `${h}${m ? ":" + m : ""}${nbsp}Uhr`,
    es: (h, m) => `${h}:${m || "00"}`,
    it: (h, m) => `${h}:${m || "00"}`,
    pt: (h, m) => `${h}h${m}`,
  };
  /* RG-FEE-01 : 0,49 € + 3 % du prix, plafonnés à 1,49 € ; rien sur un billet gratuit (RG-FEE-03) */
  const frais = (c) => (c > 0 ? Math.min(149, Math.floor((4900 + c * 3 + 50) / 100)) : 0);
  const slug = (s) =>
    s
      .toLowerCase()
      .replace(/œ/g, "oe")
      .replace(/æ/g, "ae")
      .replace(/ß/g, "ss")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+/, "")
      .slice(0, 40)
      .replace(/-+$/, "");
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const norm = (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  const lire = (v) => {
    const [y, m, j] = v.split("-").map(Number);
    return new Date(y, m - 1, j, 12);
  };
  const fmt = (x, o) => x.toLocaleDateString("fr-BE", o);
  const fmtLong = (x) => cap(fmt(x, { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
  const fmtBarre = (x) => fmt(x, { day: "numeric", month: "long", year: "numeric" });
  /* La date courte d'un billet (« Sam. 9 janv. ») ; en portugais, Intl écrit « sábado, 9/01 » : « sáb., 9 jan. » */
  const court = (x) =>
    conf.langue === "pt"
      ? `${fmt(x, { weekday: "long" }).slice(0, 3)}., ${x.getDate()} ${fmt(x, { month: "short" })}`
      : fmt(x, { weekday: "short", day: "numeric", month: "short" });
  /* Dans le bouton de date : la date courte, sur une ligne (« sam. 9 janv. 2027 ») */
  const fmtCourt = (x) =>
    conf.langue === "pt"
      ? `${court(x)} ${x.getFullYear()}`
      : fmt(x, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const fmtHeure = (h) => {
    const [hh, mm] = h.split(":");
    const m = mm && mm !== "00" ? mm : "";
    if (HEURES[conf.langue]) return HEURES[conf.langue](Number(hh), m);
    return new Date(2000, 0, 1, Number(hh), Number(mm)).toLocaleTimeString("fr-BE", {
      hour: "numeric",
      minute: m ? "2-digit" : undefined,
    });
  };
  /* Une date dans une phrase : « samedi 9 janvier 2027 », « Saturday 9 January 2027 » (la majuscule de la langue) */
  const fmtPhrase = (x) => fmt(x, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const p = () => (S.prix && prixOk(S.prix) ? cents(S.prix) : 0);
  /* Venu de la barre sans prix, le prix reste à fixer (sa question, ou « Plus tard ») : jamais de billets gratuits par
     défaut. Arrivée vide : le champ du prix dit « Vide : billets gratuits ». */
  const prixConnu = () => !!S.prix && prixOk(S.prix);
  const aFixer = () => (S.cree ? S.restants.includes("NO_TICKET_TYPE") : !vide && !prixConnu());
  const adresse = () => S.adresse || (slug(S.nom.trim()) || "votre-evenement") + "." + BASE;

  /* ---------- La couleur choisie sur l'aperçu de la page d'accueil ---------- */
  const lum = (hex) => {
    const c = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255);
    const l = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
  };
  const contraste = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  let iCouleur = 0;
  const couleur = (i) => {
    const t = conf.themes[i] || conf.themes[0];
    const L = lum(t.c);
    const ink = contraste(L, 1) >= contraste(L, lum("#121216")) ? "#ffffff" : "#121216";
    for (const [k, v] of [
      ["--c", t.c],
      ["--c-ink", ink],
      ["--c-glow", t.glow],
      ["--c-from", t.from],
      ["--c-to", t.to],
      ["--c-voile", ink === "#ffffff" ? "transparent" : "rgb(18 18 22 / 0.34)"],
    ])
      root.style.setProperty(k, v);
  };
  if (Q.get("couleur")) {
    const i = conf.themes.findIndex((x) => x.c.toLowerCase() === Q.get("couleur").toLowerCase());
    if (i >= 0) iCouleur = i;
  }
  couleur(iCouleur);
  function garderBrouillon() {
    if (!brouillonPret || S.cree || S.enCreation || S.nom.trim().length < 2) return;
    try {
      localStorage.setItem(
        BROUILLON,
        JSON.stringify({
          nom: S.nom.trim(),
          date: S.date,
          prix: S.prix,
          couleur: (conf.themes[iCouleur] || conf.themes[0]).c,
          heure: S.heure,
          lieu: S.lieu,
          passes: [...S.passes],
          t: Date.now(),
        }),
      );
    } catch {}
  }

  /* ---------- Tout ce qui montre l'événement : l'iPhone, le billet, les rappels, l'espace organisateur ---------- */
  const set = (k, v) => $$(`[data-o="${k}"]`).forEach((el) => (el.textContent = v));
  /* le nom et la ville, une seule fois quand ils sont pareils (« Mouscron - Moeskroen » pour les deux) */
  const lieuCourt = (l) => [...new Set([l.name, l.city].filter(Boolean))].join(", ");
  const lieuLong = (l) => [l.addressLine1, [l.postalCode, l.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const peindre = () => {
    const nom = S.nom.trim();
    const x = S.date ? lire(S.date) : null;
    const c = p();
    const h = S.heure ? fmtHeure(S.heure) : "";
    set("cover", nom || "Votre événement");
    set("nom", nom || "Votre événement");
    set("dateLong", x ? fmtLong(x) : "Date à choisir");
    set("dateCourte", x ? fmtBarre(x) : "date à choisir");
    set("heure", h ? ", " + h : "");
    set("jour", x ? fmt(x, { day: "numeric" }) : "?");
    set("mois", x ? fmt(x, { month: "short" }) : "");
    set("datePass", x ? cap(court(x)) + (h ? ", " + h : "") : "À choisir");
    const sansPrix = aFixer() ? "Prix à fixer" : "Gratuit";
    set("prix", c ? eur(c) : sansPrix);
    set("prixPass", c ? eur(c) : aFixer() ? "À fixer" : "Gratuit");
    set("total", c ? eur(2 * (c + frais(c))) : sansPrix);
    set("totalK", c ? "2 billets, frais de service compris" : "2 billets");
    set("lieu", S.lieu ? lieuCourt(S.lieu) : "Lieu à choisir");
    set("ville", S.lieu ? S.lieu.city || S.lieu.name : "À choisir");
    set("org", S.org.trim() || "Votre organisation");
    set("orgIni", (S.org.trim() || "?").charAt(0).toUpperCase());
    const url = adresse();
    set("url", url);
    $$("[data-url-champ]").forEach((i) => (i.value = url));
    set("quand", [x ? fmtLong(x) : "", h].filter(Boolean).join(", "));
    set("email", S.email);
    majEtapes();
    legendes();
    garderBrouillon();
  };
  /* Deux légendes prêtes à coller, tirées de ce qui est saisi (jamais « en vente » : pour des billets payants, la
     vente s'ouvre avec Mollie) */
  const jourMois = (x) => fmt(x, { day: "numeric", month: "long" });
  function legendes() {
    const nom = S.nom.trim() || "Votre événement";
    const x = S.date ? lire(S.date) : null;
    const h = S.heure ? fmtHeure(S.heure) : "";
    const url = adresse();
    const quand = x ? fmtPhrase(x) + (h ? ", " + h : "") : "";
    const ou = S.lieu ? lieuCourt(S.lieu) : "";
    const l1 = $('[data-legende="1"]');
    if (l1) l1.textContent = [nom, quand, ou].filter(Boolean).join(" · ") + `. Infos et billets${nbsp}: ${url}`;
    const l2 = $('[data-legende="2"]');
    if (l2) l2.textContent = x ? `${nom}, le ${jourMois(x)}. Tout est sur ${url}` : `${nom}. Tout est sur ${url}`;
  }

  /* ---------- La scène : sa taille suit la place de la colonne ---------- */
  const ajuster = () => {
    $$(".pf-vis-wrap .hx-vis").forEach((v) => {
      const sc = $(".sc", v);
      const f = Math.min(v.clientWidth / 760, v.clientHeight / 820);
      if (f > 0) sc.style.setProperty("--fit", clamp(f, 0.3, 0.78).toFixed(4));
    });
  };
  new ResizeObserver(ajuster).observe(d.body);
  /* Le bas de l'espace au téléphone, ses onglets et la rangée « Aperçu », « Publier », qui grandit quand elle dit ce qui
     manque : la fin de la page et le bandeau des cookies se posent au-dessus (start.css, suivi.css) */
  const bas = $(".pf-bas");
  new ResizeObserver(() => root.style.setProperty("--pf-bas", bas.offsetHeight + "px")).observe(bas);

  /* ---------- Le calendrier de la page d'accueil, branché sur la date du parcours ---------- */
  const A = { date: d.getElementById("pf-date-v") || d.createElement("input") };
  const rendre = () => {
    S.date = A.date.value;
    effacerErreur("date");
    $$("[data-date-btn]").forEach((b) => {
      const v = $(".pf-date-v", b);
      if (!v) return;
      v.textContent = S.date ? fmtCourt(lire(S.date)) : "Choisir une date";
      v.classList.toggle("is-ph", !S.date);
    });
    peindre();
  };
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
  addEventListener("resize", placerDp);
  const ouvrirDp = (btn) => {
    dpBtn = btn;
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
    A.date.value = iso(x);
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
    A.date.value = "";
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

  /* ---------- Les erreurs : sous le champ, avec un pictogramme, et le focus y va ---------- */
  const erreur = (cle, texte, dans = d) => {
    const zone = $(`[data-err="${cle}"]`, dans);
    if (!zone) return null;
    zone.hidden = false;
    $("span", zone).textContent = texte;
    const champ = $(`[data-champ="${cle}"]`, dans);
    champ?.setAttribute("aria-invalid", "true");
    return champ;
  };
  const effacerErreur = (cle) => {
    $$(`[data-err="${cle}"]`).forEach((zone) => (zone.hidden = true));
    $$(`[data-champ="${cle}"]`).forEach((c) => c.removeAttribute("aria-invalid"));
  };
  const MANQUE = {
    nom: "Donnez un nom à votre événement.",
    date: "Choisissez la date de votre événement.",
    heure: "Choisissez l’heure de début.",
    lieu: "Choisissez le lieu dans la liste.",
    org: "Écrivez le nom de votre organisation.",
    prix: "Le prix s’écrit en chiffres, par exemple 12 ou 12,50.",
    prixMin: "Un billet payant coûte au moins 1\u00a0€.",
  };
  const prixErreur = (v) => (!prixOk(v) ? MANQUE.prix : !prixValide(v) ? MANQUE.prixMin : "");
  /* Ce qui manque encore : dans l'ordre de la page */
  const manque = (cles) =>
    cles.filter((k) =>
      k === "nom"
        ? S.nom.trim().length < 2
        : k === "org"
          ? S.org.trim().length < 2
          : k === "prix"
            ? S.prix.trim() !== "" && !prixValide(S.prix)
            : !S[k],
    );
  const valider = (cles) => {
    const m = manque(cles);
    m.forEach((k) => erreur(k, k === "prix" ? prixErreur(S.prix) : MANQUE[k]));
    if (m.length) {
      const champ = $(`.pf-step:not([hidden]) [data-champ="${m[0]}"]`) || $(`[data-champ="${m[0]}"]`);
      champ?.focus();
      champ?.scrollIntoView({ block: "center", behavior: mqReduce.matches ? "instant" : "smooth" });
    }
    return m.length === 0;
  };
  /* L'heure et le lieu ont « Plus tard », l'organisation se nomme après le compte : seuls le nom et la date sont
     demandés (l'événement n'existe pas sans eux) */
  const requis = () => ["nom", "date"];

  /* ---------- L'essentiel (si rien n'a été tapé dans la barre) : nom, date, prix ---------- */
  $$('[data-champ="nom"]').forEach((i) => {
    i.value = S.nom;
    i.addEventListener("input", () => {
      S.nom = i.value;
      S.adresse = "";
      effacerErreur("nom");
      peindre();
    });
  });
  $$('[data-champ="prix"]').forEach((i) => {
    i.value = S.prix;
    i.addEventListener("input", () => {
      S.prix = i.value;
      effacerErreur("prix");
      peindre();
    });
  });

  /* ---------- L'heure : des puces ; « Autre heure » ouvre un champ ---------- */
  const marquerHeure = (v) =>
    $$("[data-chips='heure']").forEach((g) => {
      const chips = $$(".chip", g);
      const connue = chips.some((c) => c.dataset.v === v);
      chips.forEach((c) => c.setAttribute("aria-pressed", String(v ? (connue ? c.dataset.v === v : c.dataset.v === "autre") : false)));
      const autre = $(".pf-autre", g.parentElement);
      if (autre && v && !connue) {
        autre.hidden = false;
        const i = $("input", autre);
        if (i) i.value = v;
      }
    });
  const choisirHeure = (v, groupe) => {
    S.heure = v;
    marquerHeure(v);
    effacerErreur("heure");
    peindre();
    fini("heure", groupe, { heure: v });
  };
  $$("[data-chips='heure']").forEach((g) => {
    const autre = $(".pf-autre", g.parentElement);
    const champ = autre && $("input", autre);
    $$(".chip", g).forEach((c) =>
      c.addEventListener("click", () => {
        if (c.dataset.v === "autre") {
          $$(".chip", g).forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
          autre.hidden = false;
          champ.focus();
          return;
        }
        if (autre) autre.hidden = true;
        choisirHeure(c.dataset.v, g);
      }),
    );
    champ?.addEventListener("change", () => {
      if (!/^\d{2}:\d{2}$/.test(champ.value)) return;
      choisirHeure(champ.value, g);
    });
  });

  /* ---------- Le prix (barre sans prix) : des puces ; « Autre prix » ouvre un champ ; « Gratuit » en dernier ---------- */
  const PRESETS = ["5", "10", "15", "20", "0"];
  const choisirPrix = (v, groupe) => {
    S.prix = v;
    $$("[data-chips='prix']").forEach((g) =>
      $$(".chip", g).forEach((c) =>
        c.setAttribute("aria-pressed", String(PRESETS.includes(v) ? c.dataset.v === v : c.dataset.v === "autre")),
      ),
    );
    peindre();
    fini("prix", groupe, { prixCentimes: cents(v) });
  };
  $$("[data-chips='prix']").forEach((g) => {
    const form = $("[data-prix-form]", g.parentElement);
    const champ = form && $("input", form);
    const zone = form && $(".field-err", form);
    const effacer = () => {
      if (zone) zone.hidden = true;
      champ?.removeAttribute("aria-invalid");
    };
    $$(".chip", g).forEach((c) =>
      c.addEventListener("click", () => {
        if (c.dataset.v === "autre") {
          $$(".chip", g).forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
          form.hidden = false;
          champ.focus();
          return;
        }
        if (form) form.hidden = true;
        effacer();
        choisirPrix(c.dataset.v, g);
      }),
    );
    champ?.addEventListener("input", effacer);
    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = champ.value.trim();
      const err = prixErreur(v);
      if (err) {
        $("span", zone).textContent = err;
        zone.hidden = false;
        champ.setAttribute("aria-invalid", "true");
        champ.focus();
        return;
      }
      choisirPrix(prixNet(v), g);
    });
  });

  /* ---------- Le lieu : une recherche dans les lieux et les adresses (ceux de l'app), la ville vient avec ---------- */
  /* Au téléphone, le clavier prend la moitié de l'écran. Quand la liste en dépasse, la page défile une fois : le champ
     vient en haut, sous l'en-tête s'il y est encore, et la suite est à la personne. La liste ne défile en elle-même qu'en
     dernier recours (un écran très court). Tout se compte depuis le haut de la partie visible : sur iPhone, les rectangles
     en partent déjà et c'est elle qui bouge d'abord, sans l'en-tête ; ailleurs, la page défile dessous. Sur un ordinateur,
     rien ne bouge. */
  const ecran = window.visualViewport;
  const mqDoigt = matchMedia("(pointer: coarse)");
  const iphone = CSS.supports("-webkit-touch-callout", "none");
  // Ce que la page montre au plus bas de son défilement, clavier ouvert : sur iPhone, la partie visible seule ; ailleurs,
  // tout l'écran, dont le clavier cache le bas
  const pleinEcran = () => (iphone ? ecran.height : innerHeight);
  let reserve = null; // la place ajoutée au bas d'une page courte, rendue dès qu'elle n'est plus à l'écran
  const rendreLaPlace = () => {
    if (!reserve || $(".pf-list:not([hidden])")) return;
    const fin = d.body.getBoundingClientRect().bottom + scrollY;
    if (scrollY > Math.max(0, fin - pleinEcran()) + 1) return;
    reserve.remove();
    reserve = null;
  };
  addEventListener("scroll", rendreLaPlace, { passive: true });
  const degager = (champ, liste) => {
    liste.style.maxHeight = "";
    if (!ecran || !mqDoigt.matches) return;
    const marge = 8;
    const { pageTop, offsetTop, height } = ecran;
    const haut = (el) => el.getBoundingClientRect().top + scrollY - pageTop;
    const tete = $(".pf-top");
    const colle = getComputedStyle(tete).position === "sticky";
    const carte = $(".ck:not(.ck-flux, .ck-ecart, .ck-part)"); // la question des cookies, posée en bas
    // De combien la partie visible bouge dans la page quand on la fait défiler de `dy` : ce qui est collé en sort d'autant
    const glisse = (dy) =>
      iphone ? clamp(offsetTop + dy, 0, Math.max(0, root.clientHeight - height)) - offsetTop : 0;
    const dessus = (dy) => (colle ? Math.max(0, haut(tete) + tete.offsetHeight - glisse(dy)) : 0);
    const dessous = (dy) => (carte ? Math.min(height, haut(carte) - glisse(dy)) : height);
    const y = haut(champ);
    const debut = haut(liste);
    const h = liste.offsetHeight;
    if (y >= dessus(0) && debut + h <= dessous(0)) return; // tout se voit : rien ne bouge
    let dy = y - marge;
    dy -= dessus(dy);
    const libre = dessous(dy) - (debut - dy) - marge;
    if (h > libre) liste.style.maxHeight = Math.max(libre, 52) + "px"; // un lieu au moins
    const fin = scrollY + dy + pleinEcran();
    if (fin > root.scrollHeight) {
      if (!reserve) {
        reserve = d.body.appendChild(d.createElement("div"));
        reserve.style.cssText = "position: absolute; left: 0; width: 1px; height: 1px; pointer-events: none";
      }
      reserve.style.top = Math.ceil(fin) - 1 + "px";
    }
    scrollTo({ top: scrollY + dy, behavior: mqReduce.matches ? "instant" : "smooth" });
  };

  const AUCUN_LIEU = "Aucun lieu trouvé : essayez la ville ou la rue.";
  $$("[data-combo='lieu']").forEach((box, n) => {
    const input = $("input", box);
    const liste = $(".pf-list", box);
    const note = $(".pf-picked", box.parentElement);
    let options = [];
    let connu = null; // le texte dont ces lieux sont la réponse
    let actif = -1;
    let attente = 0;
    let demande = 0;
    let hauteur = 0; // celle de la partie visible, la dernière fois que la liste y a été placée
    // Fermée, la liste ne revient pas d'elle-même : la recherche en cours est abandonnée
    const fermer = () => {
      clearTimeout(attente);
      demande++;
      liste.hidden = true;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
      actif = -1;
      rendreLaPlace();
    };
    const placerListe = () => {
      hauteur = ecran?.height ?? 0;
      degager(box, liste);
    };
    const montrer = (lieux) => {
      options = lieux;
      liste.innerHTML = options.length
        ? options
            .map(
              (l, i) =>
                `<li class="menu-item" role="option" id="pf-l${n}-${i}" aria-selected="false"><svg class="ic" aria-hidden="true"><use href="#i-pin" /></svg><span><b>${echapper(l.name)}</b><small>${echapper(lieuLong(l))}</small></span></li>`,
            )
            .join("")
        : `<li class="pf-none" role="presentation">${echapper(AUCUN_LIEU)}</li>`;
      liste.hidden = false;
      liste.scrollTop = 0;
      input.setAttribute("aria-expanded", "true");
      actif = -1;
      placerListe();
    };
    const chercher = () => {
      const q = input.value.trim();
      clearTimeout(attente);
      if (q.length < 3) return fermer();
      attente = setTimeout(async () => {
        const n0 = ++demande;
        try {
          const r = await appel(
            `/api/start/lieux?q=${encodeURIComponent(q.slice(0, 120))}&fuseau=${encodeURIComponent(fuseau() || "")}`,
          );
          if (n0 !== demande) return;
          connu = r.ok ? q : null;
          montrer(r.ok && Array.isArray(r.data.lieux) ? r.data.lieux : []);
        } catch {
          if (n0 === demande) fermer();
        }
      }, 220);
    };
    const rouvrir = () => (input.value.trim() === connu ? montrer(options) : chercher());
    const surligner = (i) => {
      const items = $$(".menu-item", liste);
      if (!items.length) return;
      actif = (i + items.length) % items.length;
      items.forEach((el, k) => el.setAttribute("aria-selected", String(k === actif)));
      input.setAttribute("aria-activedescendant", items[actif].id);
      items[actif].scrollIntoView({ block: "nearest" });
    };
    const prendre = (i) => {
      const l = options[i];
      if (!l) return;
      const lieu = {
        name: l.name,
        addressLine1: l.addressLine1 || undefined,
        postalCode: l.postalCode || undefined,
        city: l.city || undefined,
        country: l.country || undefined,
        lat: typeof l.lat === "number" ? l.lat : undefined,
        lon: typeof l.lon === "number" ? l.lon : undefined,
      };
      S.lieu = lieu;
      montrerLieu(lieu);
      fermer();
      effacerErreur("lieu");
      peindre();
      fini("lieu", box, { lieu });
    };
    input.addEventListener("input", () => {
      S.lieu = null;
      if (note) note.hidden = true;
      chercher();
      peindre();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (liste.hidden) rouvrir();
        else surligner(actif + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        surligner(actif - 1);
      } else if (e.key === "Enter" && !liste.hidden && actif >= 0) {
        e.preventDefault();
        prendre(actif);
      } else if (e.key === "Escape") fermer();
    });
    liste.addEventListener("mousedown", (e) => e.preventDefault());
    liste.addEventListener("click", (e) => {
      const li = e.target.closest(".menu-item");
      if (li) prendre($$(".menu-item", liste).indexOf(li));
    });
    // Retoucher le champ ramène la liste ; pas quand le lieu est déjà choisi
    input.addEventListener("click", () => {
      if (liste.hidden && !S.lieu) rouvrir();
    });
    // Le clavier du téléphone qui se ferme (sa coche, ou la page qu'on fait défiler) ne ferme pas la liste : le champ perd
    // le focus sans qu'un autre élément le prenne. Elle se ferme au choix, à Échap, quand un autre élément prend le focus,
    // ou au toucher à côté : le doigt levé sans avoir bougé, jamais un défilement (`pointercancel`). iPhone n'envoie pas
    // de `click` sur une zone vide.
    d.addEventListener("focusin", (e) => {
      if (!box.contains(e.target)) fermer();
    });
    let appui = null;
    d.addEventListener("pointerdown", (e) => (appui = box.contains(e.target) ? null : e));
    d.addEventListener("pointercancel", () => (appui = null));
    d.addEventListener("pointerup", (e) => {
      const bouge = appui ? Math.hypot(e.clientX - appui.clientX, e.clientY - appui.clientY) : Infinity;
      if (bouge < 10 && e.pointerId === appui.pointerId && (!liste.hidden || e.pointerType === "mouse")) fermer();
      appui = null;
    });
    // Le clavier s'ouvre ou se ferme : la liste reprend sa place si elle n'y est plus. Les barres du navigateur, qui
    // rentrent et sortent quand on fait défiler, ne comptent pas
    let pause = 0;
    ecran?.addEventListener("resize", () => {
      clearTimeout(pause);
      pause = setTimeout(() => {
        if (!liste.hidden && Math.abs(ecran.height - hauteur) > 120) placerListe();
      }, 100);
    });
  });
  function montrerLieu(l) {
    $$("[data-combo='lieu'] input").forEach((x) => (x.value = lieuCourt(l)));
    $$(".pf-picked").forEach((x) => {
      const long = lieuLong(l);
      x.hidden = !long;
      $("span", x).textContent = long;
    });
  }

  /* ---------- L'adresse de la page : celle que l'app réservera (RG-ONB-05), montrée à la question du compte ---------- */
  let adresseDemandee = "";
  const demanderAdresse = async () => {
    const nom = S.nom.trim();
    const cle = nom + "|" + S.date;
    if (nom.length < 2 || cle === adresseDemandee) return;
    adresseDemandee = cle;
    try {
      const r = await appel(`/api/start/adresse?nom=${encodeURIComponent(nom)}&annee=${(S.date || "").slice(0, 4)}`);
      if (cle !== S.nom.trim() + "|" + S.date) return;
      S.adresse = r.ok && r.data.adresse ? r.data.adresse + "." + BASE : "";
      $$(".pf-addr").forEach((x) => (x.hidden = !(r.ok && r.data.adresse)));
      peindre();
    } catch {
      adresseDemandee = "";
    }
  };

  /* ---------- Le compte : un code par e-mail, Google (bouton ou One Tap) ou Apple ---------- */
  /* Une faute de frappe dans le domaine (gmial.com, hotmial.fr…) : la correction est proposée, jamais imposée */
  const DOMAINES = [
    "gmail.com",
    "hotmail.com",
    "hotmail.fr",
    "hotmail.be",
    "outlook.com",
    "outlook.be",
    "outlook.fr",
    "live.be",
    "live.fr",
    "icloud.com",
    "yahoo.com",
    "yahoo.fr",
    "skynet.be",
    "telenet.be",
    "proximus.be",
    "orange.fr",
    "free.fr",
    "laposte.net",
  ];
  const distance = (a, b) => {
    const m = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let k = 1; k <= b.length; k++) m[0][k] = k;
    for (let i = 1; i <= a.length; i++)
      for (let k = 1; k <= b.length; k++)
        m[i][k] = Math.min(m[i - 1][k] + 1, m[i][k - 1] + 1, m[i - 1][k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1));
    return m[a.length][b.length];
  };
  const corriger = (v) => {
    const at = v.lastIndexOf("@");
    if (at < 1) return "";
    const dom = v.slice(at + 1).toLowerCase();
    if (!dom.includes(".") || DOMAINES.includes(dom)) return "";
    let mieux = "";
    let ecart = 3;
    for (const x of DOMAINES) {
      const e = distance(dom, x);
      if (e < ecart) [mieux, ecart] = [x, e];
    }
    return mieux && ecart <= 2 ? v.slice(0, at + 1) + mieux : "";
  };
  const comptes = $$("[data-compte]");
  const etat = (box, vue) => {
    $$("[data-vue]", box).forEach((el) => (el.hidden = el.dataset.vue !== vue));
    calmer();
  };
  /* Une erreur du compte : sous le choix (Google, Apple ou l'adresse), lue tout de suite */
  const erreurCompte = (box, texte) => {
    etat(box, "choix");
    const champ = erreur("email", texte, box);
    champ?.focus();
  };
  let relance = null;
  const decompte = (box) => {
    const b = $("[data-renvoyer]", box);
    let s = 30;
    clearInterval(relance);
    b.disabled = true;
    b.textContent = `Renvoyer le code (${s}${nbsp}s)`;
    relance = setInterval(() => {
      s--;
      if (s <= 0) {
        clearInterval(relance);
        b.disabled = false;
        b.textContent = "Renvoyer le code";
      } else b.textContent = `Renvoyer le code (${s}${nbsp}s)`;
    }, 1000);
  };
  /* Ce que l'app peut proposer : Google, Apple, et l'identifiant public de l'application Google pour One Tap */
  let config = null;
  const lireConfig = async () => {
    if (config) return config;
    try {
      const r = await appel("/api/start/config");
      config = r.ok ? r.data : { google: false, apple: false };
    } catch {
      config = { google: false, apple: false };
    }
    $$("[data-prov='google']").forEach((b) => (b.hidden = !config.google));
    $$("[data-prov='apple']").forEach((b) => (b.hidden = !config.apple));
    $$(".pf-social").forEach((s) => {
      s.hidden = !config.google && !config.apple;
      const or = s.parentElement && $(".or", s.parentElement);
      if (or) or.hidden = s.hidden;
    });
    return config;
  };
  /* Après la connexion : le prénom pour « Bon retour », et les organisations où ajouter l'événement */
  const lireMoi = async () => {
    const r = await appel("/api/start/moi");
    if (!r.ok) return null;
    S.moi = r.data;
    S.email = r.data.email || S.email;
    const nom = (r.data.name || "").trim();
    set("moi", nom || S.email);
    set("moiIni", (nom || S.email || "?").charAt(0).toUpperCase());
    set("prenom", nom.split(/\s+/)[0] || "");
    return r.data;
  };
  const connecte = async (box, via) => {
    S.via = via;
    arreterCle();
    let moi;
    try {
      moi = await lireMoi();
    } catch {
      return erreurCompte(box, PANNE);
    }
    if (!moi) return erreurCompte(box, "La connexion n’a pas abouti. Réessayez.");
    /* Le compte lu deux fois (au retour de Google, puis « déjà connecté ») : la création déjà partie suffit */
    if (S.enCreation || S.cree) return;
    peindre();
    const orgs = Array.isArray(moi.organisations) ? moi.organisations : [];
    if (!orgs.length) return creation(box);
    /* Le compte existait : où ajouter l'événement ? Ses organisations, puis « Une autre organisation » */
    const liste = $(".pf-orgs", box);
    const modele = $("[data-org-modele]", box);
    $$("label.option:not([data-org-autre])", liste).forEach((x) => x.remove());
    const autre = $("[data-org-autre]", liste);
    orgs.forEach((o, i) => {
      const l = modele.content.firstElementChild.cloneNode(true);
      const r = $("input", l);
      r.value = o.id;
      r.checked = i === 0;
      $("b", l).textContent = o.name;
      $("small", l).textContent =
        o.events === 0
          ? "Votre organisation, aucun événement"
          : o.events === 1
            ? "Votre organisation, 1\u00a0événement"
            : `Votre organisation, ${o.events}\u00a0événements`;
      liste.insertBefore(l, autre);
    });
    $("input", autre).checked = false;
    $("[data-orgs-autre-k]", box).textContent = "Créée avec cet événement";
    /* Déjà connecté en arrivant : pas de « Cette adresse a déjà un compte » */
    $$("[data-orgs-deja]", box).forEach((el) => (el.hidden = via === "session"));
    etat(box, "orgs");
    $(".pf-orgs input:checked", box)?.focus();
  };
  /* La création : trois lignes se cochent, chacune quand l'étape est vraiment faite (le compte, la page, l'adresse),
     puis l'espace organisateur */
  const creation = async (box, organisationId) => {
    if (S.enCreation || S.cree) return;
    S.enCreation = true;
    const t = $("[data-cr-compte]", box);
    if (t) t.textContent = S.via === "nouveau" || S.moi?.organisations?.length === 0 ? "Compte créé" : "Connecté à votre compte";
    /* Pendant la création, plus de retour en arrière : l'événement est en train de naître */
    for (const r of $$("[data-retour]")) r.hidden = true;
    etat(box, "creation");
    $("[data-creation-t]", box)?.focus({ preventScroll: true });
    const lignes = $$("[data-cr]", box);
    const pas = mqReduce.matches ? 160 : 320;
    const cocher = (li) => {
      li.classList.add("is-ok");
      $(".pf-dot", li)?.replaceWith(
        Object.assign(d.createElement("span"), {
          className: "pf-cr-ok",
          innerHTML: '<svg class="state-ic" aria-hidden="true" style="--state-c: var(--positive)"><use href="#s-ok" /></svg>',
        }),
      );
    };
    lignes.forEach((li) => {
      li.classList.remove("is-ok");
      const ok = $(".pf-cr-ok", li);
      if (ok) ok.replaceWith(Object.assign(d.createElement("span"), { className: "pf-dot" }));
    });
    const debut = performance.now();
    setTimeout(() => cocher(lignes[0]), pas);
    let r;
    try {
      r = await appel("/api/start/creer", {
        titre: S.nom.trim(),
        date: S.date,
        heure: S.heure || null,
        lieu: S.lieu || null,
        prixCentimes: prixConnu() || (vide && !S.prix.trim()) ? (prixConnu() ? cents(S.prix) : 0) : null,
        ...(organisationId ? { organisationId } : { fuseau: fuseau() }),
      });
    } catch {
      r = null;
    }
    if (!r || !r.ok) {
      S.enCreation = false;
      for (const x of $$("[data-retour]")) x.hidden = false;
      if (r && r.status === 401) return erreurCompte(box, "Votre session a expiré : connectez-vous de nouveau.");
      const k = r?.code;
      if (k === "PRICE_BELOW_MINIMUM" || k === "INVALID_PRICE") {
        aller(vide ? "essentiel" : "prix");
        return erreur("prix", k === "PRICE_BELOW_MINIMUM" ? MANQUE.prixMin : MANQUE.prix);
      }
      if (k === "INVALID_DATE" || k === "IN_THE_PAST") {
        aller(vide ? "essentiel" : "compte");
        return vide ? erreur("date", MANQUE.date) : erreurCompte(box, "Cette date n’est pas valable : choisissez-en une autre.");
      }
      return erreurCompte(box, !r ? PANNE : r.status === 429 ? TROP : "L’événement n’a pas pu être créé. Réessayez.");
    }
    const o = r.data;
    S.evt = o.evenement;
    S.orga = o.organisation;
    S.restants = Array.isArray(o.restants) ? o.restants : [];
    S.adresse = o.evenement.adresse;
    S.orgOk = !S.restants.includes("ORGANIZATION_NAME_MISSING");
    S.org = S.orgOk ? o.organisation.nom : "";
    peindre();
    /* L'inscription et l'organisation confirmées par l'app, que tracking.js transmet (avec un accord seulement) */
    dispatchEvent(new CustomEvent("evoly:mesure", { detail: Array.isArray(o.mesure) ? o.mesure : [] }));
    const reste = Math.max(0, 2 * pas - (performance.now() - debut));
    setTimeout(() => cocher(lignes[1]), reste);
    setTimeout(() => cocher(lignes[2]), reste + pas);
    setTimeout(creer, reste + 2 * pas + 120);
  };
  /* Apple d'abord sur iPhone, iPad et Safari sur Mac ; Google d'abord ailleurs (Android, Windows, Chrome sur Mac, où
     Google est souvent déjà connecté) */
  const ua = navigator.userAgent;
  const surApple =
    /iPhone|iPad|iPod/.test(ua) ||
    (/Macintosh/.test(ua) &&
      (navigator.maxTouchPoints > 1 || (/Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\/|Firefox\//.test(ua))));
  $$(".pf-social").forEach((soc) => {
    const a = $("[data-prov='apple']", soc);
    const g = $("[data-prov='google']", soc);
    if (a && g) soc.prepend(surApple ? a : g);
  });
  /* Les mots de la question du compte : « Enregistrez … » (retenu le 20 décembre), ou ceux de la connexion */
  const appliquer = () => {
    const titre = S.connexion ? "connexion" : "enregistrer";
    $$("[data-titre]").forEach((el) => (el.hidden = el.dataset.titre !== titre));
  };
  /* Google et Apple : la page part chez eux, puis revient ici (retour=…) ; le brouillon garde tout ce qui est saisi */
  const CAMPAGNE = /^(utm_[a-z]+|gclid|gbraid|wbraid)$/;
  const versFournisseur = async (box, fournisseur) => {
    const ici = new URL(location.pathname, location.href);
    ["evenement", "date", "prix", "couleur"].forEach((k) => {
      const v = { evenement: S.nom.trim(), date: S.date, prix: S.prix, couleur: (conf.themes[iCouleur] || {}).c }[k];
      if (v) ici.searchParams.set(k, v);
    });
    /* La campagne de l'arrivée revient aussi : l'accord aux cookies vient parfois après la connexion */
    for (const [k, v] of new URLSearchParams(location.search)) if (CAMPAGNE.test(k)) ici.searchParams.set(k, v);
    const erreurUrl = new URL(ici);
    ici.searchParams.set("retour", fournisseur);
    erreurUrl.searchParams.set("erreur", fournisseur);
    garderBrouillon();
    try {
      sessionStorage.setItem("evoly-start-etape", "compte");
    } catch {}
    let r;
    try {
      r = await appel("/api/auth/sign-in/social", {
        provider: fournisseur,
        callbackURL: ici.href,
        errorCallbackURL: erreurUrl.href,
        disableRedirect: true,
      });
    } catch {
      return erreurCompte(box, PANNE);
    }
    if (r.ok && r.data.url) return location.assign(r.data.url);
    erreurCompte(box, r.status === 429 ? TROP : "La connexion n’a pas abouti. Réessayez.");
  };
  /* RG-AUTH-11 : la clé d'accès (WebAuthn), sans bibliothèque : les options de l'app arrivent en JSON (base64url), le
     navigateur veut des octets, et l'app reçoit la réponse en JSON */
  const PKC = window.PublicKeyCredential;
  const octets = (s) =>
    Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) =>
      c.charCodeAt(0),
    ).buffer;
  const texte64 = (buf) =>
    btoa(String.fromCharCode(...new Uint8Array(buf)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  const pourCreer = (o) =>
    PKC.parseCreationOptionsFromJSON
      ? PKC.parseCreationOptionsFromJSON(o)
      : {
          ...o,
          challenge: octets(o.challenge),
          user: { ...o.user, id: octets(o.user.id) },
          excludeCredentials: (o.excludeCredentials || []).map((c) => ({ ...c, id: octets(c.id) })),
        };
  const pourSeConnecter = (o) =>
    PKC.parseRequestOptionsFromJSON
      ? PKC.parseRequestOptionsFromJSON(o)
      : { ...o, challenge: octets(o.challenge), allowCredentials: (o.allowCredentials || []).map((c) => ({ ...c, id: octets(c.id) })) };
  const enJson = (c) => {
    if (typeof c.toJSON === "function") return c.toJSON();
    const r = c.response;
    const out = {
      id: c.id,
      rawId: texte64(c.rawId),
      type: c.type,
      authenticatorAttachment: c.authenticatorAttachment || undefined,
      clientExtensionResults: c.getClientExtensionResults ? c.getClientExtensionResults() : {},
      response: { clientDataJSON: texte64(r.clientDataJSON) },
    };
    if (r.attestationObject) {
      out.response.attestationObject = texte64(r.attestationObject);
      out.response.transports = r.getTransports ? r.getTransports() : [];
    } else {
      out.response.authenticatorData = texte64(r.authenticatorData);
      out.response.signature = texte64(r.signature);
      if (r.userHandle) out.response.userHandle = texte64(r.userHandle);
    }
    return out;
  };
  /* Se connecter par une clé : le navigateur la propose dans le champ de l'adresse, rien ne change pour qui n'en a
     pas ; une seule demande à la fois, arrêtée en quittant la question du compte */
  let cleEnCours = null;
  const arreterCle = () => {
    cleEnCours?.abort();
    cleEnCours = null;
  };
  const connexionParCle = async () => {
    if (cleEnCours || S.cree || S.enCreation || !PKC?.isConditionalMediationAvailable) return;
    const arret = (cleEnCours = new AbortController());
    let cle = null;
    try {
      if (!(await PKC.isConditionalMediationAvailable())) throw 0;
      const r = await appel("/api/auth/passkey/generate-authenticate-options");
      if (!r.ok || arret.signal.aborted) throw 0;
      cle = await navigator.credentials.get({ mediation: "conditional", publicKey: pourSeConnecter(r.data), signal: arret.signal });
    } catch {
      cle = null;
    }
    if (cleEnCours === arret) cleEnCours = null;
    if (!cle || arret.signal.aborted || S.cree || S.enCreation) return;
    const box = $(".pf-step:not([hidden]) [data-compte]") || comptes[0];
    etat(box, "verif");
    let v;
    try {
      v = await appel("/api/auth/passkey/verify-authentication", { response: enJson(cle) });
    } catch {
      return erreurCompte(box, PANNE);
    }
    if (!v.ok) return erreurCompte(box, v.status === 429 ? TROP : "La connexion par la clé d’accès n’a pas abouti. Réessayez, ou recevez un code.");
    connecte(box, "cle");
  };
  /* Google One Tap : l'invite de Google paraît avec la question du compte (son script n'est chargé qu'à ce moment) ;
     une touche suffit */
  let oneTapPret = false;
  const oneTap = async () => {
    if (oneTapPret || S.cree || S.enCreation) return;
    const c = await lireConfig();
    if (!c.google || !c.googleClientId || ici !== "compte") return;
    oneTapPret = true;
    const s = d.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => {
      const g = window.google?.accounts?.id;
      if (!g) return;
      g.initialize({
        client_id: c.googleClientId,
        context: "signup",
        ux_mode: "popup",
        use_fedcm_for_prompt: true,
        cancel_on_tap_outside: false,
        callback: async (rep) => {
          if (S.cree || S.enCreation || !rep?.credential) return;
          if (!valider(requis())) return;
          const box = $(".pf-step:not([hidden]) [data-compte]") || comptes[0];
          etat(box, "verif");
          let r;
          try {
            r = await appel("/api/auth/one-tap/callback", { idToken: rep.credential });
          } catch {
            return erreurCompte(box, PANNE);
          }
          if (!r.ok) return erreurCompte(box, r.status === 429 ? TROP : "La connexion avec Google n’a pas abouti. Réessayez.");
          connecte(box, "google");
        },
      });
      g.prompt();
    };
    d.head.append(s);
  };
  const fermerOneTap = () => {
    try {
      window.google?.accounts?.id?.cancel();
    } catch {}
  };
  comptes.forEach((box) => {
    etat(box, "choix");
    $$("[data-prov]", box).forEach((b) =>
      b.addEventListener("click", () => {
        if (!valider(requis())) return;
        b.disabled = true;
        versFournisseur(box, b.dataset.prov).finally(() => (b.disabled = false));
      }),
    );
    const mail = $("[data-mail-form]", box);
    const champMail = $("input[type=email]", mail);
    const sugg = $("[data-suggest]", mail);
    const suggOk = $("[data-suggest-ok]", mail);
    const proposer = () => {
      const prop = corriger(champMail.value.trim());
      sugg.hidden = !prop;
      if (prop) suggOk.textContent = prop;
    };
    champMail.addEventListener("input", () => {
      effacerErreur("email");
      if (!sugg.hidden) proposer();
    });
    champMail.addEventListener("blur", proposer);
    suggOk.addEventListener("click", () => {
      champMail.value = suggOk.textContent;
      sugg.hidden = true;
      champMail.focus();
    });
    const envoyer = async () => {
      let r;
      try {
        r = await appel("/api/auth/email-otp/send-verification-otp", { email: S.email, type: "sign-in" });
      } catch {
        return PANNE;
      }
      return r.ok ? "" : r.status === 429 ? TROP : "Le code n’a pas pu être envoyé. Vérifiez l’adresse, puis réessayez.";
    };
    mail.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!valider(requis())) return;
      const v = champMail.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v)) {
        erreur("email", "Vérifiez l’adresse : elle doit ressembler à nom@exemple.be.", box);
        champMail.focus();
        return;
      }
      const b = $("button[type=submit]", mail);
      b.disabled = true;
      S.email = v;
      const err = await envoyer();
      b.disabled = false;
      if (err) return erreurCompte(box, err);
      fermerOneTap();
      peindre();
      etat(box, "code");
      $("[data-renvoye]", box).hidden = true;
      const c = $("[data-code]", box);
      c.value = "";
      c.focus();
      decompte(box);
    });
    const code = $("[data-code]", box);
    code.addEventListener("input", async () => {
      code.value = code.value.replace(/\D/g, "").slice(0, 6);
      effacerErreur("code");
      if (code.value.length < 6) return;
      etat(box, "verif");
      /* Le focus suit : le message de vérification, puis le titre de la création */
      const attente = $("[data-vue='verif'] .pf-busy", box);
      if (attente) {
        attente.tabIndex = -1;
        attente.focus({ preventScroll: true });
      }
      let r;
      try {
        r = await appel("/api/auth/sign-in/email-otp", { email: S.email, otp: code.value });
      } catch {
        r = null;
      }
      if (!r || !r.ok) {
        etat(box, "code");
        const texte = !r
          ? PANNE
          : r.code === "OTP_EXPIRED"
            ? "Ce code a expiré. Demandez-en un nouveau."
            : r.code === "TOO_MANY_ATTEMPTS"
              ? "Trop d’essais avec ce code. Demandez-en un nouveau."
              : r.status === 429
                ? TROP
                : "Ce code ne correspond pas. Vérifiez le dernier e-mail reçu, ou demandez un nouveau code.";
        erreur("code", texte, box);
        code.focus();
        code.select();
        return;
      }
      clearInterval(relance);
      connecte(box, "email");
    });
    $("[data-renvoyer]", box).addEventListener("click", async () => {
      decompte(box);
      const err = await envoyer();
      const k = $("[data-renvoye]", box);
      k.textContent = err || "Un nouveau code est parti.";
      k.hidden = false;
    });
    $("[data-modifier-mail]", box).addEventListener("click", () => {
      clearInterval(relance);
      etat(box, "choix");
      champMail.focus();
    });
    $("[data-orgs-ok]", box)?.addEventListener("click", () => {
      /* Une organisation du compte : l'événement y est ajouté, avec son nom ; sinon une nouvelle, nommée ensuite */
      const choisie = $(".pf-orgs input:checked", box)?.value || "";
      creation(box, choisie);
    });
  });

  /* ---------- Une question à la fois ---------- */
  const etapes = $$(".pf-step");
  /* L'essentiel si rien n'est venu de la barre ; la question du prix si la barre est venue sans prix */
  const prixAuDepart = prixConnu();
  const ordre = etapes
    .map((s) => s.dataset.step)
    .filter((k) => !(k === "essentiel" && !vide) && !(k === "prix" && (vide || prixAuDepart)));
  let ici = null;
  /* Chaque question est une page de l'historique du navigateur : son bouton Retour revient à la question d'avant,
     réponses gardées (pile : le rang de la page de l'historique où l'on est) */
  let pile = 0;
  let passage = 0;
  const aller = (k, focus = true, hist = "push") => {
    const cible = etapes.find((s) => s.dataset.step === k);
    if (!cible) return;
    clearTimeout(passage);
    passage = 0;
    calmer();
    etapes.forEach((s) => {
      s.hidden = s !== cible;
      s.classList.remove("is-in");
    });
    if (ici && !mqReduce.matches) cible.classList.add("is-in");
    ici = k;
    const i = ordre.indexOf(k);
    majEtapes();
    $$("[data-retour]").forEach((b) => (b.hidden = i <= 0));
    if (k === "compte") {
      demanderAdresse();
      lireConfig().then(oneTap);
      sessionConnue();
      connexionParCle();
    } else {
      fermerOneTap();
      arreterCle();
    }
    if (focus) {
      const t = $(".pf-q, .pf-h1", cible);
      t?.setAttribute("tabindex", "-1");
      t?.focus({ preventScroll: true });
      scrollTo({ top: 0, behavior: "instant" });
    }
    try {
      if (hist === "push") history.pushState({ pf: ++pile, etape: k }, "");
      else if (hist === "replace") history.replaceState({ pf: pile, etape: k }, "");
    } catch {}
    garderBrouillon();
  };
  const suivante = () => {
    S.passes.add(ici);
    aller(ordre[ordre.indexOf(ici) + 1]);
  };
  /* Venu de la barre, six repères : les trois de la barre (nom, date, prix), l'heure, le lieu, le compte. Ceux que la
     barre a remplis le sont dès l'arrivée ; celui en cours est rempli au tiers ; le texte dit ce qui reste. Arrivée
     vide : un repère par écran (l'événement, l'heure, le lieu, le compte). */
  const ETAPES = vide
    ? [
        ["essentiel", "Votre événement"],
        ["heure", "Heure"],
        ["lieu", "Lieu"],
        ["compte", "Compte"],
      ]
    : [
        ["nom", "Nom"],
        ["date", "Date"],
        ["prix", "Prix"],
        ["heure", "Heure"],
        ["lieu", "Lieu"],
        ["compte", "Compte"],
      ];
  const fait = (k) => {
    if (S.retenue && (k === "nom" || k === "date" || k === "prix")) return false;
    if (k === "essentiel") return S.passes.has("essentiel");
    if (k === "nom") return S.nom.trim().length >= 2;
    if (k === "date") return !!S.date;
    if (k === "prix") return prixConnu() || S.passes.has("prix");
    if (k === "compte") return S.cree;
    return !!S[k] || S.passes.has(k);
  };
  function majEtapes() {
    if (!etapesPretes) return;
    const c = ici;
    $$(".pf-steps").forEach((ol) => {
      ol.style.setProperty("--n", ETAPES.length);
      if (!ol.children.length) ol.innerHTML = ETAPES.map(([k], j) => `<li data-e="${k}" style="--k: ${j}"></li>`).join("");
      $$("li", ol).forEach((li) => {
        const k = li.dataset.e;
        const ok = fait(k);
        const courant = k === c && !ok;
        li.classList.toggle("is-done", ok);
        if (courant) li.setAttribute("aria-current", "step");
        else li.removeAttribute("aria-current");
        const nom = ETAPES.find((x) => x[0] === k)[1];
        li.textContent = ok ? `${nom}, fait` : courant ? `${nom}, en cours` : nom;
      });
    });
    const i = Math.max(0, ordre.indexOf(ici));
    const reste = ordre.length - i;
    $$("[data-etapes-k]").forEach(
      (el) =>
        (el.textContent =
          reste <= 1
            ? "Dernière étape avant votre espace"
            : vide && i === 0
              ? `${reste}${nbsp}étapes, une minute environ`
              : `Plus que ${reste}${nbsp}étapes`),
    );
  }
  etapesPretes = true;
  /* « Plus tard » : la question passe ; le détail revient dans la liste « Avant de publier » */
  $$("[data-passer]").forEach((b) =>
    b.addEventListener("click", () => {
      effacerErreur(b.dataset.passer);
      suivante();
    }),
  );
  $$("[data-retour]").forEach((b) =>
    b.addEventListener("click", () => {
      if ((history.state?.pf || 0) > 0) history.back();
      else aller(ordre[Math.max(0, ordre.indexOf(ici) - 1)], true, "replace");
    }),
  );
  /* Le bouton Retour du navigateur : la question d'avant. Une fois l'événement créé (ou en train de l'être), plus de
     question à rouvrir : il ramène à la page d'avant le parcours. */
  addEventListener("popstate", (e) => {
    const st = e.state;
    if (!etapes.length || !st || typeof st.pf !== "number") return;
    if (S.cree || S.enCreation) {
      history.go(-(st.pf + 1));
      return;
    }
    pile = st.pf;
    if (st.etape && st.etape !== ici) aller(st.etape, true, null);
  });
  /* « Déjà un compte ? Se connecter » : droit à la question du compte, sans perdre ce qui est tapé ; ce qui est sauté
     revient dans la liste « Avant de publier » */
  $$('a[href="#connexion"]').forEach((a) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      if (!etapes.length || S.cree || S.enCreation) return;
      S.connexion = true;
      appliquer();
      if (ici === "compte") $('.pf-step:not([hidden]) [data-compte] input[type="email"]')?.focus();
      else aller("compte");
    }),
  );
  /* « Continuer » : un clic ou Entrée dans le champ */
  const avancer = (b) => {
    const cles = (b.dataset.suite || "").split(" ").filter(Boolean);
    if (!valider(cles)) return;
    suivante();
  };
  $$("[data-suite]").forEach((b) =>
    b.addEventListener("click", (e) => {
      e.preventDefault();
      avancer(b);
    }),
  );
  $$("[data-suite-form]").forEach((f) =>
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const b = $("[data-suite]", f);
      if (b) avancer(b);
    }),
  );
  /* Une puce ou une suggestion choisie : dans une question, la suivante après un court instant ; après la création,
     le détail part à l'app */
  const fini = (cle, el, detail) => {
    if (el?.closest(`.pf-step[data-step="${cle}"]`)) {
      /* Un seul passage en attente : un double clic sur une puce ne fait pas sauter la question suivante */
      clearTimeout(passage);
      passage = setTimeout(
        () => {
          passage = 0;
          suivante();
        },
        mqReduce.matches ? 120 : 280,
      );
      return;
    }
    if (S.cree && el?.closest(".pf-app")) envoyerDetail(cle, detail, el);
  };
  /* Déjà connecté sur app.evoly.me en arrivant à la question du compte : la question passe, le compte est là */
  let sessionVue = false;
  const sessionConnue = async () => {
    if (sessionVue || S.cree || S.enCreation) return;
    sessionVue = true;
    let moi = null;
    try {
      const r = await appel("/api/start/moi");
      moi = r.ok ? r.data : null;
    } catch {}
    if (!moi || ici !== "compte" || S.cree || S.enCreation) return;
    fermerOneTap();
    connecte($(".pf-step:not([hidden]) [data-compte]") || comptes[0], "session");
  };

  /* ---------- L'événement créé : l'espace organisateur ---------- */
  const app = $(".pf-app");
  const LIENS = {
    accueil: (o) => `/o/${o}`,
    evenements: (o) => `/o/${o}/events`,
    commandes: (o) => `/o/${o}/orders`,
    finances: (o) => `/o/${o}/finances`,
    marque: (o) => `/o/${o}/brand`,
    parametres: (o) => `/o/${o}/settings`,
    page: (o, e) => `/o/${o}/events/${e}/preview`,
    billets: (o, e) => `/o/${o}/events/${e}/tickets`,
    apparence: (o, e) => `/o/${o}/events/${e}/appearance`,
    mollie: (o) => `/o/${o}/settings/payments`,
  };
  const relier = () => {
    $$("[data-lien]").forEach((a) => {
      const f = LIENS[a.dataset.lien];
      if (!f) return;
      a.href = a.dataset.lien === "page" && S.publie ? "https://" + S.adresse : APP + f(encodeURIComponent(S.orga.slug), encodeURIComponent(S.evt.id));
    });
  };
  function creer() {
    S.cree = true;
    S.enCreation = false;
    oublierBrouillon();
    /* La saisie de la barre, gardée pour le retour arrière, part aussi : revenir à l'accueil ne propose pas de recréer
       l'événement */
    try {
      sessionStorage.removeItem("evoly-barre");
      sessionStorage.removeItem("evoly-start-etape");
    } catch {}
    relier();
    $$("main:not(.app-main), .pf-top").forEach((el) => (el.hidden = true));
    app.hidden = false;
    /* Le repère principal et « Aller au contenu » passent à l'espace organisateur */
    $("main:not(.app-main)#pf-contenu")?.removeAttribute("id");
    const am = $(".app-main", app);
    if (am) am.id = "pf-contenu";
    set("role", S.orga.nouvelle ? "Propriétaire" : "");
    /* Le nom du compte Google ou Apple, proposé (jamais rempli d'office : il s'afficherait en public) */
    const nomCompte = (S.moi?.name || "").trim();
    $$("[data-org-nom]").forEach((b) => (b.textContent = nomCompte));
    $$("[data-org-sugg]").forEach((el) => (el.hidden = S.orgOk || !nomCompte || nomCompte === S.email));
    if (!mqReduce.matches) {
      app.classList.add("is-new");
      setTimeout(() => app.classList.remove("is-new"), 1600);
    }
    peindre();
    completer();
    scrollTo({ top: 0, behavior: "instant" });
    const t = $("[data-ok-titre]", app);
    t?.setAttribute("tabindex", "-1");
    t?.focus({ preventScroll: true });
  }
  /* Ce qui reste avant de publier (RG-ONB-06), dit par l'app : le nom de l'organisation, le prix, l'heure, le lieu */
  const NOMBRES = ["", "un détail", "deux détails", "trois détails", "quatre détails"];
  const CODES = { org: "ORGANIZATION_NAME_MISSING", prix: "NO_TICKET_TYPE", heure: "TIME_MISSING", lieu: "PLACE_MISSING" };
  const resteP2 = () => Object.keys(CODES).filter((k) => S.restants.includes(CODES[k]));
  const completer = () => {
    const reste = resteP2();
    /* La liste change (un détail rempli se ferme) : un double clic ne tombe pas sur le détail suivant */
    const cleReste = reste.join();
    if (S.cree && S.cleReste !== undefined && S.cleReste !== cleReste) calmer();
    S.cleReste = cleReste;
    $$("[data-reste-k]").forEach((li) => {
      const k = li.dataset.resteK;
      const ok = !reste.includes(k);
      /* Un détail déjà donné avant le compte n'est pas dans la liste ; celui qu'on vient de donner y reste, rempli */
      if (!li.dataset.vu) li.hidden = ok;
      if (!ok) li.dataset.vu = "1";
      const fill = $(".pf-fill", li);
      if (fill) fill.hidden = ok;
      const v = $(".pf-reste-v", li);
      if (v) {
        v.hidden = !ok;
        v.textContent =
          k === "heure"
            ? S.heure
              ? fmtHeure(S.heure)
              : ""
            : k === "lieu"
              ? S.lieu
                ? lieuCourt(S.lieu)
                : ""
              : k === "prix"
                ? p()
                  ? eur(p())
                  : "Gratuit"
                : S.org.trim();
      }
      $(".pf-dot, .state-ic", li)?.replaceWith(
        Object.assign(d.createElement("span"), {
          className: ok ? "" : "pf-dot",
          innerHTML: ok ? '<svg class="state-ic" style="--state-c: var(--positive)"><use href="#s-ok" /></svg>' : "",
        }),
      );
    });
    /* « Billets » : coché seulement une fois le prix fixé */
    $$("[data-billets]").forEach((li) => {
      const fixe = !aFixer();
      $("[data-billets-ok]", li).hidden = !fixe;
      $("[data-billets-dot]", li).hidden = fixe;
    });
    $$("[data-reste-n]").forEach((el) => (el.textContent = NOMBRES[reste.length] || ""));
    $$("[data-reste-phrase]").forEach(
      (el) => (el.textContent = reste.length ? `Il reste ${NOMBRES[reste.length]} avant de le publier.` : ""),
    );
    const pret = reste.length === 0;
    /* Un détail vient d'être donné : le refus de « Publier » ne vaut plus */
    $$("[data-publier-k]").forEach((k) => (k.hidden = true));
    $$("[data-apres-reste]").forEach((el) => (el.hidden = !pret));
    $$("[data-avant-reste]").forEach((el) => (el.hidden = pret));
    /* Prix à fixer : ni « relier Mollie », ni « inutile pour des billets gratuits » */
    const billet = aFixer() ? "" : p() ? "payant" : "gratuit";
    $$("[data-billet]").forEach((el) => (el.hidden = el.dataset.billet !== billet));
    /* La liste disparaît quand tout est rempli ; le focus va au titre de ce qui la remplace */
    if (S.pret === false && pret) $("#pf-pub-t")?.focus();
    else if (S.cree && !pret) {
      /* Un détail rempli se ferme : le focus passe au suivant, sans ouvrir de clavier */
      const a = d.activeElement;
      if (a && a !== d.body && !a.offsetParent) {
        const b = $(`[data-reste-k="${reste[0]}"] > b`);
        if (b) {
          b.tabIndex = -1;
          b.focus({ preventScroll: true });
        }
      }
    }
    S.pret = pret;
  };
  /* Un détail donné après le compte : il s'enregistre seul, tout de suite (RG-ONB-06) */
  const ERREURS_DETAIL = {
    PRICE_BELOW_MINIMUM: ["prix", MANQUE.prixMin],
    INVALID_PRICE: ["prix", MANQUE.prix],
    PRICE_ALREADY_SET: ["prix", "Le prix est déjà fixé : il se change dans votre espace."],
    ORGANIZATION_NAME_SET: ["org", "Le nom de l’organisation est déjà confirmé."],
    LOCATION_REQUIRED: ["lieu", MANQUE.lieu],
  };
  const envois = new Map(); // les détails en route : « Publier » les attend
  const envoyerDetail = (cle, detail, el) => {
    const envoi = enregistrerDetail(cle, detail, el).finally(() => envois.get(cle) === envoi && envois.delete(cle));
    envois.set(cle, envoi);
  };
  const enregistrerDetail = async (cle, detail, el) => {
    const li = el?.closest("[data-reste-k]");
    li?.setAttribute("aria-busy", "true");
    let r;
    try {
      r = await appel(`/api/start/evenement/${encodeURIComponent(S.evt.id)}`, detail);
    } catch {
      r = null;
    }
    li?.removeAttribute("aria-busy");
    if (r && r.ok) {
      S.restants = Array.isArray(r.data.restants) ? r.data.restants : S.restants;
      if (cle === "org") S.orgOk = true;
      peindre();
      completer();
      return;
    }
    const [champ, texte] = ERREURS_DETAIL[r?.code] || [
      cle,
      !r ? PANNE : r.status === 429 ? TROP : r.status === 401 ? "Votre session a expiré : reconnectez-vous dans votre espace." : "Ce détail n’a pas pu être enregistré. Réessayez.",
    ];
    erreur(champ, texte, li || app)?.focus();
  };
  $$("[data-confirmer-form]").forEach((f) =>
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      S.org = $('[data-champ="org"]', f).value;
      if (!valider(["org"])) return;
      envoyerDetail("org", { organisation: S.org.trim() }, f);
    }),
  );
  /* La suggestion d'organisation : une touche */
  $$("[data-org-nom]").forEach((b) =>
    b.addEventListener("click", () => {
      const champ = $('[data-champ="org"]', b.closest("form"));
      champ.value = b.textContent;
      S.org = b.textContent;
      effacerErreur("org");
      envoyerDetail("org", { organisation: S.org.trim() }, b);
    }),
  );
  $$('[data-champ="org"]').forEach((i) =>
    i.addEventListener("input", () => {
      effacerErreur("org");
    }),
  );
  /* La page se publie avant Mollie ; ses billets payants sont « bientôt en vente » jusqu'à ce que Mollie accepte les
     paiements (RG-ONB-03). Le titre « … est en ligne » prend la place de « Tout est prêt pour publier ». */
  const suiteOk = () =>
    p() && !S.vente
      ? "Reliez Mollie pour ouvrir la vente."
      : p()
        ? `La vente est ouverte${nbsp}: partagez le lien.`
        : `Les réservations sont ouvertes${nbsp}: partagez le lien.`;
  const MESSAGES_PUBLIER = {
    PUBLISH_ORGANIZATION_NAME_MISSING: "Confirmez le nom de l’organisation avant de publier.",
    PUBLISH_NO_TICKET_TYPE: "Fixez le prix du billet avant de publier.",
    PUBLISH_TIME_MISSING: "Choisissez l’heure de début avant de publier.",
    PUBLISH_PLACE_MISSING: "Choisissez le lieu avant de publier.",
    PUBLISH_IN_THE_PAST: "La date de l’événement est passée : changez-la dans votre espace avant de publier.",
  };
  /* « Publier » enregistre d'abord ce qui vient d'être donné (RG-EVT-13) : le nom ou le prix tapé sans avoir touché son
     bouton, puis les détails encore en route. Une saisie refusée le dit sous son champ. */
  const finirDetails = () => {
    for (const k of resteP2()) {
      const f = $(`[data-reste-k="${k}"] form`);
      if (f && !f.hidden && !envois.has(k) && $("input", f).value.trim())
        f.dispatchEvent(new Event("submit", { cancelable: true }));
    }
    return Promise.all(envois.values());
  };
  /* « Personnaliser » : l'action principale de la page publiée, sauf quand il reste Mollie à relier (un seul bouton
     principal par écran) */
  const mettrePerso = (principal) =>
    $$("[data-perso]").forEach((a) => {
      a.classList.toggle("btn-primary", principal);
      a.classList.toggle("btn-secondary", !principal);
    });
  $$("[data-publier]").forEach((b) =>
    b.addEventListener("click", async () => {
      const zone = b.closest("[data-hors-ligne]");
      const k = $("[data-publier-k]", zone);
      b.disabled = true;
      await finirDetails();
      b.disabled = false;
      /* Au téléphone, « Publier » est toujours là (RG-EVT-13) : s'il manque un détail, il dit lequel et y mène */
      const manque = resteP2()[0];
      if (manque) {
        $("span", k).textContent = MESSAGES_PUBLIER["PUBLISH_" + CODES[manque]];
        k.hidden = false;
        const li = $(`[data-reste-k="${manque}"]`);
        /* Une saisie refusée a déjà son message, et la main */
        if ($(".field-err:not([hidden])", li)) return;
        const titre = $("b", li);
        titre.tabIndex = -1;
        titre.focus({ preventScroll: true });
        li.scrollIntoView({ block: "center", behavior: mqReduce.matches ? "instant" : "smooth" });
        return;
      }
      b.disabled = true;
      let r;
      try {
        r = await appel(`/api/start/evenement/${encodeURIComponent(S.evt.id)}/publier`, {});
      } catch {
        r = null;
      }
      b.disabled = false;
      if (!r || !r.ok) {
        $("span", k).textContent = !r
          ? PANNE
          : MESSAGES_PUBLIER[r.code] || (r.status === 429 ? TROP : "La page n’a pas pu être publiée. Réessayez.");
        k.hidden = false;
        return;
      }
      k.hidden = true;
      const rect = b.getBoundingClientRect();
      S.publie = true;
      S.vente = !!r.data.venteOuverte;
      if (r.data.adresse) S.adresse = r.data.adresse;
      relier();
      $$("[data-en-ligne]").forEach((el) => (el.hidden = false));
      $$("[data-hors-ligne]").forEach((el) => (el.hidden = true));
      $("[data-pub]").setAttribute("aria-labelledby", "pf-ligne-t");
      mettrePerso(!p() || S.vente);
      $$("[data-statut]").forEach((el) => {
        el.className = "state state-ok";
        el.innerHTML = '<i class="state-pt"></i>';
        el.append("En ligne");
      });
      $$("[data-ok-titre]").forEach((el) => (el.textContent = "Votre événement est en ligne."));
      $$("[data-ok-suite]").forEach((el) => (el.textContent = suiteOk()));
      /* Payant et Mollie déjà prêt : rien à relier */
      $$("[data-mollie-plein], [data-mollie-reduit]").forEach((el) => (el.hidden = el.matches("[data-mollie-reduit]") || S.vente));
      $$("[data-encaissement]").forEach((el) => (el.textContent = S.vente ? "Relié à Mollie : la vente est ouverte" : "À faire : relier Mollie"));
      peindre();
      dessinerQr(r.data.qr);
      guetter();
      proposerCle();
      $("#pf-ligne-t")?.focus({ preventScroll: true });
      feter(rect.left + rect.width / 2, rect.top + rect.height / 2, true);
    }),
  );
  /* Relier Mollie : la page des paiements de l'espace organisateur, qui ouvre celle de Mollie */
  $$("[data-mollie]").forEach((b) =>
    b.addEventListener("click", () => location.assign(APP + LIENS.mollie(encodeURIComponent(S.orga.slug)))),
  );
  $$("[data-plus-tard]").forEach((b) =>
    b.addEventListener("click", () => {
      const carte = b.closest("[data-billet]");
      $("[data-mollie-plein]", carte).hidden = true;
      mettrePerso(true);
      const reduit = $("[data-mollie-reduit]", carte);
      reduit.hidden = false;
      $("p", reduit).focus();
    }),
  );
  /* RG-AUTH-11 : la clé d'accès, proposée une fois sur cet appareil après la publication, à qui s'est inscrit ou
     connecté par un code, si l'appareil sait en garder une ; la fenêtre est celle du navigateur */
  const CLE_VUE = "evoly-cle-proposee";
  const proposerCle = async () => {
    const sec = $("[data-cle]");
    if (!sec || S.via !== "email" || !PKC?.isUserVerifyingPlatformAuthenticatorAvailable) return;
    try {
      if (localStorage.getItem(CLE_VUE) || !(await PKC.isUserVerifyingPlatformAuthenticatorAvailable())) return;
      localStorage.setItem(CLE_VUE, "1");
    } catch {
      return;
    }
    sec.hidden = false;
  };
  $("[data-cle-ok]")?.addEventListener("click", async (ev) => {
    const b = ev.currentTarget;
    const k = $("[data-cle-e]");
    b.disabled = true;
    k.textContent = "";
    try {
      const r = await appel(`/api/auth/passkey/generate-register-options?name=${encodeURIComponent(S.email || "")}`);
      if (!r.ok) throw r;
      const cle = await navigator.credentials.create({ publicKey: pourCreer(r.data) });
      const v = await appel("/api/auth/passkey/verify-registration", { response: enJson(cle) });
      if (!v.ok) throw v;
    } catch (x) {
      b.disabled = false;
      /* Fenêtre fermée : rien à dire, le bouton reste là */
      if (x?.name === "NotAllowedError" || x?.name === "AbortError") return;
      k.textContent =
        x?.name === "InvalidStateError"
          ? "Cet appareil a déjà une clé d’accès pour ce compte."
          : "La clé d’accès n’a pas pu être créée. Le code par e-mail reste possible.";
      return;
    }
    $("[data-cle-choix]").hidden = true;
    const ok = $("[data-cle-k]");
    ok.hidden = false;
    ok.focus();
  });
  $("[data-cle-x]")?.addEventListener("click", () => {
    $("[data-cle]").hidden = true;
    $("#pf-chk-t")?.focus();
  });
  /* RG-ONB-07 : un rappel, un seul, demain à 18 h à l'heure de l'appareil, sur demande, à l'adresse du compte ; il
     s'annule d'une touche */
  const rappelDe = (id) => `/api/start/evenement/${encodeURIComponent(id)}/rappel`;
  $$("[data-rappel]").forEach((b) =>
    b.addEventListener("click", async () => {
      const zone = b.closest("[data-mollie-reduit]");
      const k = $("[data-rappel-annule]", zone);
      b.disabled = true;
      let r;
      try {
        r = await appel(rappelDe(S.evt.id), { fuseau: fuseau() });
      } catch {
        r = null;
      }
      b.disabled = false;
      if (!r || !r.ok) {
        k.textContent = !r
          ? PANNE
          : r.code === "REMINDER_NOT_NEEDED"
            ? `La vente est ouverte${nbsp}: pas besoin de rappel.`
            : r.code === "REMINDER_ALREADY_SENT"
              ? "Le rappel de cet événement est déjà parti."
              : r.status === 429
                ? TROP
                : "Le rappel n’a pas pu être prévu. Réessayez.";
        return;
      }
      b.hidden = true;
      k.textContent = "";
      $("[data-rappel-mail]", zone).textContent = r.data.email || S.email || "";
      const ok = $("[data-rappel-ok]", zone);
      ok.hidden = false;
      ok.focus();
    }),
  );
  $$("[data-rappel-x]").forEach((b) =>
    b.addEventListener("click", async () => {
      const zone = b.closest("[data-mollie-reduit]");
      const k = $("[data-rappel-annule]", zone);
      b.disabled = true;
      let r;
      try {
        r = await appel(rappelDe(S.evt.id), {}, "DELETE");
      } catch {
        r = null;
      }
      b.disabled = false;
      if (!r || !r.ok) {
        k.textContent = !r ? PANNE : "Le rappel n’a pas pu être annulé. Réessayez.";
        return;
      }
      $("[data-rappel-ok]", zone).hidden = true;
      const bouton = $("[data-rappel]", zone);
      bouton.hidden = false;
      k.textContent = "Rappel annulé.";
      bouton.focus();
    }),
  );
  /* Le partage de la page publiée */
  const dire = (b, texte) => {
    const zone = $("[data-partage-k]", b.closest("[data-en-ligne]"));
    if (zone) zone.textContent = texte;
  };
  const copier = (texte) => navigator.clipboard?.writeText(texte).then(() => true, () => false) ?? Promise.resolve(false);
  $$("[data-copier]").forEach((b) =>
    b.addEventListener("click", async () => {
      const ok = await copier("https://" + adresse());
      if (!ok) {
        const champ = $("[data-url-champ]");
        champ?.select();
        return dire(b, "Le lien est sélectionné : copiez-le.");
      }
      b.textContent = "Lien copié";
      dire(b, "Le lien est copié.");
      setTimeout(() => (b.textContent = "Copier le lien"), 1800);
    }),
  );
  $$("[data-partage]").forEach((b) =>
    b.addEventListener("click", () => {
      const k = b.dataset.partage;
      const texte = $('[data-legende="1"]')?.textContent || "https://" + adresse();
      if (k === "whatsapp") return void open("https://wa.me/?text=" + encodeURIComponent(texte), "_blank", "noopener");
      if (k === "email")
        location.href = `mailto:?subject=${encodeURIComponent(S.nom.trim())}&body=${encodeURIComponent(texte)}`;
      if (k === "qr") {
        const q = $("#pf-qr");
        const ouvrir = q.hidden;
        q.hidden = !ouvrir;
        b.setAttribute("aria-expanded", String(ouvrir));
        dire(b, "");
      }
    }),
  );
  $$("[data-copier-legende]").forEach((b) =>
    b.addEventListener("click", async () => {
      const ok = await copier($(`[data-legende="${b.dataset.copierLegende}"]`).textContent);
      if (!ok) return dire(b, "La copie n’a pas fonctionné : sélectionnez le texte pour le copier.");
      b.textContent = "Copiée";
      dire(b, "La légende est copiée.");
      setTimeout(() => (b.textContent = "Copier"), 1800);
    }),
  );

  /* Le code QR de la page, tiré de son adresse par l'app (la bibliothèque des billets) : une image à fond blanc, deux
     modules de marge comme sur les billets, assez grande pour une affiche ; elle s'enregistre d'un appui long ou d'un
     clic droit. Sans code reçu, le bouton n'est pas proposé. */
  const dessinerQr = (qr) => {
    const img = $("[data-qr-page]");
    const n = qr?.taille;
    const ok = !!img && Number.isInteger(n) && typeof qr.modules === "string" && qr.modules.length === n * n;
    $$('[data-partage="qr"]').forEach((b) => (b.hidden = !ok));
    if (!ok) return;
    const marge = 2;
    const px = Math.max(8, Math.ceil(640 / (n + 2 * marge)));
    const c = d.createElement("canvas");
    c.width = c.height = (n + 2 * marge) * px;
    const g = c.getContext("2d");
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#121216";
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) if (qr.modules[y * n + x] === "1") g.fillRect((x + marge) * px, (y + marge) * px, px, px);
    img.src = c.toDataURL("image/png");
    img.alt = `Code QR de la page ${adresse()}`;
  };

  /* La story Instagram : l'image de l'aperçu, en 1080 × 1920, aux couleurs de l'événement. Chaque mot est posé là où
     l'aperçu l'affiche (mêmes coupures de ligne, mêmes polices) ; le haut et le bas laissent la place de l'interface
     d'Instagram (le nom du compte, la barre de réponse). Sur un téléphone, elle part par le partage de l'appareil
     (« Enregistrer l'image », Instagram) ; sinon, elle se télécharge. Préparée à l'ouverture de la fenêtre : le
     partage doit suivre le geste sans attendre. */
  const story = $("#pf-story");
  const LARGEUR_STORY = 1080;
  /* une couleur de la page, rendue transparente (la fin de la lueur et du voile) : lue par le canevas, qui la donne en
     « #rrggbb » ou en « rgba(…) » quelle que soit son écriture dans les styles */
  const sansCouleur = (g, c) => {
    g.fillStyle = "#000000";
    g.fillStyle = c;
    const s = String(g.fillStyle);
    const [r, v, b] = s.startsWith("#")
      ? [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16))
      : (s.match(/[\d.]+/g) || [0, 0, 0]).map(Number);
    return `rgba(${r}, ${v}, ${b}, 0)`;
  };
  const motsDe = (el) => {
    const out = [];
    const r = d.createRange();
    const marche = d.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = marche.nextNode(); n; n = marche.nextNode())
      for (const m of n.textContent.matchAll(/\S+/g)) {
        r.setStart(n, m.index);
        r.setEnd(n, m.index + m[0].length);
        const rects = r.getClientRects();
        if (rects.length === 1) out.push({ mot: m[0], b: rects[0], el: n.parentElement });
        else
          /* un mot coupé sur deux lignes (une adresse longue) : lettre par lettre */
          for (let i = 0; i < m[0].length; i++) {
            r.setStart(n, m.index + i);
            r.setEnd(n, m.index + i + 1);
            const b = r.getClientRects()[0];
            if (b) out.push({ mot: m[0][i], b, el: n.parentElement });
          }
      }
    return out;
  };
  const dessinerStory = async () => {
    await d.fonts.ready;
    const box = $(".pf-story-img", story);
    const R = box.getBoundingClientRect();
    if (!R.width) throw new Error();
    const k = LARGEUR_STORY / R.width;
    const W = LARGEUR_STORY;
    const H = Math.round(R.height * k);
    const c = d.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    const v = (n) => getComputedStyle(box).getPropertyValue(n).trim();
    /* le fond, de bas en haut : le dégradé à 160°, la lueur en haut à droite, le voile sous le texte */
    const a = (160 * Math.PI) / 180;
    const L = Math.abs(W * Math.sin(a)) + Math.abs(H * Math.cos(a));
    const [dx, dy] = [(Math.sin(a) * L) / 2, (-Math.cos(a) * L) / 2];
    const fond = g.createLinearGradient(W / 2 - dx, H / 2 - dy, W / 2 + dx, H / 2 + dy);
    fond.addColorStop(0, v("--c-from"));
    fond.addColorStop(1, v("--c-to"));
    g.fillStyle = fond;
    g.fillRect(0, 0, W, H);
    const [rx, ry] = [1.2 * W, 0.9 * H];
    g.save();
    g.translate(0.85 * W, 0.1 * H);
    g.scale(1, ry / rx);
    const lueur = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    lueur.addColorStop(0, v("--c-glow"));
    lueur.addColorStop(0.6, sansCouleur(g, v("--c-glow")));
    g.fillStyle = lueur;
    g.fillRect(-0.85 * W, (-0.1 * H * rx) / ry, W, (H * rx) / ry);
    g.restore();
    const teinte = v("--c-voile");
    if (teinte && !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(teinte)) {
      const voile = g.createLinearGradient(0, H, 0, 0);
      voile.addColorStop(0, teinte);
      voile.addColorStop(0.4, teinte);
      voile.addColorStop(0.8, sansCouleur(g, teinte));
      g.fillStyle = voile;
      g.fillRect(0, 0, W, H);
    }
    const ici = (b) => [(b.left - R.left) * k, (b.top - R.top) * k, b.width * k, b.height * k];
    /* le logo : ses tracés, sans image (le dessin reste lisible par la page) */
    const logo = $(".pf-story-logo", box);
    const sym = d.getElementById("logo");
    if (logo && sym?.viewBox?.baseVal) {
      const [x, y, w, h] = ici(logo.getBoundingClientRect());
      const vb = sym.viewBox.baseVal;
      const s = Math.min(w / vb.width, h / vb.height);
      const st = getComputedStyle(logo);
      const anneau = st.getPropertyValue("--logo-anneau").trim() || st.color;
      g.save();
      g.translate(x + (w - vb.width * s) / 2, y + (h - vb.height * s) / 2);
      g.scale(s, s);
      for (const t of sym.querySelectorAll("path")) {
        g.fillStyle = (t.getAttribute("style") || "").includes("--logo-anneau") ? anneau : st.color;
        g.fill(new Path2D(t.getAttribute("d")));
      }
      g.restore();
    }
    /* l'adresse, sur sa pastille blanche */
    const pastille = $(".pf-story-u", box);
    if (pastille) {
      const [x, y, w, h] = ici(pastille.getBoundingClientRect());
      g.fillStyle = getComputedStyle(pastille).backgroundColor;
      g.beginPath();
      if (g.roundRect) g.roundRect(x, y, w, h, parseFloat(getComputedStyle(pastille).borderTopLeftRadius) * k);
      else g.rect(x, y, w, h);
      g.fill();
    }
    /* les textes, mot par mot */
    for (const { mot, b, el } of motsDe(box)) {
      const st = getComputedStyle(el);
      g.font = `${st.fontStyle} ${st.fontWeight} ${parseFloat(st.fontSize) * k}px ${st.fontFamily}`;
      if ("letterSpacing" in g) g.letterSpacing = st.letterSpacing === "normal" ? "0px" : parseFloat(st.letterSpacing) * k + "px";
      g.fillStyle = st.color;
      const [x, y] = ici(b);
      g.fillText(mot, x, y + g.measureText(mot).fontBoundingBoxAscent);
    }
    const blob = await new Promise((ok, ko) => c.toBlob((x) => (x ? ok(x) : ko(new Error())), "image/png"));
    return new File([blob], `${adresse().split(".")[0] || "evoly"}-story.png`, { type: "image/png" });
  };
  let storyPrete = null;
  const direStory = (texte) => {
    const k = $("[data-story-k]", story);
    if (k) k.textContent = texte;
  };
  const telecharger = (f) => {
    const u = URL.createObjectURL(f);
    const a = Object.assign(d.createElement("a"), { href: u, download: f.name });
    d.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
    direStory("L’image est dans vos téléchargements, prête pour la story.");
  };
  $$("[data-story]").forEach((b) =>
    b.addEventListener("click", () => {
      direStory("");
      story.showModal();
      storyPrete = dessinerStory().catch(() => null);
    }),
  );
  story?.addEventListener("click", async (e) => {
    if (e.target.closest("[data-story-x]")) return story.close();
    const ok = e.target.closest("[data-story-ok]");
    if (!ok) return;
    ok.disabled = true;
    const f = await (storyPrete || (storyPrete = dessinerStory().catch(() => null)));
    ok.disabled = false;
    if (!f) return direStory("L’image n’a pas pu être créée. Réessayez.");
    if (navigator.canShare?.({ files: [f] }))
      try {
        await navigator.share({ files: [f] });
        return direStory(`C’est fait${nbsp}: l’image est prête pour votre story.`);
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    telecharger(f);
  });

  /* La première vente (ou réservation), fêtée une fois : la page restée ouverte après la publication la guette toutes
     les 20 secondes, tant qu'elle est visible et que la vente est ouverte */
  const toast = $("[data-premier-toast]");
  let guet = 0;
  const montrerPremiere = (v) => {
    if (!toast) return;
    const nom = S.nom.trim() || "votre événement";
    const qui = [v.prenom, v.nom].filter(Boolean).join(" ") || "Quelqu’un";
    const n = Number(v.billets) || 1;
    const vendu = p() > 0;
    $("[data-premier-t]", toast).textContent = vendu ? "Première vente" : "Première réservation";
    $("[data-premier-k]", toast).textContent = vendu
      ? n > 1
        ? `${qui} a pris ${n}${nbsp}billets pour ${nom}.`
        : `${qui} a pris un billet pour ${nom}.`
      : n > 1
        ? `${qui} a réservé ${n}${nbsp}places pour ${nom}.`
        : `${qui} a réservé une place pour ${nom}.`;
    toast.hidden = false;
    const ic = $(".state-ic", toast).getBoundingClientRect();
    feter(ic.left + ic.width / 2, ic.top + ic.height / 2);
  };
  const guetter = () => {
    if (guet || !S.vente || !S.evt?.id || !toast) return;
    guet = setInterval(async () => {
      if (d.hidden) return;
      let r;
      try {
        r = await appel(`/api/start/evenement/${encodeURIComponent(S.evt.id)}`);
      } catch {
        return;
      }
      if (!r.ok || !r.data.premiere) return;
      clearInterval(guet);
      montrerPremiere(r.data.premiere);
    }, 20000);
  };
  $("[data-premier-x]", toast || d)?.addEventListener("click", () => {
    toast.hidden = true;
    $("#pf-ligne-t")?.focus({ preventScroll: true });
  });

  /* Une gerbe de « + » roses, moins d'une seconde, une fois par moment (retenue le 20 décembre) ; rien sous
     « mouvement réduit » */
  const feter = (x, y, badge = false) => {
    if (mqReduce.matches) return;
    const z = d.createElement("div");
    z.className = "pf-fete";
    z.setAttribute("aria-hidden", "true");
    z.style.left = x + "px";
    z.style.top = y + "px";
    const N = 14;
    for (let i = 0; i < N; i++) {
      const plus = d.createElement("i");
      const a = (i / N) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const r = 46 + Math.random() * 58;
      plus.style.setProperty("--t", 10 + Math.round(Math.random() * 9) + "px");
      z.append(plus);
      plus.animate(
        [
          { transform: "translate(0, 0) scale(0.3) rotate(0deg)", opacity: 0 },
          { opacity: 1, offset: 0.15 },
          { opacity: 1, offset: 0.6 },
          {
            transform: `translate(${(Math.cos(a) * r).toFixed(1)}px, ${(Math.sin(a) * r - 14).toFixed(1)}px) scale(1) rotate(${Math.round((Math.random() - 0.5) * 90)}deg)`,
            opacity: 0,
          },
        ],
        { duration: 700 + Math.random() * 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
      );
    }
    d.body.append(z);
    setTimeout(() => z.remove(), 1000);
    if (badge)
      $$("[data-statut]").forEach((el) =>
        el.animate([{ transform: "scale(0.88)" }, { transform: "scale(1)" }], {
          duration: 300,
          easing: "cubic-bezier(0.34, 1.56, 0.64, 1)",
        }),
      );
  };

  /* ---------- « Voir ma page » : la page telle que les acheteurs la verront ---------- */
  /* La copie de la page est inerte : pour un lecteur d'écran, un résumé de ce qu'elle montre */
  const resumeVoir = () => {
    const t = (k) => ($(`[data-o="${k}"]`)?.textContent || "").trim();
    const quand = (S.date ? fmtPhrase(lire(S.date)) : "date à choisir") + t("heure");
    const lieu = S.lieu ? lieuCourt(S.lieu) : "lieu à choisir";
    const prix = p() ? `entrée à ${eur(p())}` : aFixer() ? "prix à fixer" : "entrée gratuite";
    const org = S.org.trim() || "votre organisation, nom à choisir";
    return `Aperçu de la page${nbsp}: ${t("nom")}, ${quand}, ${lieu}, ${prix}, organisé par ${org}.`;
  };
  const voir = $("#pf-voir");
  const ajusterVoir = () => {
    const large = $(".pf-voir-in", voir).clientWidth - 2;
    const z = Math.max(0.4, Math.min(0.78, (innerHeight - 260) / 852, large / 393));
    voir.style.setProperty("--vz", z.toFixed(3));
  };
  $$("[data-voir]").forEach((b) => {
    b.hidden = false;
    b.addEventListener("click", () => {
      const zone = $("[data-voir-ecran]", voir);
      zone.replaceChildren();
      const ecran = $(".pf-vis-wrap .it-phone .screen");
      if (ecran) {
        const copie = ecran.cloneNode(true);
        copie.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
        $$(".status, .home-ind", copie).forEach((el) => el.setAttribute("aria-hidden", "true"));
        zone.append(copie);
      }
      const resume = $("[data-voir-resume]", voir);
      if (resume) resume.textContent = resumeVoir();
      voir.showModal();
      ajusterVoir();
    });
  });
  voir?.addEventListener("click", (e) => {
    if (!e.target.closest("[data-voir-x]")) return;
    voir.close();
  });
  voir?.addEventListener("close", () => $("[data-voir-ecran]", voir).replaceChildren());

  /* Le brouillon repris : l'heure, le lieu et les questions passées (« Plus tard » compris) ; le nom, la date, le
     prix et la couleur viennent de l'adresse, comme depuis la barre */
  function reprendre(b) {
    if (!b || norm(b.nom) !== norm(S.nom.trim()) || (b.date || "") !== (S.date || "")) return false;
    if (typeof b.heure === "string" && /^\d{2}:\d{2}$/.test(b.heure)) {
      S.heure = b.heure;
      marquerHeure(b.heure);
    }
    if (b.lieu && typeof b.lieu === "object" && typeof b.lieu.name === "string") {
      S.lieu = b.lieu;
      montrerLieu(b.lieu);
    }
    if (!S.prix && typeof b.prix === "string" && prixValide(b.prix)) S.prix = b.prix;
    (Array.isArray(b.passes) ? b.passes : []).forEach((k) => typeof k === "string" && S.passes.add(k));
    peindre();
    return true;
  }

  /* ---------- Au chargement ---------- */
  A.date.value = S.date;
  rendre();
  /* Rien de saisi dans la barre : le nom, la date et le prix s'ouvrent en tête */
  if (vide) $$("[data-essentiel-box], [data-vide-seul]").forEach((x) => (x.hidden = false));
  $$("[data-si]").forEach((x) => (x.hidden = x.dataset.si !== (vide ? "vide" : "barre")));
  peindre();
  appliquer();
  const repris = reprendre(brouillon0);
  brouillonPret = true;
  garderBrouillon();
  if (etapes.length) {
    /* Revenue de Google ou d'Apple, la page connecte elle-même (plus bas) : la question du compte n'a pas à chercher la
       session de son côté, elle créait parfois l'événement une deuxième fois */
    if (retour) sessionVue = true;
    pile = typeof history.state?.pf === "number" ? history.state.pf : 0;
    /* Rechargée, la page rouvre la question où l'on était ; revenue de Google ou d'Apple, celle du compte ; un
       brouillon repris depuis l'accueil, la première question sans réponse */
    let etapeRetour = "";
    try {
      etapeRetour = sessionStorage.getItem("evoly-start-etape") || "";
    } catch {}
    const ou = retour || Q.get("erreur") ? etapeRetour || "compte" : repris ? history.state?.etape : "";
    aller(ordre.includes(ou) ? ou : ordre.find((k) => !S.passes.has(k)) || ordre[ordre.length - 1], false, "replace");
    if (Q.get("erreur")) erreurCompte(comptes[0], "La connexion n’a pas abouti. Réessayez, ou recevez un code par e-mail.");
  }
  /* Revenue de Google ou d'Apple : le compte est là, la création suit */
  if (retour) {
    const box = $(".pf-step:not([hidden]) [data-compte]") || comptes[0];
    etat(box, "verif");
    connecte(box, retour);
  }
  completer();
  ajuster();
  /* retour et erreur quittent l'adresse : un rechargement ne relance pas la création */
  if (["retour", "erreur"].some((k) => Q.has(k))) {
    const q = new URLSearchParams(location.search);
    ["retour", "erreur"].forEach((k) => q.delete(k));
    try {
      history.replaceState(history.state, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash);
    } catch {}
  }

  /* ---------- L'arrivée depuis la page d'accueil ----------
     L'accueil a effacé le titre et la barre, l'iPhone et le billet sont restés en place : la page naît avec eux au même
     endroit et à la même inclinaison (sc, t), puis les glisse à leur place pendant que la question arrive et que les
     trois repères de la barre se remplissent. Ailleurs qu'à l'ordinateur, ou sans place transmise : un fondu. Sous
     « mouvement réduit », rien de tout cela (la classe pf-arrive n'est pas posée). */
  const arrivee = () => {
    if (!root.classList.contains("pf-arrive")) return;
    let pass = null;
    const g = (Q.get("sc") || "").split(",").map(Number);
    const a = (Q.get("t") || "").split(",").map(Number);
    const vis = $(".pf-vis-wrap .hx-vis");
    const ip = vis && $(".it-phone .ip", vis);
    if (g.length === 4 && g.every(Number.isFinite) && g[2] > 0 && vis && vis.offsetWidth > 0 && ip) {
      const rig = $(".sc-rig", vis);
      const sc = $(".sc", vis);
      if (a.length === 5 && a.every(Number.isFinite)) {
        rig.style.transition = "none";
        sc.style.transition = "none";
        ["--rx", "--ry", "--rz"].forEach((k, j) => rig.style.setProperty(k, a[j] + "deg"));
        sc.style.setProperty("--px", String(a[3]));
        sc.style.setProperty("--py", String(a[4]));
      }
      const e0 = vis.getBoundingClientRect();
      const r0 = ip.getBoundingClientRect();
      const s = g[2] / r0.width;
      const tx = g[0] - e0.left - s * (r0.left - e0.left);
      const ty = g[1] - e0.top - s * (r0.top - e0.top);
      vis.style.transformOrigin = "0 0";
      vis.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${s.toFixed(4)})`;
      vis.style.opacity = "1";
      /* Le billet : l'accueil et le parcours ne le placent pas tout à fait au même endroit par rapport à l'iPhone (les
         scènes n'ont pas les mêmes proportions). Il part de la place qu'il avait sur l'accueil (sp), mesurée ici, puis
         rejoint la sienne pendant la glissade, au lieu de sauter de 30 à 40 px. */
      const sp = (Q.get("sp") || "").split(",").map(Number);
      pass = $(".it-pass", vis);
      const pz = pass && $(".pz", pass);
      if (pz && sp.length === 4 && sp.every(Number.isFinite) && sp[2] > 0) {
        const ou = () => pz.getBoundingClientRect();
        pass.style.transition = "none";
        pass.style.translate = "0px 0px";
        const r1 = ou();
        pass.style.translate = "100px 0px";
        const kx = (ou().left - r1.left) / 100 || 1;
        pass.style.translate = "0px 100px";
        const ky = (ou().top - r1.top) / 100 || 1;
        let x = (sp[0] - r1.left) / kx;
        let y = (sp[1] - r1.top) / ky;
        pass.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
        const r2 = ou();
        x += (sp[0] - r2.left) / kx;
        y += (sp[1] - r2.top) / ky;
        pass.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
      } else pass = null;
      root.classList.add("pf-flip");
      vis.getBoundingClientRect();
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          vis.style.transition = "transform 0.64s cubic-bezier(0.22, 1, 0.36, 1)";
          vis.style.transform = "";
          if (pass) {
            pass.style.transition = "transform 0.9s var(--e-folde), translate 0.64s cubic-bezier(0.22, 1, 0.36, 1)";
            pass.style.translate = "0px 0px";
          }
          rig.style.transition = "";
          sc.style.transition = "";
          ["--rx", "--ry", "--rz"].forEach((k) => rig.style.removeProperty(k));
          sc.style.removeProperty("--px");
          sc.style.removeProperty("--py");
        }),
      );
    }
    S.retenue = true;
    majEtapes();
    requestAnimationFrame(() => {
      root.classList.add("pf-go");
      setTimeout(() => {
        S.retenue = false;
        majEtapes();
      }, 80);
    });
    setTimeout(() => {
      root.classList.remove("pf-arrive", "pf-go", "pf-flip");
      if (vis) vis.style.cssText = "";
      if (pass) {
        pass.style.removeProperty("transition");
        pass.style.removeProperty("translate");
      }
    }, 1400);
  };
  arrivee();
  /* sc, t et sp (la place et l'inclinaison de l'iPhone, la place du billet) quittent l'adresse ; depuis et les valeurs
     de la barre restent (un rechargement ne rejoue pas l'arrivée : la page lit le type de navigation). La page de
     l'historique garde son état (la question où l'on est). */
  if (["sc", "t", "sp"].some((k) => Q.has(k))) {
    const q = new URLSearchParams(location.search);
    ["sc", "t", "sp"].forEach((k) => q.delete(k));
    try {
      history.replaceState(history.state, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash);
    } catch {}
  }
})();
