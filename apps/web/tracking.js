/* Mesure d'audience et publicité du site vitrine (docs/TRACKING.md, RG-RGPD-04) : les règles, les cookies et le bandeau
   de l'application (domaine evoly.me, consentement de version 2, textes de packages/i18n posés par build.py dans
   #suivi-conf). Sans accord, rien n'est déposé sur l'appareil : PostHog mesure sans cookie (visiteurs du jour comptés
   par une empreinte qu'il calcule lui-même), Google n'est pas chargé autrement qu'en mode refusé. Avec l'accord
   « Mesure d'audience » : PostHog complet (cookie sur tout evoly.me, sessions rejouées sans les saisies) et Google
   Analytics ; avec « Publicité » : Google Ads. Les outils ne sont chargés que sur evoly.me : jamais dans un aperçu ni
   un test. Le bandeau, lui, s'affiche partout. */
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
    const tient = biscuits()
      .split("; ")
      .includes("evoly_consent=" + v);
    if (tient) return;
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
  if (surEvoly && (conf.ga || conf.ads)) {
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
  // enregistrements de session réduites aux paramètres de campagne
  const nettoyer = (e) => {
    if (!e) return e;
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
    },
  });
  if (surEvoly && conf.posthog) {
    const s = d.createElement("script");
    s.id = "evoly-posthog";
    s.async = true;
    s.src = "/relais/static/array.js";
    s.onload = () => window.posthog?.init(conf.posthog, reglages());
    apres(() => d.head.appendChild(s));
  }

  /* ---------- Le bandeau : la fenêtre du design system, posée en bas sans voile, trois boutons au même rang (refuser
     est aussi simple qu'accepter), rien de coché d'avance ; « Gérer les cookies », dans le pied, le rouvre ---------- */
  let boite = null;
  let retour = null; // ce qui avait le focus avant une réouverture, rendu à la fermeture
  const esc = (s) =>
    String(s || "").replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
    );
  const fermer = () => {
    if (!boite) return;
    boite.remove();
    boite = null;
    d.documentElement.style.removeProperty("scroll-padding-bottom");
    if (retour && retour.isConnected) retour.focus();
    retour = null;
  };
  const enregistrer = (analytics, ads) => {
    const c = { v: VERSION, analytics, ads, at: new Date().toISOString() };
    const valeur = encodeURIComponent(JSON.stringify(c));
    ecrire("evoly_consent", valeur, UN_AN);
    garder(valeur);
    if (window.gtag) gtag("consent", "update", signaux(c));
    source(c);
    accorder();
    fermer();
  };
  // Les trois boutons tiennent sur une ligne, ou s'empilent en pleine largeur : jamais un seul à la ligne
  const ranger = () => {
    if (!boite) return;
    boite.classList.remove("ck-pile");
    const bs = [...boite.querySelectorAll(".dialog-foot .btn")];
    if (bs.some((b) => b.offsetTop !== bs[0].offsetTop))
      boite.classList.add("ck-pile");
  };
  // Ce que le bandeau couvre reste atteignable au clavier : la page défile au-dessus de lui (WCAG 2.4.11)
  const marge = () => {
    if (boite)
      d.documentElement.style.setProperty(
        "scroll-padding-bottom",
        boite.offsetHeight + 24 + "px",
      );
  };
  const choix = (id, titre, aide, coche, fige) =>
    `<label class="choice"><input class="check" type="checkbox" data-ck="${id}"${coche ? " checked" : ""}${fige ? " disabled" : ""} /><span><b>${esc(titre)}</b><small>${esc(aide)}</small></span></label>`;
  const remplir = (detail) => {
    const c = accord() || { analytics: false, ads: false };
    const fr = (d.documentElement.lang || "fr").slice(0, 2) === "fr";
    // la politique cookies : le lien « Cookies » du pied (son adresse, relative dans un aperçu, et sa langue)
    const pied = d.querySelector('footer a[href*="cookies/"]');
    const politique = pied ? pied.getAttribute("href") : "/cookies/";
    const langue = pied ? pied.getAttribute("hreflang") : fr ? "" : "fr";
    boite.innerHTML =
      `<p class="h-block" id="ck-t">${esc(t.title)}</p>` +
      `<p class="dialog-body" id="ck-b">${esc(t.body)} <a href="${esc(politique)}"${langue ? ` hreflang="${esc(langue)}"` : ""}>${esc(t.policy)}</a></p>` +
      (detail
        ? '<div class="ck-choix">' +
          choix("necessary", t.necessary, t.necessaryHint, true, true) +
          choix("analytics", t.analytics, t.analyticsHint, c.analytics) +
          choix("ads", t.ads, t.adsHint, c.ads) +
          "</div>"
        : "") +
      '<div class="dialog-foot">' +
      `<button class="btn btn-secondary btn-md" type="button" data-ck-a="refuse">${esc(t.refuse)}</button>` +
      `<button class="btn btn-secondary btn-md" type="button" data-ck-a="${detail ? "save" : "custom"}">${esc(detail ? t.save : t.customize)}</button>` +
      `<button class="btn btn-secondary btn-md" type="button" data-ck-a="accept">${esc(t.accept)}</button>` +
      "</div>";
    ranger();
    marge();
  };
  const ouvrir = (detail, focus) => {
    if (!boite) {
      boite = d.createElement("section");
      boite.className = "dialog ck";
      boite.setAttribute("role", "dialog");
      boite.setAttribute("aria-modal", "false");
      boite.setAttribute("aria-labelledby", "ck-t");
      boite.setAttribute("aria-describedby", "ck-b");
      boite.tabIndex = -1;
      boite.addEventListener("click", (e) => {
        const a = e.target.closest?.("[data-ck-a]")?.dataset.ckA;
        if (a === "refuse") enregistrer(false, false);
        else if (a === "accept") enregistrer(true, true);
        else if (a === "save")
          enregistrer(
            boite.querySelector('[data-ck="analytics"]').checked,
            boite.querySelector('[data-ck="ads"]').checked,
          );
        else if (a === "custom") {
          remplir(true);
          boite.querySelector('[data-ck="analytics"]').focus();
        }
      });
      // Échap referme le bandeau rouvert (le choix d'avant reste) ; au premier passage, il faut choisir
      boite.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && accord()) fermer();
      });
      // Premier dans l'ordre du clavier, juste après « Aller au contenu »
      const lien = d.querySelector(".skip");
      if (lien) lien.after(boite);
      else d.body.prepend(boite);
      // À chaque changement de taille (au tour d'image suivant, pour ne pas boucler) et une fois les polices là
      const suivre = () => {
        ranger();
        marge();
      };
      if (window.ResizeObserver)
        new ResizeObserver(() => requestAnimationFrame(suivre)).observe(boite);
      d.fonts?.ready.then(suivre);
    }
    remplir(detail);
    if (focus) boite.focus();
  };
  d.addEventListener("click", (e) => {
    const gerer = e.target.closest?.("[data-evoly-cookies]");
    if (gerer) {
      e.preventDefault();
      retour = gerer;
      ouvrir(true, true);
    }
  });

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
  if (!c0) ouvrir(false, false);
})();
