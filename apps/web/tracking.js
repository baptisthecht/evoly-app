/* Mesure d'audience et publicité du site vitrine (docs/TRACKING.md, RG-RGPD-04) : les règles, les cookies et le bandeau
   de l'application (domaine evoly.me, consentement de version 2, textes de packages/i18n posés par build.py dans
   #suivi-conf). Sans accord, rien n'est déposé sur l'appareil : PostHog mesure sans cookie (visiteurs du jour comptés
   par une empreinte qu'il calcule lui-même), Google n'est pas chargé autrement qu'en mode refusé. Avec l'accord
   « Mesure d'audience » : PostHog complet (cookie sur tout evoly.me, sessions rejouées sans les saisies) et Google
   Analytics ; avec « Publicité » : Google Ads. Les outils ne sont chargés que sur evoly.me : jamais dans un aperçu ni
   un test, ni sur un appareil d'Evoly (RG-RGPD-07). Le bandeau, lui, est partout, sauf de lui-même sur les pages
   légales. */
(() => {
  const d = document;
  let conf = {};
  try {
    conf = JSON.parse(d.getElementById("suivi-conf")?.textContent || "{}");
  } catch {}
  const t = conf.textes || {};
  const base = (conf.base || "evoly.me").split(":")[0];
  const hote = location.hostname;
  const surEvoly = hote === base || hote.endsWith("." + base);
  const domaine = surEvoly ? "; Domain=." + base : "";
  // CONSENT_VERSION de packages/core/src/tracking.ts : un choix vaut pour le site et l'app
  const VERSION = 2;
  const UN_AN = 31536000;
  const QUATRE_VINGT_DIX_JOURS = 7776000;

  // Les cookies peuvent être interdits ou ignorés (un aperçu dans le cadre d'un autre site, comme un artefact sur
  // claude.ai) : le bandeau marche quand même, et le choix est gardé pour la visite (visite, garder)
  const biscuits = () => {
    try {
      return d.cookie;
    } catch {
      return "";
    }
  };
  const lire = (n) => {
    const m = biscuits().match(new RegExp("(?:^|; )" + n + "=([^;]*)"));
    return m ? m[1] : null;
  };
  const ecrire = (n, v, age) => {
    try {
      d.cookie = `${n}=${v}; Max-Age=${age}; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}${domaine}`;
    } catch {}
  };
  // Sans cookie qui tienne, le choix est gardé dans l'onglet (sessionStorage) le temps de la visite, sinon le bandeau
  // reviendrait à chaque page ; sur evoly.me, le cookie tient et rien d'autre n'est écrit
  const visite = () => {
    try {
      return sessionStorage.getItem("evoly_consent");
    } catch {
      return null;
    }
  };
  const garder = (v) => {
    ecrire("evoly_consent", v, UN_AN);
    if (biscuits().split("; ").includes(`evoly_consent=${v}`)) return;
    try {
      sessionStorage.setItem("evoly_consent", v);
    } catch {}
  };
  const accord = () => {
    try {
      const c = JSON.parse(
        decodeURIComponent(lire("evoly_consent") ?? visite() ?? ""),
      );
      const valable =
        c &&
        c.v === VERSION &&
        typeof c.analytics === "boolean" &&
        typeof c.ads === "boolean" &&
        typeof c.at === "string";
      return valable ? c : null;
    } catch {
      return null;
    }
  };

  /* ---------- Un appareil d'Evoly n'est pas compté (RG-RGPD-07), ici comme dans l'app : ?interne=oui pose son cookie pour
     un an, ?interne=non l'enlève. C'est le serveur qui l'écrit (ops/Caddyfile), Safari ne gardant que sept jours celui
     d'un script ; le script ne s'en charge que là où le serveur ne l'a pas fait (un aperçu) ---------- */
  const interne = () => biscuits().split("; ").includes("evoly_interne=1");
  const demande = new URLSearchParams(location.search).get("interne");
  if (demande === "oui" && !interne()) ecrire("evoly_interne", "1", UN_AN);
  if (demande === "non" && interne()) ecrire("evoly_interne", "", 0);
  const compte = surEvoly && !interne();

  /* ---------- Google Analytics 4 et Google Ads, mode Consentement v2 : tout refusé tant que rien n'est choisi ---------- */
  const signaux = (c) => {
    const a = c && c.analytics ? "granted" : "denied";
    const p = c && c.ads ? "granted" : "denied";
    return {
      analytics_storage: a,
      ad_storage: p,
      ad_user_data: p,
      ad_personalization: p,
    };
  };
  const c0 = accord();
  // Les deux outils se chargent une fois la page affichée (après « load », quand le navigateur est libre) : ils ne
  // prennent rien au rendu (docs/SEO.md, « Vitesse »). Ce qui leur est demandé avant attend dans leur file.
  const apres = (f) => {
    const libre = () =>
      window.requestIdleCallback
        ? requestIdleCallback(f, { timeout: 3000 })
        : setTimeout(f, 200);
    if (d.readyState === "complete") libre();
    else window.addEventListener("load", libre, { once: true });
  };
  if (compte && (conf.ga || conf.ads)) {
    window.dataLayer = window.dataLayer || [];
    window.gtag =
      window.gtag ||
      function () {
        window.dataLayer.push(arguments);
      };
    gtag("consent", "default", { ...signaux(c0), wait_for_update: 500 });
    gtag("set", "ads_data_redaction", true);
    gtag("set", "url_passthrough", true);
    gtag("js", new Date());
    if (conf.ga) gtag("config", conf.ga, { anonymize_ip: true });
    if (conf.ads) gtag("config", conf.ads);
    const s = d.createElement("script");
    s.async = true;
    s.src =
      "https://www.googletagmanager.com/gtag/js?id=" +
      encodeURIComponent(conf.ga || conf.ads);
    apres(() => d.head.appendChild(s));
  }

  /* ---------- Source de la première visite (acquisitionFromVisit du cœur), gardée 90 jours avec un accord ---------- */
  const borne = (v, n = 120) => {
    v = (v || "").replace(/[\u0000-\u001f<>"'`]/g, "").trim();
    return v ? v.slice(0, n) : null;
  };
  const source = (c) => {
    if (!c || (!c.analytics && !c.ads)) {
      if (lire("evoly_src")) ecrire("evoly_src", "", 0);
      return;
    }
    let cur = null;
    try {
      cur = JSON.parse(decodeURIComponent(lire("evoly_src") || ""));
    } catch {}
    if (cur && cur.source) {
      if (!c.ads && (cur.gclid || cur.gbraid || cur.wbraid)) {
        delete cur.gclid;
        delete cur.gbraid;
        delete cur.wbraid;
        ecrire(
          "evoly_src",
          encodeURIComponent(JSON.stringify(cur)),
          QUATRE_VINGT_DIX_JOURS,
        );
      }
      return;
    }
    const q = new URLSearchParams(location.search);
    let ref = null;
    try {
      ref = d.referrer ? new URL(d.referrer).hostname.toLowerCase() : null;
    } catch {}
    if (
      ref &&
      (ref === base || ref.endsWith("." + base) || ref === "localhost")
    )
      ref = null;
    const gclid = borne(q.get("gclid"));
    const a = {
      source:
        borne(q.get("utm_source")) || (gclid ? "google" : ref || "direct"),
      medium:
        borne(q.get("utm_medium")) ||
        (gclid
          ? "cpc"
          : ref
            ? /(^|\.)google\.|bing\.|duckduckgo\.|ecosia\.|qwant\./.test(ref)
              ? "organic"
              : "referral"
            : "none"),
      campaign: borne(q.get("utm_campaign")),
      term: borne(q.get("utm_term")),
      content: borne(q.get("utm_content")),
      referrer: ref,
      landing: borne(location.pathname, 200) || "/",
      firstAt: new Date().toISOString(),
    };
    if (c.ads)
      for (const k of ["gclid", "gbraid", "wbraid"]) {
        const v = borne(q.get(k));
        if (v) a[k] = v.replace(/[^\w-]/g, "").slice(0, 120);
      }
    ecrire(
      "evoly_src",
      encodeURIComponent(JSON.stringify(a)),
      QUATRE_VINGT_DIX_JOURS,
    );
  };
  source(c0);

  /* ---------- PostHog, région UE, par le relais d'evoly.me (ops/Caddyfile) : réglages de posthogConfig dans l'app ---------- */
  // Adresse transmise : paramètres de campagne (utm_*) seulement, sans ancre ; un lien mailto: ou tel:, son type seul
  // (cleanUrl de packages/core/src/tracking.ts)
  const RELATIF = "http://relatif.invalid";
  const propre = (brut) => {
    if (!brut) return brut;
    let u;
    try {
      u = new URL(brut, RELATIF);
    } catch {
      return "";
    }
    if (u.protocol !== "http:" && u.protocol !== "https:") return u.protocol;
    u.search = new URLSearchParams(
      [...u.searchParams].filter(([k]) => /^utm_[a-z]+$/.test(k)),
    ).toString();
    u.hash = "";
    return u.origin === RELATIF ? u.pathname + u.search : u.toString();
  };
  const CLE_URL = /url|referrer|pathname|href/i;
  const objet = (v) => !!v && typeof v === "object";
  const adresses = (sac) => {
    for (const [k, v] of Object.entries(sac))
      if (typeof v === "string" && CLE_URL.test(k)) sac[k] = propre(v);
  };
  // Dernier contrôle de chaque événement (scrubEvent du cœur) : adresses des propriétés, des éléments cliqués et des
  // enregistrements de session réduites aux paramètres de campagne ; rien depuis un appareil d'Evoly, même s'il ne l'est
  // devenu qu'une fois PostHog chargé (dans un autre onglet)
  const nettoyer = (e) => {
    if (!e || interne()) return null;
    for (const sac of [e.properties, e.$set, e.$set_once])
      if (objet(sac)) adresses(sac);
    const p = e.properties;
    if (objet(p)) {
      if (Array.isArray(p.$elements))
        for (const el of p.$elements) if (objet(el)) adresses(el);
      if (typeof p.$elements_chain === "string")
        p.$elements_chain = p.$elements_chain.replace(
          /([\w$-]+)="((?:[^"\\]|\\.)*)"/g,
          (paire, k, v) => (CLE_URL.test(k) ? `${k}="${propre(v)}"` : paire),
        );
      if (Array.isArray(p.$snapshot_data))
        for (const s of p.$snapshot_data) {
          if (!objet(s) || !objet(s.data)) continue;
          if (typeof s.data.href === "string")
            s.data.href = propre(s.data.href);
          if (objet(s.data.payload)) adresses(s.data.payload);
        }
    }
    return e;
  };
  // Au retrait de l'accord, tout ce que PostHog gardait sur l'appareil est effacé
  const oublier = () => {
    try {
      for (const store of [localStorage, sessionStorage])
        for (const k of Object.keys(store))
          if (/^_*ph_/.test(k)) store.removeItem(k);
    } catch {}
    for (const c of biscuits().split("; ")) {
      const n = c.split("=")[0];
      if (!/^_*ph_/.test(n)) continue;
      ecrire(n, "", 0);
      try {
        d.cookie = `${n}=; Max-Age=0; Path=/`;
      } catch {}
    }
  };
  let ph = null;
  const accorder = () => {
    if (!ph) return;
    const c = accord();
    if (!c || !c.analytics) {
      ph.stopSessionRecording();
      if (ph.has_opted_in_capturing()) {
        ph.opt_out_capturing();
        oublier();
      }
      return;
    }
    if (!ph.has_opted_in_capturing()) ph.opt_in_capturing();
    ph.startSessionRecording();
  };
  // Chaque réponse au bandeau, comptée une fois, même donnée avant que PostHog soit là (il attend la fin de la page) :
  // ses clics automatiques, eux, manqueraient les réponses les plus rapides
  const reponses = [];
  const compter = () => {
    if (ph) for (const r of reponses.splice(0)) ph.capture("consent_choice", r);
  };
  const reglages = () => ({
    api_host: "/relais",
    ui_host: "https://eu.posthog.com",
    defaults: "2026-08-30",
    cookieless_mode: "on_reject",
    opt_out_capturing_by_default: true,
    person_profiles: "identified_only",
    disable_session_recording: true,
    enable_recording_console_log: false,
    session_recording: {
      maskAllInputs: true,
      maskCapturedNetworkRequestFn: (r) => ({ ...r, name: propre(r.name) }),
    },
    before_send: nettoyer,
    loaded: (p) => {
      ph = p;
      accorder();
      compter();
    },
  });
  if (compte && conf.posthog) {
    const s = d.createElement("script");
    s.id = "evoly-posthog";
    s.async = true;
    s.src = "/relais/static/array.js";
    s.onload = () => window.posthog?.init(conf.posthog, reglages());
    apres(() => d.head.appendChild(s));
  }

  /* ---------- Le bandeau des cookies, le même que dans l'app (ConsentBanner.tsx) : une carte qui flotte en bas, sans
     voile. La page reste vivante et la carte reste là jusqu'à la réponse. « Accepter » est le bouton principal,
     « Refuser » le bouton secondaire, même taille et même rang ; sous « Personnaliser », rien de coché d'avance.
     « Gérer les cookies » la rouvre à tout moment, avec une croix qui ne change rien ---------- */
  const racine = d.documentElement;
  const langue = (racine.lang || "fr").slice(0, 2);
  let boite = null;
  let ecran = "question"; // ou « detail », après « Personnaliser »
  let pose = 0; // quand cet écran est apparu
  let retour = null; // « Gérer les cookies », à qui le focus est rendu ; aucun quand la question se pose d'elle-même
  let applique = c0?.at; // le choix dont Google et PostHog tiennent compte sur cette page
  let oublie = null; // arrête ce qui suit la carte : sa taille, celle de l'écran, le clavier du téléphone
  const anime = () =>
    matchMedia("(prefers-reduced-motion: no-preference)").matches;

  const esc = (s) =>
    String(s || "").replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
    );
  // La politique cookies : l'adresse du lien « Cookies » du pied (relative dans un aperçu) et sa langue
  const politique = (texte) => {
    const pied = d.querySelector('footer a[href*="cookies/"]');
    const adresse = pied ? pied.getAttribute("href") : "/cookies/";
    const lg = pied
      ? pied.getAttribute("hreflang")
      : langue === "fr"
        ? ""
        : "fr";
    return `<a href="${esc(adresse)}"${lg ? ` hreflang="${esc(lg)}"` : ""}>${texte}</a>`;
  };
  // Dans une phrase de packages/i18n : <policy> mène à la politique, <keep> ne se coupe pas
  const riche = (s) =>
    esc(s)
      .replace(/&lt;policy&gt;(.*?)&lt;\/policy&gt;/g, (_, x) => politique(x))
      .replace(
        /&lt;keep&gt;(.*?)&lt;\/keep&gt;/g,
        '<span class="ck-nc">$1</span>',
      );
  // Chaque bouton porte son action, la même dans les 7 langues : les clics automatiques de PostHog la gardent
  const action = (a) =>
    `type="button" data-ck-a="${a}" data-ph-capture-attribute-consent_choice="${a}"`;
  const bouton = (a, texte, genre) =>
    `<button class="btn btn-${genre}" ${action(a)}>${esc(texte)}</button>`;
  // La croix : sur la carte rouverte, elle ferme sans rien changer. En italien, tant qu'aucun choix n'est gardé, elle est
  // là dès la question et vaut refus (la règle de l'autorité italienne)
  const croix = () => {
    const refuse = langue === "it" && !accord();
    if (!refuse && !retour) return "";
    return `<button class="ck-x" ${action(refuse ? "refuse" : "close")} aria-label="${esc(refuse ? t.closeRefuse : t.close)}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5 19 19M19 5 5 19" /></svg></button>`;
  };
  const rangee = (id, titre, aide, oui) =>
    `<label class="ck-r"><span><b id="ck-n-${id}">${esc(titre)}</b><small id="ck-s-${id}">${esc(aide)}</small></span><input class="switch" type="checkbox" role="switch" data-ck="${id}" aria-labelledby="ck-n-${id}" aria-describedby="ck-s-${id}"${oui ? " checked" : ""} /></label>`;
  const question = (x) =>
    `<div class="ck-corps"><p class="ck-q" id="ck-t">${esc(t.question)}</p><p class="ck-p">${riche(t.body)}</p></div>` +
    `<div class="ck-b">${bouton("refuse", t.refuse, "secondary")}${bouton("accept", t.accept, "primary")}<button class="ck-l" ${action("customize")}>${esc(t.customize)}</button></div>${x}`;
  const detail = (x) => {
    const c = accord() || { analytics: false, ads: false };
    return (
      `<div class="ck-corps"><div class="ck-tete"><p class="ck-t" id="ck-t" tabindex="-1">${esc(t.title)}</p>${politique(esc(t.policy))}${x}</div>` +
      `<div class="ck-c"><div class="ck-r"><p><b>${esc(t.necessary)}</b><span>${esc(t.always)}</span></p><small>${esc(t.necessaryHint)}</small></div>` +
      rangee("analytics", t.analytics, t.analyticsHint, c.analytics) +
      rangee("ads", t.ads, t.adsHint, c.ads) +
      `</div></div><div class="ck-b">${bouton("refuse_all", t.refuseAll, "secondary")}${bouton("accept_all", t.acceptAll, "secondary")}${bouton("save", t.save, "primary")}</div>`
    );
  };

  // Sa hauteur, pour ce qui flotte déjà en bas, la fin de la page et ce qui reçoit le focus (suivi.css). Texte très
  // agrandi ou petit téléphone couché : si la question laissait moins de 12 rem à la page, elle se poserait en haut au
  // lieu de la couvrir
  const mesurer = () => {
    const h = boite.offsetHeight;
    const rem = parseFloat(getComputedStyle(racine).fontSize);
    if (ecran === "question")
      boite.classList.toggle("ck-flux", racine.clientHeight - h < 12 * rem);
    racine.style.setProperty("--ck-h", h + "px");
    racine.classList.toggle("ck-ici", !boite.classList.contains("ck-flux"));
  };
  // La page d'avant était à nous : la question y était déjà, elle ne remonte pas du bord à chaque page
  const dejaLa = () => {
    try {
      const avant = new URL(d.referrer).hostname;
      return avant === hote || avant === base || avant.endsWith("." + base);
    } catch {
      return false;
    }
  };
  // Ce qui flotte au-dessus suit la carte au lieu de sauter
  const bouger = () => {
    if (!anime()) return;
    racine.classList.add("ck-bouge");
    setTimeout(() => racine.classList.remove("ck-bouge"), 300);
  };
  const remplir = (e) => {
    const x = croix();
    const dedans = boite.firstElementChild;
    ecran = e;
    pose = performance.now();
    if (retour) boite.classList.remove("ck-flux"); // « Gérer les cookies » l'ouvre en bas, là où on est dans la page
    dedans.className = `ck-in${e === "detail" ? " ck-d" : ""}${x ? " ck-croix" : ""}`;
    dedans.innerHTML = e === "detail" ? detail(x) : question(x);
    boite.setAttribute("data-ph-capture-attribute-consent_screen", e);
    bouger();
    mesurer();
  };
  const fermer = () => {
    const b = boite;
    // Tout en bas de la page, sa place reste jusqu'à la page suivante : rien ne bouge sous les yeux
    const reste = racine.scrollHeight - innerHeight - scrollY;
    if (!b.classList.contains("ck-flux") && reste < innerHeight - b.offsetTop)
      racine.classList.add("ck-reste");
    boite = null;
    oublie.abort();
    bouger();
    racine.classList.remove("ck-ici");
    if (retour && retour.isConnected) retour.focus({ preventScroll: true });
    retour = null;
    // Invisible, mais là encore un instant : le second clic d'un double clic n'atteint pas la page dessous
    b.classList.add("ck-part");
    setTimeout(() => {
      b.nextSibling.remove();
      b.remove();
    }, 300);
  };
  // La croix de la carte rouverte, ou Échap sous « Personnaliser » : rien ne change, et la question revient tant qu'elle
  // n'a pas sa réponse (sauf sur une page légale, où elle ne se pose pas d'elle-même)
  const laisser = () => {
    if (accord() || conf.legale) return fermer();
    const cible = retour;
    retour = null;
    remplir("question");
    (cible && cible.isConnected
      ? cible
      : boite.querySelector('[data-ck-a="customize"]')
    ).focus({ preventScroll: true });
  };
  const appliquer = (c) => {
    applique = c.at;
    if (window.gtag) gtag("consent", "update", signaux(c));
    source(c);
    accorder();
  };
  const enregistrer = (analytics, ads, choix) => {
    const c = { v: VERSION, analytics, ads, at: new Date().toISOString() };
    garder(encodeURIComponent(JSON.stringify(c)));
    reponses.push({
      consent_choice: choix,
      consent_screen: ecran,
      analytics,
      ads,
    });
    fermer(); // avant les outils : quoi qu'il leur arrive, la réponse est prise
    appliquer(c);
    compter();
  };
  const ouvrir = (e) => {
    const neuve = !boite;
    if (neuve) {
      boite = d.createElement("section");
      boite.className = !retour && dejaLa() ? "ck ck-la" : "ck";
      boite.setAttribute("aria-labelledby", "ck-t");
      boite.innerHTML = "<div></div>";
      // Au clavier et au lecteur d'écran, elle vient juste après « Aller au contenu »
      const sauter = d.querySelector("body > .skip");
      if (sauter) sauter.after(boite);
      else d.body.prepend(boite);
      const sol = d.createElement("div");
      sol.className = "ck-sol";
      boite.after(sol);
      suivre();
    }
    const avant = boite.offsetHeight;
    if (neuve || ecran !== e || retour) remplir(e);
    if (e !== "detail") return;
    // Le focus va au titre du choix par finalité : il est lu depuis son début
    const flux = boite.classList.contains("ck-flux");
    boite.querySelector("#ck-t").focus({ preventScroll: !flux });
    // Déjà là, la carte grandit vers le haut au lieu de sauter
    if (!neuve && !flux && anime())
      boite.animate(
        { translate: [`0 ${boite.offsetHeight - avant}px`, "0 0"] },
        { duration: 260, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
      );
  };
  const suivre = () => {
    const b = boite;
    oublie = new AbortController();
    const { signal } = oublie;
    b.addEventListener("click", (ev) => {
      // Un appui dans la demi-seconde visait ce qu'il y avait avant (la page, « Personnaliser » touché deux fois) : il ne
      // fait rien ; le clavier, lui, sait où il est
      if (boite !== b || (ev.detail && performance.now() - pose < 500))
        return ev.preventDefault();
      const a = ev.target.closest("[data-ck-a]")?.dataset.ckA;
      const coche = (id) => b.querySelector(`[data-ck="${id}"]`).checked;
      if (a === "refuse" || a === "refuse_all") enregistrer(false, false, a);
      else if (a === "accept" || a === "accept_all") enregistrer(true, true, a);
      else if (a === "save") enregistrer(coche("analytics"), coche("ads"), a);
      else if (a === "customize") ouvrir("detail");
      else if (a === "close") laisser();
    });
    b.addEventListener("keydown", (ev) => {
      if (boite === b && ev.key === "Escape" && ecran === "detail") laisser();
    });
    const taille = new ResizeObserver(mesurer);
    taille.observe(b);
    signal.addEventListener("abort", () => taille.disconnect());
    // La bande sous la carte (suivi.css) prend la couleur de la section qui y passe
    const grises = new Set();
    const bas = new IntersectionObserver(
      (vues) => {
        for (const v of vues)
          grises[v.isIntersecting ? "add" : "delete"](v.target);
        racine.classList.toggle("ck-gris", grises.size > 0);
      },
      { rootMargin: "-98% 0px 0px" },
    );
    for (const s of d.querySelectorAll(".pg-gris")) bas.observe(s);
    signal.addEventListener("abort", () => bas.disconnect());
    const saisie = () =>
      d.activeElement?.matches(
        'input:not([type="checkbox"], [type="radio"]), textarea',
      );
    // L'écran peut aussi changer de hauteur seul (une fenêtre, deux applications l'une sur l'autre)
    addEventListener("resize", () => saisie() || mesurer(), { signal });
    // Le clavier du téléphone fait remonter ce qui est fixé en bas : tant qu'il est ouvert, la carte s'écarte
    const vue = window.visualViewport;
    if (!vue) return;
    let plein = racine.clientHeight;
    let largeur = innerWidth;
    vue.addEventListener(
      "resize",
      () => {
        plein =
          innerWidth === largeur
            ? Math.max(plein, racine.clientHeight)
            : racine.clientHeight;
        largeur = innerWidth;
        b.classList.toggle(
          "ck-ecart",
          !!saisie() && vue.height * vue.scale < plein - 120,
        );
      },
      { signal },
    );
  };
  d.addEventListener("click", (e) => {
    const gerer = e.target.closest?.("[data-evoly-cookies]");
    if (!gerer) return;
    e.preventDefault();
    retour = gerer;
    ouvrir("detail");
  });
  // Une réponse donnée entre-temps (un autre onglet, ou la page retrouvée par « Précédent ») vaut ici aussi, que la carte
  // soit là ou non : un accord retiré ailleurs arrête la mesure ici
  const rejoindre = () => {
    const c = accord();
    if (!c || c.at === applique) return;
    if (boite) fermer();
    appliquer(c);
  };
  addEventListener("pageshow", (e) => e.persisted && rejoindre());
  d.addEventListener("visibilitychange", () => d.hidden || rejoindre());

  /* ---------- Vers la création (un lien, ou la barre de création) : « sign_up_start » pour Google, une fois par page,
     l'adresse nettoyée. Écouté avant les scripts de la page (à la capture, sur window), qui arrêtent le clic,
     emportent la saisie et partent eux-mêmes ---------- */
  const VERS_CREATION = /\/(register|inscription|start)(?:[?#/]|$)/;
  let parti = false;
  const depart = (url) => {
    if (parti || !window.gtag) return;
    parti = true;
    gtag("event", "sign_up_start", { link_url: propre(url) });
  };
  addEventListener("pageshow", (e) => {
    if (e.persisted) parti = false;
  });
  addEventListener(
    "click",
    (e) => {
      const lien = e.target.closest?.("a[href]");
      if (lien && VERS_CREATION.test(lien.getAttribute("href") || ""))
        depart(lien.href);
    },
    true,
  );
  addEventListener(
    "submit",
    (e) => {
      const f = e.target;
      if (
        f instanceof HTMLFormElement &&
        VERS_CREATION.test(f.getAttribute("action") || "")
      )
        depart(f.action);
    },
    true,
  );

  // La question se pose d'elle-même tant qu'aucun choix n'est gardé, jamais sur une page légale (la politique se lit
  // avant de répondre)
  if (!c0 && !conf.legale) ouvrir("question");

  /* ---------- La réponse à ?interne=…, pour l'équipe Evoly seule : en français partout, comme le back-office. La demande
     quitte l'adresse : partagée, elle marquerait l'appareil d'un autre ---------- */
  if (demande === "oui" || demande === "non") {
    const adresse = new URL(location.href);
    adresse.searchParams.delete("interne");
    history.replaceState(history.state, "", adresse);
    const avis = d.createElement("p");
    avis.className = "toast ck-avis";
    avis.lang = "fr";
    avis.dataset.theme = "nuit";
    avis.setAttribute("role", "status");
    avis.textContent = interne()
      ? "Cet appareil n’est plus compté dans les statistiques d’Evoly, pour un an."
      : "Cet appareil est compté dans les statistiques d’Evoly.";
    avis.addEventListener("animationend", () => avis.remove());
    d.body.append(avis);
  }
})();
