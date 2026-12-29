// Le bandeau des cookies et la mesure d'audience du site (tracking.js, docs/TRACKING.md, RG-RGPD-04), essayées dans
// Chromium avec le Playwright et l'axe des tests de l'app. Rien ne sort de la machine : les pages de l'aperçu local
// sont servies sous le nom evoly.me (le seul où Google et PostHog se chargent), Google et PostHog sont remplacés par
// des faux qui notent ce qu'on leur demande, et toute autre adresse est refusée (et comptée comme un défaut).
//
//   node apps/web/tools/suivi.mjs [http://127.0.0.1:8081]
//
// Le site construit est servi en local (tools/caddy.py ou tools/apercu.py). Sortie : une ligne par contrôle ; code de
// sortie 1 si l'un échoue.
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
const depuisApp = createRequire(join(WEB, "../app/package.json"));
const { chromium } = depuisApp("@playwright/test");
const { AxeBuilder } = depuisApp("@axe-core/playwright");

const BASE = (process.argv[2] || "http://127.0.0.1:8081").replace(/\/$/, "");
const SITE = "https://evoly.me";
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const CLE = "phc_y65LjoKyaH87k3eWaPuEy657i4K3a4xewW7ts3bfUw5j";

// Le faux PostHog : la clé et les réglages reçus, chaque appel ; après l'accord, il garde sur l'appareil ce que le vrai
// y garde (un cookie et une clé du stockage local), pour vérifier que le retrait de l'accord les efface
const FAUX_POSTHOG = `
window.__ph = { appels: [], reponses: [] };
window.posthog = {
  _in: false,
  init(cle, conf) { __ph.cle = cle; __ph.conf = conf; __ph.appels.push("init"); conf.loaded(this); },
  has_opted_in_capturing() { return this._in; },
  opt_in_capturing() {
    this._in = true;
    __ph.appels.push("opt_in");
    localStorage.setItem("ph_${CLE}_posthog", "{}");
    try {
      document.cookie = "ph_${CLE}_posthog=1; Path=/; Domain=.evoly.me; Secure; SameSite=Lax";
    } catch {}
  },
  opt_out_capturing() { this._in = false; __ph.appels.push("opt_out"); },
  capture(nom, props) { __ph.reponses.push([nom, props]); },
  startSessionRecording() { __ph.appels.push("start"); },
  stopSessionRecording() { __ph.appels.push("stop"); },
};`;

let defauts = 0;
const voir = (ok, quoi, detail) => {
  if (!ok) defauts += 1;
  console.log(
    `${ok ? "ok    " : "ÉCHEC "} ${quoi}${!ok && detail !== undefined ? ` : ${JSON.stringify(detail)}` : ""}`,
  );
};
const egal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Le préchargement de /start/ (Speculation Rules) échappe aux routes de Playwright : sans aucun nom d'hôte résolu, il ne
// va pas chercher la page en ligne
const nav = await chromium.launch({
  args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
});
const sorties = []; // adresses hors de la machine demandées par une page (aucune attendue)
const erreurs = [];

// L'aperçu local refuse parfois une connexion quand une page en ouvre beaucoup d'un coup : redemandée après un instant
const prendre = async (url, reste = 3) => {
  try {
    return await fetch(url, { redirect: "manual" });
  } catch (e) {
    if (!reste) throw e;
    await new Promise((r) => setTimeout(r, 200));
    return prendre(url, reste - 1);
  }
};

// encadrable : la page servie comme par l'hôte d'un artefact, qui la laisse mettre dans un cadre (sans X-Frame-Options) ;
// attente : PostHog n'arrive qu'une fois cette promesse tenue ; question : le script du bandeau, pareil ; mouvement : les
// animations permises
async function contexte(
  largeur = 1440,
  {
    encadrable = false,
    attente,
    question,
    mouvement = false,
    hauteur = largeur < 768 ? 812 : 900,
  } = {},
) {
  const ctx = await nav.newContext({
    viewport: { width: largeur, height: hauteur },
    reducedMotion: mouvement ? "no-preference" : "reduce",
  });
  const demandes = { gtag: 0, posthog: 0 };
  await ctx.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    if (u.origin === SITE) {
      if (u.pathname === "/relais/static/array.js") {
        demandes.posthog += 1;
        await attente;
        return route.fulfill({
          contentType: "text/javascript",
          body: FAUX_POSTHOG,
        });
      }
      if (u.pathname.startsWith("/relais/")) {
        sorties.push(u.href);
        return route.fulfill({ status: 204 });
      }
      if (/\/suivi[^/]*\.js$/.test(u.pathname)) await question;
      // la page de l'aperçu local, telle quelle (sans sa compression : fetch l'a déjà retirée)
      const r = await prendre(BASE + u.pathname + u.search);
      const entetes = Object.fromEntries(
        [...r.headers].filter(
          ([k]) =>
            !["content-encoding", "content-length"].includes(k) &&
            !(encadrable && k === "x-frame-options"),
        ),
      );
      return route.fulfill({
        status: r.status,
        headers: entetes,
        body: Buffer.from(await r.arrayBuffer()),
      });
    }
    if (u.origin === "https://www.googletagmanager.com") {
      demandes.gtag += 1;
      return route.fulfill({
        contentType: "text/javascript",
        body: "/* faux gtag.js */",
      });
    }
    if (u.origin === new URL(BASE).origin) return route.continue();
    sorties.push(u.href);
    return route.abort();
  });
  return { ctx, demandes };
}

async function page(ctx, url, libre = true) {
  const p = await ctx.newPage();
  p.on("pageerror", (e) => erreurs.push(`${url} : ${e}`));
  p.on(
    "console",
    (m) => m.type() === "error" && erreurs.push(`${url} : ${m.text()}`),
  );
  await p.goto(url, { waitUntil: "load" });
  // les outils se chargent après « load », quand le navigateur est libre : attendre que le réseau se taise
  if (libre) await p.waitForLoadState("networkidle");
  return p;
}

const bandeau = (p) => p.locator(".ck:not(.ck-part)");
const parti = (p) => p.locator(".ck").waitFor({ state: "detached" });
// une demi-seconde après son arrivée ou un changement, comme une personne : plus tôt, un appui ne répond pas
const appuyer = async (p, action) => {
  const bouton = p.locator(`.ck:not(.ck-part) [data-ck-a="${action}"]`);
  await bouton.waitFor();
  await new Promise((r) => setTimeout(r, 550));
  await bouton.click();
};
const cocher = async (p, id) => {
  await p.waitForTimeout(550);
  await bandeau(p).locator(`[data-ck="${id}"]`).check();
};
const nommes = (p) =>
  bandeau(p)
    .locator("button")
    .evaluateAll((bs) => bs.map((b) => b.ariaLabel || b.textContent));
const auBouton = (p) =>
  p.evaluate(() => document.activeElement.hasAttribute("data-evoly-cookies"));
const auTitre = (p) => p.evaluate(() => document.activeElement.id === "ck-t");
const couche = (p) =>
  p.evaluate(() => (window.dataLayer || []).map((x) => Array.from(x)));
const appels = (p) =>
  p.evaluate(() => (window.__ph ? window.__ph.appels.slice() : null));
const reponses = (p) => p.evaluate(() => window.__ph?.reponses);
const accordLu = async (ctx, url = SITE) => {
  const c = (await ctx.cookies(url)).find((x) => x.name === "evoly_consent");
  return c ? { ...c, valeur: JSON.parse(decodeURIComponent(c.value)) } : null;
};
const sourceLue = async (ctx, url = SITE) => {
  const c = (await ctx.cookies(url)).find((x) => x.name === "evoly_src");
  return c ? JSON.parse(decodeURIComponent(c.value)) : null;
};
// les adresses données à Google, avant qu'il ne compte la page (« js » et « config »)
const adresseGoogle = async (p) => {
  const dl = await couche(p);
  const i = dl.findIndex((x) => x[0] === "set" && x[1]?.page_location);
  return i >= 0 && i < dl.findIndex((x) => x[0] === "js") ? dl[i][1] : null;
};
const surPh = (ctx) =>
  ctx
    .cookies(SITE)
    .then((cs) => cs.filter((c) => /^_*ph_/.test(c.name)).map((c) => c.name));
const cadre = (p, sel) =>
  p.evaluate((s) => {
    const r = [...document.querySelectorAll(s)]
      .find((x) => x.offsetParent || x.offsetHeight)
      ?.getBoundingClientRect();
    return r && [r.left, r.top, r.right, r.bottom].map(Math.round);
  }, sel);
// l'événement créé (/start/) : l'espace organisateur, affiché sans rien créer
const cree = (p) =>
  p.evaluate(() => {
    for (const x of document.querySelectorAll("main:not(.app-main), .pf-top"))
      x.hidden = true;
    document.querySelector(".pf-app").hidden = false;
  });
const stockagePh = (p) =>
  p.evaluate(() =>
    [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((k) =>
      /^_*ph_/.test(k),
    ),
  );
const refuse = {
  analytics_storage: "denied",
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
};
// Tout accepté : Google Ads mesure les inscriptions, la personnalisation des annonces reste refusée
const accepte = {
  analytics_storage: "granted",
  ad_storage: "granted",
  ad_user_data: "granted",
  ad_personalization: "denied",
};
async function axe(p, quoi) {
  const r = await new AxeBuilder({ page: p })
    .withTags(TAGS)
    .include(".ck")
    .analyze();
  voir(
    r.violations.length === 0,
    `axe, ${quoi} : aucune violation`,
    r.violations.map((v) => v.id),
  );
}

// ---------- 1. Première visite sur evoly.me (ordinateur) : la question, et rien sur l'appareil avant la réponse ----------
{
  const { ctx, demandes } = await contexte(1440);
  const p = await page(ctx, `${SITE}/`);
  const b = bandeau(p);
  voir(
    (await b.isVisible()) &&
      (await b.evaluate(
        (x) =>
          x.matches("section[aria-labelledby]:not([role], [aria-modal])") &&
          document.activeElement === document.body,
      )),
    "1. le bandeau flotte à la première visite, une région nommée, sans prendre le focus",
  );
  const textes = await b.evaluate((x) => [
    document.getElementById(x.getAttribute("aria-labelledby")).textContent,
    x.querySelector(".ck-p").textContent.replace(/\s/g, " "),
  ]);
  voir(
    egal(textes, [
      "Des cookies d’audience et de publicité\u00a0?",
      "De Google et PostHog, si vous acceptez. Pour changer d’avis : « Gérer les cookies ».",
    ]),
    "1. il porte sa question et la phrase qui l'explique",
    textes,
  );
  voir(
    egal(await nommes(p), ["Refuser", "Accepter", "Personnaliser"]),
    "1. refuser, accepter, personnaliser, sans croix",
    await nommes(p),
  );
  const [non, oui] = await b.locator(".ck-b .btn").evaluateAll((bs) =>
    bs.map((x) => {
      const r = x.getBoundingClientRect();
      const s = getComputedStyle(x);
      return {
        rang: [r.top, r.width, r.height, s.fontSize, s.fontWeight],
        fond: s.backgroundColor,
        texte: s.color,
      };
    }),
  );
  voir(
    egal(non.rang, oui.rang) && non.rang[2] === 42,
    "1. refuser et accepter : même rang, même taille, même graisse",
    [non, oui],
  );
  voir(
    oui.fond === "rgb(18, 18, 22)" &&
      non.fond === "rgb(236, 236, 240)" &&
      non.texte === "rgb(18, 18, 22)",
    "1. accepter sur l'encre, refuser sur le gris, à l'encre",
    [non, oui],
  );
  voir(
    (await b.locator("input").count()) === 0,
    "1. rien de coché d'avance (les choix sont sous « Personnaliser »)",
  );
  voir(
    egal(
      await b.evaluate((x) => [
        x.getAttribute("data-ph-capture-attribute-consent_screen"),
        ...[...x.querySelectorAll("button")].map((y) =>
          y.getAttribute("data-ph-capture-attribute-consent_choice"),
        ),
      ]),
      ["question", "refuse", "accept", "customize"],
    ),
    "1. chaque bouton porte son repère pour PostHog",
  );
  const suivants = [];
  for (let i = 0; i < 6; i += 1) {
    await p.keyboard.press("Tab");
    suivants.push(
      await p.evaluate(() => {
        const a = document.activeElement;
        return a.closest(".ck") || a.matches(".skip") ? a.textContent : "page";
      }),
    );
  }
  voir(
    egal(suivants, [
      "Aller au contenu",
      "Google et PostHog",
      "Refuser",
      "Accepter",
      "Personnaliser",
      "page",
    ]),
    "1. au clavier : juste après « Aller au contenu », puis la page",
    suivants,
  );
  await p.keyboard.press("Escape");
  await p.locator("#hx-nom").fill("Bal des Lumières");
  await p.mouse.move(700, 300);
  await p.mouse.wheel(0, 900);
  await p.waitForFunction(() => scrollY > 800);
  voir(
    (await b.isVisible()) && (await accordLu(ctx)) === null,
    "1. la page défile et s'écrit ; le bandeau reste jusqu'à la réponse",
  );
  const barre = await cadre(p, ".hx-bar.is-pin");
  voir(
    barre && barre[3] <= (await cadre(p, ".ck"))[1] - 8,
    "1. la barre de création se pose au-dessus de lui",
    [barre, await cadre(p, ".ck")],
  );
  voir(
    (await p.evaluate(() => document.cookie)) === "" &&
      (await ctx.cookies()).length === 0,
    "1. aucun cookie avant le choix",
    await ctx.cookies(),
  );
  voir(
    (await stockagePh(p)).length === 0,
    "1. rien de PostHog dans le stockage avant le choix",
  );
  const dl = await couche(p);
  const defaut = dl.find((x) => x[0] === "consent" && x[1] === "default");
  voir(
    defaut && egal(defaut[2], { ...refuse, wait_for_update: 500 }),
    "1. Google : tout refusé par défaut",
    defaut,
  );
  voir(
    demandes.gtag === 1,
    "1. Google chargé une fois, en mode refusé",
    demandes.gtag,
  );
  const ordre = await p.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const outils = performance
      .getEntriesByType("resource")
      .filter((e) => /gtag\/js|relais\/static\/array\.js/.test(e.name));
    return {
      outils: outils.length,
      apres: outils.every((e) => e.startTime >= nav.loadEventStart),
    };
  });
  voir(
    ordre.outils === 2 && ordre.apres,
    "1. Google et PostHog chargés après la page (« load »), rien pris au rendu",
    ordre,
  );
  const ph = await p.evaluate(() => ({
    cle: __ph.cle,
    conf: JSON.parse(JSON.stringify(__ph.conf)),
  }));
  voir(ph.cle === CLE, "1. PostHog reçoit la clé du projet", ph.cle);
  const attendu = {
    api_host: "/relais",
    ui_host: "https://eu.posthog.com",
    defaults: "2026-08-30",
    cookieless_mode: "on_reject",
    opt_out_capturing_by_default: true,
    person_profiles: "identified_only",
    disable_session_recording: true,
    enable_recording_console_log: false,
    advanced_disable_feature_flags: true,
  };
  const recu = Object.fromEntries(
    Object.keys(attendu).map((k) => [k, ph.conf[k]]),
  );
  voir(
    egal(recu, attendu),
    "1. PostHog : les réglages de l'app (relais, sans cookie avant l'accord)",
    recu,
  );
  voir(
    ph.conf.session_recording.maskAllInputs === true,
    "1. PostHog : saisies masquées dans les sessions",
  );
  voir(
    egal(await appels(p), ["init", "stop"]),
    "1. PostHog : ni accord ni session enregistrée",
    await appels(p),
  );
  // le dernier contrôle de chaque événement : adresses réduites aux paramètres de campagne
  const net = await p.evaluate(() => {
    const e = __ph.conf.before_send({
      event: "$autocapture",
      properties: {
        $current_url:
          "https://evoly.me/tarifs/?email=a%40b.c&utm_source=lk&q=1#prix",
        $referrer: "https://www.google.com/search?q=billetterie",
        $pathname: "/tarifs/",
        $elements_chain:
          'a:href="/start?email=x&utm_medium=y"nth-child="1"text="Créer"',
        $elements: [
          { attr__href: "mailto:hello@evoly.me", $el_text: "Écrire" },
        ],
        $snapshot_data: [
          { type: 4, data: { href: "https://evoly.me/aide/?token=abc#q" } },
        ],
        $web_vitals_LCP_event: {
          value: 812,
          navigationURL: "https://evoly.me/start/?evenement=Bal&prix=12",
        },
        $heatmap_data: {
          "https://evoly.me/start/?evenement=Bal": [{ x: 1 }],
          "https://evoly.me/start/?evenement=Gala": [{ x: 2 }],
        },
        $external_click_url: "https://bal-des-lumieres.evoly.me/",
        $referring_domain: "bal-des-lumieres.evoly.me",
        $session_entry_referring_domain: "www.google.com",
      },
      $set: { $current_url: "https://evoly.me/?gclid=x" },
      $set_once: { $initial_referrer: "https://lien.example/?id=7" },
    });
    const r = __ph.conf.session_recording.maskCapturedNetworkRequestFn({
      name: "https://evoly.me/x?email=y",
    });
    const { maskTextFn, maskAttributeFn } = __ph.conf.session_recording;
    const a = document.createElement("a");
    const liste = Object.assign(document.createElement("ul"), {
      className: "ph-mask",
    });
    const masques = [
      maskTextFn("Code envoyé à zelie@exemple.be", a),
      maskTextFn("La Madeleine", liste.appendChild(a)),
      maskAttributeFn("href", "https://evoly.me/start/?evenement=Bal#", a),
      maskAttributeFn("href", "https://bal-des-lumieres.evoly.me/", a),
      maskAttributeFn("href", "https://app.evoly.me/o/asso", a),
      maskAttributeFn("alt", "Code QR de bal", a),
      maskAttributeFn("href", "#i-cal", document.createElement("use")),
      maskAttributeFn("class", "btn", a),
    ];
    return { e, r: r.name, masques };
  });
  voir(
    egal(net.e.properties, {
      $current_url: "https://evoly.me/tarifs/?utm_source=lk",
      $referrer: "https://www.google.com/",
      $pathname: "/tarifs/",
      $elements_chain: 'a:href="/start?utm_medium=y"nth-child="1"text="Créer"',
      $elements: [{ attr__href: "mailto:", $el_text: "Écrire" }],
      $snapshot_data: [{ type: 4, data: { href: "https://evoly.me/aide/" } }],
      $web_vitals_LCP_event: {
        value: 812,
        navigationURL: "https://evoly.me/start/",
      },
      $heatmap_data: { "https://evoly.me/start/": [{ x: 1 }, { x: 2 }] },
      $external_click_url: "https://*.evoly.me/",
      $referring_domain: "*.evoly.me",
      $session_entry_referring_domain: "www.google.com",
    }) &&
      net.e.$set.$current_url === "https://evoly.me/" &&
      net.e.$set_once.$initial_referrer === "https://lien.example/" &&
      net.r === "https://evoly.me/x",
    "1. PostHog : adresses réduites aux paramètres de campagne (événements, clics, sessions, requêtes, mesures de vitesse, cartes de chaleur), et hors d'Evoly au site seul",
    net,
  );
  voir(
    egal(net.masques, [
      "Code envoyé à ****************",
      "** *********",
      "https://evoly.me/start/",
      "https://*.evoly.me/",
      "https://app.evoly.me/o/asso",
      "**** ** ** ***",
      "#i-cal",
      "btn",
    ]),
    "1. PostHog : une session rejouée ne dit ni adresse e-mail, ni nom, ni ce qu'un lien transporte",
    net.masques,
  );
  await axe(p, "la question, ordinateur");
  await appuyer(p, "refuse");
  voir((await bandeau(p).count()) === 0, "1. « Refuser » ferme le bandeau");
  const a = await accordLu(ctx);
  voir(
    a &&
      a.valeur.v === 2 &&
      a.valeur.analytics === false &&
      a.valeur.ads === false &&
      typeof a.valeur.at === "string",
    "1. le choix est gardé : version 2, rien d'accordé",
    a && a.valeur,
  );
  voir(
    a &&
      a.domain === ".evoly.me" &&
      a.secure &&
      a.sameSite === "Lax" &&
      a.path === "/",
    "1. sur tout evoly.me (site et app), Secure, SameSite=Lax",
    a,
  );
  const an = a ? (a.expires * 1000 - Date.now()) / 86400000 : 0;
  voir(an > 364 && an < 366, "1. pour un an", Math.round(an));
  const maj = (await couche(p)).filter(
    (x) => x[0] === "consent" && x[1] === "update",
  );
  voir(
    maj.length === 1 && egal(maj[0][2], refuse),
    "1. Google : la mise à jour dit « refusé »",
    maj,
  );
  voir(
    (await sourceLue(ctx)) === null,
    "1. aucune source de visite gardée sans accord",
  );
  voir(
    egal(await appels(p), ["init", "stop", "stop"]),
    "1. PostHog : toujours sans accord",
    await appels(p),
  );
  voir(
    (await stockagePh(p)).length === 0 && (await surPh(ctx)).length === 0,
    "1. rien de PostHog sur l'appareil",
  );
  voir(
    egal(await reponses(p), [
      [
        "consent_choice",
        {
          consent_choice: "refuse",
          consent_screen: "question",
          analytics: false,
          ads: false,
        },
      ],
    ]),
    "1. la réponse est comptée une fois",
    await reponses(p),
  );
  await p.reload({ waitUntil: "load" });
  voir(
    (await bandeau(p).count()) === 0,
    "1. la question ne revient pas à la visite suivante",
  );
  const d2 = (await couche(p)).find(
    (x) => x[0] === "consent" && x[1] === "default",
  );
  voir(
    d2 && egal(d2[2], { ...refuse, wait_for_update: 500 }),
    "1. Google part du choix gardé",
    d2,
  );

  // ---------- 2. « Gérer les cookies », dans le pied : changer son choix ----------
  const gerer = p.locator("footer [data-evoly-cookies]");
  voir(
    (await gerer.textContent()) === "Gérer les cookies" &&
      (await gerer.isVisible()),
    "2. « Gérer les cookies » dans le pied",
  );
  await gerer.click();
  const b2 = bandeau(p);
  voir(await b2.isVisible(), "2. il rouvre le bandeau, sur le choix détaillé");
  voir(await auTitre(p), "2. le focus va à son titre");
  const choix = await b2
    .getByRole("switch")
    .evaluateAll((xs) => xs.map((x) => [x.dataset.ck, x.checked]));
  voir(
    egal(choix, [
      ["analytics", false],
      ["ads", false],
    ]) && (await b2.getByText("Toujours actifs").isVisible()),
    "2. les choix sont affichés : nécessaires toujours actifs, le reste comme choisi",
    choix,
  );
  voir(
    egal(await nommes(p), [
      "Fermer",
      "Tout refuser",
      "Tout accepter",
      "Enregistrer mes choix",
    ]),
    "2. de quoi refuser, accepter, enregistrer, ou fermer sans rien changer",
    await nommes(p),
  );
  const [tousNon, tousOui, garder] = await b2
    .locator(".ck-b button")
    .evaluateAll((bs) =>
      bs.map((x) => {
        const r = x.getBoundingClientRect();
        const s = getComputedStyle(x);
        return [r.top, r.width, r.height, s.backgroundColor, s.color].join();
      }),
    );
  voir(
    tousNon === tousOui && garder.includes("rgb(18, 18, 22)"),
    "2. tout refuser et tout accepter identiques ; enregistrer, le principal",
    [tousNon, tousOui, garder],
  );
  await axe(p, "le choix détaillé, ordinateur");
  await p.keyboard.press("Escape");
  voir((await bandeau(p).count()) === 0, "2. Échap referme le bandeau rouvert");
  voir(await auBouton(p), "2. le focus revient au bouton du pied");
  await gerer.click();
  await cocher(p, "ads");
  await appuyer(p, "close");
  const avant = await accordLu(ctx);
  voir(
    (await bandeau(p).count()) === 0 &&
      (await auBouton(p)) &&
      !avant.valeur.analytics &&
      !avant.valeur.ads &&
      (await reponses(p)).length === 0,
    "2. la croix aussi : le choix d'avant reste, rien d'autre n'est écrit",
    avant.valeur,
  );
  await gerer.click();
  await cocher(p, "analytics");
  await appuyer(p, "save");
  const a2 = (await accordLu(ctx)).valeur;
  voir(
    a2.analytics === true && a2.ads === false,
    "2. « Mesure d'audience » seule est enregistrée",
    a2,
  );
  voir(await auBouton(p), "2. le focus revient encore au bouton du pied");
  voir(
    egal((await reponses(p)).pop()?.[1], {
      consent_choice: "save",
      consent_screen: "detail",
      analytics: true,
      ads: false,
    }),
    "2. la réponse est comptée, avec ce qu'elle accorde",
    await reponses(p),
  );
  const m2 = (await couche(p))
    .filter((x) => x[0] === "consent" && x[1] === "update")
    .pop();
  voir(
    m2 && egal(m2[2], { ...refuse, analytics_storage: "granted" }),
    "2. Google : la mesure accordée, la publicité non",
    m2,
  );
  const ap2 = await appels(p);
  voir(
    ap2.includes("opt_in") && ap2[ap2.length - 1] === "start",
    "2. PostHog : accord, puis sessions rejouées",
    ap2,
  );
  const s2 = await sourceLue(ctx);
  voir(
    s2 && s2.source === "direct" && s2.medium === "none" && !("gclid" in s2),
    "2. la source de la visite est gardée",
    s2,
  );
  await ctx.close();
}

// ---------- 3. Au téléphone, en anglais, venu d'une annonce : tout accepter, puis tout retirer ----------
{
  const { ctx } = await contexte(375);
  const p = await page(
    ctx,
    `${SITE}/en/pricing/?utm_source=newsletter&gclid=abc123`,
  );
  const b = bandeau(p);
  voir(
    (await p.locator("#ck-t").textContent()) ===
      "Analytics and advertising cookies?",
    "3. la question dans la langue de la page",
    await p.locator("#ck-t").textContent(),
  );
  voir(
    egal(await nommes(p), ["Reject", "Accept", "Customise"]),
    "3. ses boutons aussi",
    await nommes(p),
  );
  const lien = b.locator(".ck-p a");
  voir(
    (await lien.getAttribute("href")) === "/cookies/" &&
      (await lien.getAttribute("hreflang")) === "fr",
    "3. la politique cookies, en français, le dit (hreflang)",
  );
  const geo = await b.evaluate((x) => {
    const r = x.getBoundingClientRect();
    return [r.left, innerWidth - r.right, innerHeight - r.bottom];
  });
  voir(
    egal(geo, [8, 8, 8]),
    "3. une carte qui flotte en bas, à 8 px des bords",
    geo,
  );
  const deux = await b.locator("button").evaluateAll((bs) =>
    bs.map((x) => {
      const r = x.getBoundingClientRect();
      return [r.top, r.width, r.height].map(Math.round);
    }),
  );
  voir(
    egal(deux[0], deux[1]) && deux[0][2] === 48 && deux[2][0] > deux[0][0],
    "3. deux grands boutons côte à côte, « Customise » dessous",
    deux,
  );
  await axe(p, "la question, téléphone");
  await appuyer(p, "customize");
  voir(
    (await auTitre(p)) &&
      (await p.locator("#ck-t").textContent()) === "Your cookies" &&
      (await b.locator("input:checked").count()) === 0,
    "3. « Customise » : rien de coché d'avance, le focus au titre",
  );
  await axe(p, "le choix détaillé, téléphone");
  await appuyer(p, "accept_all");
  const a = (await accordLu(ctx)).valeur;
  voir(a.analytics && a.ads, "3. « Accept all » : tout accordé", a);
  const s = await sourceLue(ctx);
  const donnee = await adresseGoogle(p);
  voir(
    egal(donnee, {
      page_location: `${SITE}/en/pricing/?utm_source=newsletter&gclid=abc123`,
    }),
    "3. Google reçoit l'adresse de la page, l'annonce comprise",
    donnee,
  );
  voir(
    s &&
      s.source === "newsletter" &&
      s.medium === "cpc" &&
      s.gclid === "abc123" &&
      s.landing === "/en/pricing/",
    "3. la source de la visite, l'identifiant de clic compris (publicité accordée)",
    s,
  );
  voir(
    (await surPh(ctx)).length === 1 && (await stockagePh(p)).length === 1,
    "3. PostHog complet après l'accord",
  );
  await p.locator("footer [data-evoly-cookies]").click();
  voir(
    (await bandeau(p).locator("input:checked").count()) === 2,
    "3. « Manage cookies » montre les deux choix accordés",
  );
  await appuyer(p, "refuse_all");
  const r = (await accordLu(ctx)).valeur;
  voir(!r.analytics && !r.ads, "3. « Reject all » retire tout", r);
  voir(
    (await appels(p)).includes("opt_out"),
    "3. PostHog : accord retiré",
    await appels(p),
  );
  voir(
    (await surPh(ctx)).length === 0 && (await stockagePh(p)).length === 0,
    "3. son cookie et son stockage effacés",
    [await surPh(ctx), await stockagePh(p)],
  );
  voir((await sourceLue(ctx)) === null, "3. la source de la visite effacée");
  const m = (await couche(p))
    .filter((x) => x[0] === "consent" && x[1] === "update")
    .pop();
  voir(m && egal(m[2], refuse), "3. Google : tout refusé", m);
  await ctx.close();
}

// ---------- 4. Vers la création, par un lien ou par la barre : « sign_up_start », une fois, son adresse nettoyée ----
async function versLaCreation(chemin, agir) {
  const { ctx } = await contexte(1440);
  // chaque envoi à Google, noté hors de la page : elle part vers la création juste après
  const notes = [];
  await ctx.exposeFunction("__noter", (x) => notes.push(JSON.parse(x)));
  await ctx.addInitScript(() => {
    const dl = (window.dataLayer = window.dataLayer || []);
    const push = dl.push.bind(dl);
    dl.push = (...a) => {
      window.__noter(JSON.stringify(Array.from(a[0])));
      return push(...a);
    };
  });
  const p = await page(ctx, `${SITE}${chemin}`);
  await appuyer(p, "accept");
  await agir(p);
  // la création rapide, sur le site (/start/, lot 11)
  await p.waitForURL(/^https:\/\/evoly\.me\/start\//);
  await ctx.close();
  return notes.filter((x) => x[0] === "event" && x[1] === "sign_up_start");
}
for (const [chemin, quoi, agir] of [
  [
    "/tarifs/",
    "le bouton de la barre du site, sur une page avec la barre de création",
    (p) => p.locator('.nav a[href="/start/"]').first().click(),
  ],
  [
    "/",
    "la barre de création de l'accueil",
    async (p) => {
      await p.locator("#hx-nom").fill("Bal des Lumières");
      await p.locator("#hx-nom").press("Enter");
    },
  ],
]) {
  const ev = await versLaCreation(chemin, agir);
  voir(
    ev.length === 1 && ev[0][2].link_url === `${SITE}/start/`,
    `4. « sign_up_start » : ${quoi}`,
    ev,
  );
}

// ---------- 5. Hors d'evoly.me (aperçu, tests) : le bandeau seul, aucun outil chargé ----------
{
  const { ctx, demandes } = await contexte(1440);
  const p = await page(ctx, `${BASE}/`);
  voir(await bandeau(p).isVisible(), "5. hors d'evoly.me, le bandeau est là");
  const rien = await p.evaluate(
    () =>
      !window.gtag &&
      !window.posthog &&
      !document.getElementById("evoly-posthog"),
  );
  voir(
    rien && demandes.gtag === 0 && demandes.posthog === 0,
    "5. ni Google ni PostHog",
    demandes,
  );
  await appuyer(p, "refuse");
  const a = await accordLu(ctx, BASE);
  voir(
    a && a.domain === new URL(BASE).hostname,
    "5. le choix gardé pour cet hôte seul",
    a && a.domain,
  );
  await ctx.close();
}

// ---------- 6. Les sept langues, du petit téléphone à l'ordinateur : refuser et accepter toujours égaux, rien qui sorte
// du bandeau, les mêmes repères pour PostHog ; texte à 200 % : l'un sous l'autre, en haut de la page au lieu de la
// couvrir ----------
const reperes = new Set();
for (const lg of ["fr", "en", "nl", "de", "es", "it", "pt"]) {
  for (const [largeur, gros] of [
    [1440, 100],
    [768, 100],
    [402, 100],
    [320, 100],
    [402, 200],
  ]) {
    const { ctx } = await contexte(largeur);
    const p = await page(ctx, `${SITE}/${lg === "fr" ? "" : lg + "/"}start/`);
    await p.addStyleTag({ content: `html { font-size: ${gros}% }` });
    for (const ecran of ["question", "detail"]) {
      if (ecran === "detail") await appuyer(p, "customize");
      // les polices chargées, et deux tours d'image : le bandeau est posé
      await p.evaluate(() =>
        document.fonts.ready.then(
          () =>
            new Promise((r) =>
              requestAnimationFrame(() => requestAnimationFrame(r)),
            ),
        ),
      );
      const r = await bandeau(p).evaluate((x) => {
        const cadre = x.getBoundingClientRect();
        const [a, b] = [...x.querySelectorAll(".ck-b button")].map((y) =>
          y.getBoundingClientRect(),
        );
        const dehors = [...x.querySelectorAll("*")].filter((y) => {
          const z = y.getBoundingClientRect();
          return z.left < cadre.left || z.right > cadre.right;
        });
        const flotte = getComputedStyle(x).position === "fixed";
        const tient = cadre.top >= 0 && cadre.bottom <= innerHeight;
        const dernier = [...x.querySelectorAll("button")].pop();
        dernier.scrollIntoView({ block: "center" });
        const c = dernier.getBoundingClientRect();
        return {
          egaux: a.width === b.width && a.height === b.height,
          cote: a.top === b.top,
          dehors: dehors.map((y) => y.className || y.tagName),
          flotte,
          tient: tient || !flotte,
          atteint: dernier.contains(
            document.elementFromPoint(c.x + c.width / 2, c.y + c.height / 2),
          ),
          reperes: [x, ...x.querySelectorAll("button")]
            .map((y) =>
              [...y.attributes]
                .filter((z) => z.name.startsWith("data-ph-"))
                .map((z) => z.value),
            )
            .join(),
        };
      });
      // en italien, la croix qui vaut refus vient en plus
      reperes.add(
        r.reperes
          .replace(/^(question,.*),refuse$/, "$1")
          .replace("detail,refuse,", "detail,"),
      );
      const { egaux, cote, dehors, flotte, tient, atteint } = r;
      const ok = egaux && tient && atteint && !dehors.length;
      voir(
        ok && cote === (gros === 100) && flotte === (gros === 100),
        `6. ${lg}, ${largeur} px${gros > 100 ? `, texte à ${gros} %` : ""}, ${ecran} : refuser et accepter égaux, ${cote ? "côte à côte" : "l'un sous l'autre"}`,
        r,
      );
    }
    await ctx.close();
  }
}
voir(
  egal([...reperes].sort(), [
    "detail,refuse_all,accept_all,save",
    "question,refuse,accept,customize",
  ]),
  "6. les repères de PostHog sont les mêmes dans les sept langues",
  [...reperes],
);

// ---------- 7. Cookies interdits (un aperçu dans un cadre isolé) : le bandeau marche quand même ----------
{
  const { ctx } = await contexte(1440);
  await ctx.addInitScript(() => {
    const interdit = () => {
      throw new DOMException("cookies interdits", "SecurityError");
    };
    Object.defineProperty(Document.prototype, "cookie", {
      get: interdit,
      set: interdit,
      configurable: true,
    });
  });
  const avant = erreurs.length;
  const p = await page(ctx, `${SITE}/`);
  voir(
    await bandeau(p).isVisible(),
    "7. sans cookies possibles, le bandeau est là",
  );
  await appuyer(p, "customize");
  await appuyer(p, "accept_all");
  voir((await bandeau(p).count()) === 0, "7. et il se ferme au choix");
  // le choix est gardé pour la visite, dans l'onglet
  await p.goto(`${SITE}/tarifs/`, { waitUntil: "load" });
  voir(
    (await bandeau(p).count()) === 0,
    "7. la question ne revient pas à la page suivante",
  );
  await p.locator("footer [data-evoly-cookies]").click();
  voir(
    (await bandeau(p).locator("input:checked").count()) === 2,
    "7. le choix y tient (gardé pour la visite)",
  );
  voir(erreurs.length === avant, "7. sans erreur", erreurs.slice(avant));
  await ctx.close();
}

// ---------- 8. Dans le cadre d'un autre site (l'aperçu en artefact sur claude.ai) : le navigateur ignore les cookies
// du cadre ; le choix fait sur une page vaut pour les suivantes de la visite, sans rien d'autre sur l'appareil ----------
{
  const { ctx } = await contexte(1440, { encadrable: true });
  const CADRE = "https://cadre.example";
  await ctx.route(`${CADRE}/**`, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><title>Cadre</title><iframe src="${SITE}/" style="width:1400px;height:860px;border:0"></iframe>`,
    }),
  );
  const avant = erreurs.length;
  const p = await page(ctx, `${CADRE}/`);
  const dedans = () => p.frames().find((f) => f.url().startsWith(SITE));
  const dansLeCadre = p.frameLocator("iframe");
  voir(
    await bandeau(dansLeCadre).isVisible(),
    "8. dans le cadre, le bandeau est là",
  );
  await appuyer(dansLeCadre, "refuse");
  const garde = await dedans().evaluate(() => ({
    cookie: document.cookie.includes("evoly_consent="),
    visite: !!sessionStorage.getItem("evoly_consent"),
  }));
  voir(
    !garde.cookie && garde.visite,
    "8. le cookie n'y tient pas : le choix est gardé pour la visite",
    garde,
  );
  for (const chemin of ["/start/", "/en/pricing/"]) {
    await dedans().goto(`${SITE}${chemin}`, { waitUntil: "load" });
    voir(
      (await bandeau(dansLeCadre).count()) === 0,
      `8. la question ne revient pas sur ${chemin}`,
    );
  }
  voir(
    (await ctx.cookies(SITE)).length === 0,
    "8. aucun cookie sur l'appareil",
    await ctx.cookies(SITE),
  );
  voir(erreurs.length === avant, "8. sans erreur", erreurs.slice(avant));
  await ctx.close();
}

// ---------- 9. Au téléphone, la page reste vivante sous le bandeau : elle défile et s'écrit, rien n'y est caché pour de
// bon, le menu passe devant ----------
{
  const { ctx } = await contexte(402, { mouvement: true, hauteur: 714 });
  const p = await page(ctx, `${SITE}/start/`);
  const haut = async () => (await cadre(p, ".ck"))[1];
  await p.locator("#e-nom").fill("Bal des Lumières");
  const dessous = [];
  for (let i = 0; i < 12; i += 1) {
    await p.keyboard.press("Tab");
    await p.waitForTimeout(60);
    const bas = await p.evaluate(() => {
      const a = document.activeElement;
      return a.closest("main") && a.getBoundingClientRect().bottom;
    });
    if (bas > (await haut())) dessous.push(i);
  }
  voir(
    dessous.length === 0 && (await bandeau(p).isVisible()),
    "9. le bandeau reste pendant la saisie, et ce qui a le focus n'est jamais dessous",
    dessous,
  );
  await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await p.waitForTimeout(100);
  const gerer = await cadre(p, ".pf-ck button");
  voir(
    gerer[3] < (await haut()),
    "9. le bas de la page passe au-dessus de lui : « Gérer les cookies » s'atteint",
    [gerer, await haut()],
  );
  // le clavier du téléphone (simulé) prend la place du bas : le bandeau la lui laisse, puis revient
  await p.locator("#e-nom").focus();
  const clavier = (hauteur) =>
    p.evaluate((h) => {
      Object.defineProperty(visualViewport, "height", {
        value: h,
        configurable: true,
      });
      visualViewport.dispatchEvent(new Event("resize"));
    }, hauteur);
  await clavier(400);
  const ecarte = !(await p.locator(".ck").isVisible());
  await clavier(714);
  voir(
    ecarte && (await bandeau(p).isVisible()),
    "9. il s'écarte tant que le clavier est ouvert, puis revient",
  );
  await p.locator(".pf-ck [data-evoly-cookies]").click();
  voir(
    (await auTitre(p)) && (await nommes(p))[0] === "Fermer",
    "9. « Gérer les cookies » avant la réponse : le choix détaillé",
  );
  await appuyer(p, "close");
  voir(
    (await auBouton(p)) &&
      egal(await nommes(p), ["Refuser", "Accepter", "Personnaliser"]) &&
      (await accordLu(ctx)) === null,
    "9. fermé sans répondre : la question est toujours là, rien n'est enregistré",
    await nommes(p),
  );
  await appuyer(p, "customize");
  await p.waitForTimeout(300);
  await p.keyboard.press("Escape");
  voir(
    (await p.evaluate(() => document.activeElement.dataset.ckA)) ===
      "customize" && (await reponses(p)).length === 0,
    "9. Échap revient du choix détaillé à la question, sans rien compter",
  );
  await appuyer(p, "customize");
  await p.locator(".pf-ck [data-evoly-cookies]").click();
  voir(
    (await nommes(p))[0] === "Fermer",
    "9. « Gérer les cookies » pendant qu'on personnalise : la croix y est aussi",
    await nommes(p),
  );
  await appuyer(p, "close");
  // l'événement créé, dans l'espace organisateur : au-dessus de ses onglets et de la rangée « Aperçu », « Publier »
  await cree(p);
  await p.waitForTimeout(100);
  const [, dessusRangee] = await cadre(p, ".pf-bas");
  voir(
    (await cadre(p, ".ck"))[3] < dessusRangee &&
      dessusRangee < (await cadre(p, ".pf-tabs"))[1],
    "9. dans l'espace organisateur, il se pose au-dessus d'« Aperçu », « Publier » et des onglets",
    [await cadre(p, ".ck"), await cadre(p, ".pf-bas")],
  );
  // « Publier » dit ce qui manque au-dessus de lui : la rangée grandit, le bandeau monte avec elle
  await p.evaluate(() => {
    const manque = document.querySelector(".pf-barre [data-publier-k]");
    manque.querySelector("span").textContent =
      "Confirmez le nom avant de publier. ".repeat(3);
    manque.hidden = false;
  });
  await p.waitForTimeout(100);
  const [, plusHaut] = await cadre(p, ".pf-bas");
  voir(
    plusHaut < dessusRangee && (await cadre(p, ".ck"))[3] < plusHaut,
    "9. et il monte quand la rangée dit ce qui manque",
    [await cadre(p, ".ck"), await cadre(p, ".pf-bas")],
  );

  await p.goto(`${SITE}/`, { waitUntil: "load" });
  await p.waitForTimeout(400);
  await p.locator("[data-menu-btn]").first().click();
  await p.waitForTimeout(500);
  const [g, h, d, b] = await cadre(p, ".ck");
  voir(
    await p.evaluate(
      ([x, y]) => !document.elementFromPoint(x, y).closest(".ck"),
      [(g + d) / 2, (h + b) / 2],
    ),
    "9. le menu du site passe devant lui",
  );
  await p.keyboard.press("Escape");
  await p.waitForTimeout(400);
  // tout en bas de la page, la réponse ne fait rien bouger
  await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await p.waitForTimeout(500);
  const flottant = () =>
    p.locator(".hx-float").evaluate((x) => getComputedStyle(x).visibility);
  const avant = await cadre(p, "footer [data-evoly-cookies]");
  voir(
    avant[3] < (await haut()) && (await flottant()) === "hidden",
    "9. le pied reste lisible ; le bouton flottant attend la réponse",
    avant,
  );
  await appuyer(p, "accept");
  await parti(p);
  voir(
    egal(await cadre(p, "footer [data-evoly-cookies]"), avant) &&
      (await accordLu(ctx)).valeur.ads,
    "9. répondu tout en bas : rien ne bouge",
    [avant, await cadre(p, "footer [data-evoly-cookies]")],
  );
  await ctx.close();
}
{
  // entre 420 et 767 px, la barre du site a son bouton « Créer mon événement », qui s'efface d'habitude devant le flottant
  const { ctx } = await contexte(430);
  const p = await page(ctx, `${SITE}/`);
  const vus = () =>
    p.evaluate(() =>
      [".nav-cta", ".hx-float"].map((s) =>
        document.querySelector(s).checkVisibility({
          opacityProperty: true,
          visibilityProperty: true,
        }),
      ),
    );
  await p.evaluate(() => scrollTo(0, 1600));
  await p.waitForTimeout(500);
  const avant = await vus();
  await appuyer(p, "refuse");
  await parti(p);
  await p.waitForTimeout(300);
  voir(
    egal(
      [avant, await vus()],
      [
        [true, false],
        [false, true],
      ],
    ),
    "9. tant que le bouton flottant attend la réponse, celui de la barre du site reste",
    [avant, await vus()],
  );
  await ctx.close();
}
{
  // petit iPhone couché, 331 px pour la page dans Safari : la question se pose en haut de la page ; « Gérer les
  // cookies », dans le pied, l'ouvre où on est
  const { ctx } = await contexte(667, { hauteur: 331 });
  const p = await page(ctx, `${SITE}/tarifs/`);
  const flotte = () =>
    p.locator(".ck").evaluate((x) => getComputedStyle(x).position === "fixed");
  const places = [await flotte()];
  for (const height of [900, 331]) {
    await p.setViewportSize({ width: 667, height });
    await p.waitForTimeout(100);
    places.push(await flotte());
  }
  voir(
    egal(places, [false, true, false]),
    "9. écran très bas : en haut de la page ; l'écran s'agrandit, il flotte en bas",
    places,
  );
  // un iPhone couché, plusieurs onglets ouverts dans Safari : 292 px pour la page, elle reste à l'écran
  await p.setViewportSize({ width: 874, height: 292 });
  await p.waitForTimeout(100);
  voir(
    await flotte(),
    "9. iPhone couché, tous les onglets de Safari à l'écran : elle flotte encore",
  );
  await p.setViewportSize({ width: 667, height: 331 });
  await p.waitForTimeout(100);
  const gerer = p.locator("footer [data-evoly-cookies]");
  await gerer.scrollIntoViewIfNeeded();
  const avant = await cadre(p, "footer [data-evoly-cookies]");
  const enHaut = (await cadre(p, ".ck"))[3] < 0;
  await gerer.click();
  const [, h, , b] = await cadre(p, ".ck");
  const ouvert = (await auTitre(p)) && h >= 0 && b <= 331;
  await appuyer(p, "close");
  voir(
    enHaut &&
      ouvert &&
      (await auBouton(p)) &&
      (await cadre(p, ".ck"))[3] < 0 &&
      egal(await cadre(p, "footer [data-evoly-cookies]"), avant),
    "9. téléphone couché, « Gérer les cookies » au pied : ouvert à l'écran, puis refermé sans que la page ait bougé",
    [enHaut, ouvert, avant, await cadre(p, "footer [data-evoly-cookies]")],
  );
  await ctx.close();
}

{
  // de la tablette à l'ordinateur : à l'arrivée sur l'accueil, la barre de création est entière au-dessus de lui ; sous
  // « Personnaliser », il passe devant elle tout entière
  const { ctx } = await contexte(1440);
  const p = await page(ctx, `${SITE}/`);
  const coupee = [];
  const depasse = [];
  for (const [width, height] of [
    [744, 1059],
    [768, 954],
    [810, 1010],
    [1024, 768],
    [1180, 746],
    [1440, 789],
  ]) {
    await p.setViewportSize({ width, height });
    await p.reload({ waitUntil: "load" });
    await bandeau(p).waitFor();
    await p.waitForTimeout(200);
    if ((await cadre(p, ".hx-bar"))[3] > (await cadre(p, ".ck"))[1])
      coupee.push(width);
    if (width < 1000) continue;
    await appuyer(p, "customize");
    if ((await cadre(p, ".hx-bar"))[1] < (await cadre(p, ".ck"))[1])
      depasse.push(width);
  }
  voir(
    coupee.length === 0,
    "9. à l'arrivée sur l'accueil, la barre de création est entière au-dessus de lui",
    coupee,
  );
  voir(
    depasse.length === 0,
    "9. sous « Personnaliser », rien de la barre de création ne dépasse de lui",
    depasse,
  );
  // l'événement créé : aux bords du contenu, à droite du menu
  await p.goto(`${SITE}/start/`, { waitUntil: "load" });
  await bandeau(p).waitFor();
  await cree(p);
  const bords = [];
  for (const width of [1012, 1024, 1440, 1920]) {
    await p.setViewportSize({ width, height: 800 });
    await p.waitForTimeout(100);
    const [g, , d] = await cadre(p, ".ck");
    bords.push([g - 248, width - d]);
  }
  voir(
    egal(bords, [
      [32, 32],
      [48, 48],
      [48, 48],
      [48, 48],
    ]),
    "9. l'événement créé : aux bords de l'espace organisateur, à toute largeur",
    bords,
  );
  // sous la carte, la couleur de la section qui passe
  await p.goto(`${SITE}/tarifs/`, { waitUntil: "load" });
  await bandeau(p).waitFor();
  const bande = () =>
    p.evaluate(
      () => getComputedStyle(document.querySelector(".ck-sol")).backgroundColor,
    );
  const couleurs = [await bande()];
  await p
    .locator(".pg-gris")
    .first()
    .evaluate((x) => x.scrollIntoView());
  await p.waitForTimeout(200);
  couleurs.push(await bande());
  voir(
    egal(couleurs, ["rgb(255, 255, 255)", "rgb(245, 245, 247)"]),
    "9. la bande sous lui prend le blanc ou le gris de la page",
    couleurs,
  );
  // téléphone couché, « Personnaliser » : le texte défile, les boutons restent en vue
  const caches = [];
  for (const [width, height] of [
    [844, 390],
    [768, 380],
    [667, 375],
  ]) {
    await p.setViewportSize({ width, height });
    await p.goto(`${SITE}/tarifs/`, { waitUntil: "load" });
    await appuyer(p, "customize");
    await p.waitForTimeout(100);
    if ((await cadre(p, ".ck .btn-primary"))[3] > (await cadre(p, ".ck"))[3])
      caches.push(width);
  }
  voir(
    caches.length === 0,
    "9. téléphone couché, « Personnaliser » : « Enregistrer mes choix » reste en vue",
    caches,
  );
  await ctx.close();
}

// ---------- 10. Les pages légales se lisent sans la question ; « Gérer les cookies » y marche ----------
{
  const { ctx } = await contexte(1440);
  const p = await page(ctx, `${SITE}/cookies/`);
  for (const chemin of [
    "cookies",
    "privacy",
    "legal",
    "cgu",
    "conditions-de-vente",
    "sous-traitance",
  ]) {
    await p.goto(`${SITE}/${chemin}/`, { waitUntil: "load" });
    voir(
      (await bandeau(p).count()) === 0 &&
        (await p.locator("footer [data-evoly-cookies]").isVisible()),
      `10. /${chemin}/ : pas de question, « Gérer les cookies » dans le pied`,
    );
  }
  await p.locator("footer [data-evoly-cookies]").click();
  await appuyer(p, "close");
  voir(
    (await bandeau(p).count()) === 0 && (await ctx.cookies()).length === 0,
    "10. « Gérer les cookies » y ouvre le choix ; fermé, rien d'écrit et pas de question",
    await ctx.cookies(),
  );
  await p.goto(`${SITE}/`, { waitUntil: "load" });
  const dejaLa = () => bandeau(p).evaluate((x) => x.matches(".ck-la"));
  voir(
    (await bandeau(p).isVisible()) && !(await dejaLa()),
    "10. la question se pose à la page suivante, en montant du bord",
  );
  await p.locator('footer a[href*="tarifs/"]').click();
  await p.waitForURL(/\/tarifs\//);
  await bandeau(p).waitFor();
  voir(await dejaLa(), "10. d'une page à l'autre, elle est déjà là");
  await ctx.close();
}

// ---------- 11. En italien, la croix de la règle italienne : dès la question, et elle vaut refus ----------
{
  const { ctx } = await contexte(402);
  const p = await page(ctx, `${SITE}/it/start/`);
  const croix = bandeau(p).getByRole("button", { name: "Chiudi e rifiuta" });
  const [cible, fond] = await croix.evaluate((x) => {
    const r = x.getBoundingClientRect();
    const touche = (a, b) =>
      document.elementFromPoint(r.x + a, r.y + b)?.closest("button") === x;
    return [
      touche(18, -3) && touche(-3, 18) && touche(18, 38) && touche(38, 18),
      getComputedStyle(x).backgroundColor,
    ];
  });
  voir(
    cible && fond === "rgb(236, 236, 240)",
    "11. une croix qui dit ce qu'elle fait, 44 px à toucher, sur le gris de « Refuser »",
    [cible, fond],
  );
  await axe(p, "la question en italien, téléphone");
  await p.waitForTimeout(550);
  await croix.click();
  const a = await accordLu(ctx);
  voir(
    a && !a.valeur.analytics && !a.valeur.ads,
    "11. elle enregistre un refus",
    a && a.valeur,
  );
  voir(
    (await reponses(p)).pop()?.[1].consent_choice === "refuse",
    "11. compté comme un refus",
  );
  await p.locator("[data-evoly-cookies]").click();
  voir(
    (await nommes(p))[0] === "Chiudi",
    "11. un choix fait, la croix ne fait plus que fermer",
    await nommes(p),
  );
  voir(
    await bandeau(p)
      .getByRole("button", { name: "Chiudi", exact: true })
      .evaluate((x) => {
        const r = x.getBoundingClientRect();
        const la = document.elementFromPoint(r.x + 18, r.y + 1);
        return la?.closest("button") === x;
      }),
    "11. et elle se voit entière : rien ne coupe son bord",
  );
  await ctx.close();
}

// ---------- 12. Une réponse donnée avant l'arrivée de PostHog est comptée à son arrivée ; un appui par accident (deux fois
// de suite, ou au moment où le bandeau arrive) n'en est pas une, et n'atteint pas la page dessous ----------
{
  let arriver;
  const { ctx } = await contexte(1440, {
    attente: new Promise((r) => (arriver = r)),
    mouvement: true,
  });
  const p = await page(ctx, `${SITE}/`, false);
  const deuxFois = async (action) => {
    const bouton = bandeau(p).locator(`[data-ck-a="${action}"]`);
    await bouton.waitFor();
    await p.waitForTimeout(550);
    const r = await bouton.boundingBox();
    await p.mouse.dblclick(r.x + r.width / 2, r.y + r.height / 2);
  };
  await deuxFois("customize");
  voir(
    (await bandeau(p).locator("input").count()) === 2 &&
      (await bandeau(p).locator("input:checked").count()) === 0 &&
      (await accordLu(ctx)) === null,
    "12. un double clic sur « Personnaliser » ne coche ni n'enregistre rien",
  );
  await appuyer(p, "accept_all");
  await parti(p);
  voir(
    (await reponses(p)) === undefined && (await accordLu(ctx)).valeur.ads,
    "12. la réponse vaut tout de suite, sans PostHog",
  );
  arriver();
  await p.waitForFunction(() => window.__ph?.reponses.length);
  voir(
    egal(await reponses(p), [
      [
        "consent_choice",
        {
          consent_choice: "accept_all",
          consent_screen: "detail",
          analytics: true,
          ads: true,
        },
      ],
    ]) && egal(await appels(p), ["init", "opt_in", "start"]),
    "12. comptée une fois à son arrivée, après l'accord",
    [await reponses(p), await appels(p)],
  );
  await ctx.clearCookies();
  await p.goto(`${SITE}/tarifs/`, { waitUntil: "networkidle" });
  await p.evaluate(() => {
    window.__dessous = 0;
    document.addEventListener(
      "click",
      (e) => (window.__dessous += e.target.closest(".ck") ? 0 : 1),
      true,
    );
  });
  await deuxFois("refuse");
  await parti(p);
  voir(
    (await p.evaluate(() => window.__dessous)) === 0 &&
      (await reponses(p)).length === 1,
    "12. un double clic sur « Refuser » ne compte qu'une fois et n'atteint pas la page",
    await reponses(p),
  );
  // au clavier, sans la demi-seconde ; le bandeau qui s'efface n'écoute plus (une erreur se verrait à la fin)
  await ctx.clearCookies();
  await p.goto(`${SITE}/tarifs/`, { waitUntil: "networkidle" });
  await p.locator('.ck [data-ck-a="customize"]').press("Enter");
  await p.locator('.ck [data-ck-a="save"]').press("Enter");
  await p.keyboard.press("Escape");
  await parti(p);
  voir(
    (await accordLu(ctx)).valeur.analytics === false &&
      (await reponses(p)).length === 1,
    "12. Échap juste après la réponse ne la reprend pas",
    await reponses(p),
  );
  await ctx.close();
}

// ---------- 13. Une réponse donnée dans un autre onglet vaut dans celui-ci, le retrait d'un accord aussi, que le bandeau
// y soit ou non ----------
{
  const { ctx } = await contexte(1440);
  const p = await page(ctx, `${SITE}/`);
  const autre = await page(ctx, `${SITE}/tarifs/`);
  await appuyer(autre, "accept");
  const revenir = () =>
    p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  const google = async () =>
    (await couche(p))
      .filter((x) => x[0] === "consent" && x[1] === "update")
      .pop();
  voir(await bandeau(p).isVisible(), "13. l'autre onglet attend encore");
  await revenir();
  const m = await google();
  voir(
    (await bandeau(p).count()) === 0 &&
      egal(m?.[2], accepte) &&
      (await appels(p)).includes("opt_in") &&
      (await reponses(p)).length === 0,
    "13. au retour sur lui, le bandeau s'en va et la réponse vaut, sans être comptée deux fois",
    m,
  );
  await autre.locator("footer [data-evoly-cookies]").click();
  await appuyer(autre, "refuse_all");
  await revenir();
  voir(
    egal((await google())[2], refuse) &&
      egal((await appels(p)).slice(-2), ["stop", "opt_out"]) &&
      (await stockagePh(p)).length === 0 &&
      (await surPh(ctx)).length === 0,
    "13. l'accord retiré là-bas l'est ici : la mesure s'arrête, rien ne reste sur l'appareil",
    [await google(), await appels(p)],
  );
  const avant = (await appels(p)).length;
  await revenir();
  voir(
    (await appels(p)).length === avant,
    "13. revenir sans nouvelle réponse ne refait rien",
  );
  await p.locator("footer [data-evoly-cookies]").click();
  await autre.locator("footer [data-evoly-cookies]").click();
  await appuyer(autre, "accept_all");
  // la page retrouvée telle quelle par « Précédent »
  await p.evaluate(() =>
    dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
  );
  voir(
    (await bandeau(p).count()) === 0 &&
      egal((await google())[2], accepte) &&
      egal((await appels(p)).slice(-2), ["opt_in", "start"]),
    "13. le bandeau rouvert se ferme sur la réponse donnée ailleurs",
    [await google(), await appels(p)],
  );
  await ctx.close();
}

// ---------- 14. L'accueil et la création lui font sa place dès le premier affichage : rien ne bouge quand il arrive, ni
// quand il part, et rien d'utile n'est dessous ----------
for (const [chemin, sel, quoi] of [
  ["/", ".hx-bar", "la barre de création"],
  ["/start/", ".pf-cap:not(.pf-mini-cap)", "« Voir ma page »"],
])
  for (const [largeur, hauteur] of [
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
  ]) {
    let poser;
    const { ctx } = await contexte(largeur, {
      hauteur,
      question: new Promise((r) => (poser = r)),
    });
    const p = await ctx.newPage();
    await p.goto(SITE + chemin, { waitUntil: "commit" });
    await p.locator(sel).first().waitFor();
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    const seul = await cadre(p, sel);
    poser();
    await bandeau(p).waitFor();
    await p.waitForTimeout(200);
    const avec = await cadre(p, sel);
    const [, haut] = await cadre(p, ".ck");
    await appuyer(p, "refuse");
    await parti(p);
    voir(
      egal(seul, avec) && egal(avec, await cadre(p, sel)) && avec[3] <= haut,
      `14. ${chemin}, ${largeur} × ${hauteur} : ${quoi} reste entière, à la même place`,
      [seul, avec, haut, await cadre(p, sel)],
    );
    await ctx.close();
  }

// ---------- 15. Un appareil d'Evoly n'est pas compté (RG-RGPD-07), de evoly.me/?interne=oui jusqu'à ?interne=non ----------
{
  const { ctx, demandes } = await contexte(390);
  const appareil = async () =>
    (await ctx.cookies(SITE)).find((c) => c.name === "evoly_interne");
  const avis = (p) => p.locator(".ck-avis");
  // un onglet déjà ouvert, avec ses outils
  const ouvert = await page(ctx, `${SITE}/tarifs/`);
  const avant = { ...demandes };
  const passe = () =>
    ouvert.evaluate(() =>
      __ph.conf.before_send({ event: "$pageview", properties: {} }),
    );
  voir(
    avant.gtag === 1 && avant.posthog === 1 && (await passe()) !== null,
    "15. un appareil ordinaire est compté",
    avant,
  );
  const p = await page(
    ctx,
    `${SITE}/associations/?utm_source=essai&interne=oui`,
  );
  const pose = await appareil();
  voir(
    pose?.value === "1" &&
      pose.domain === ".evoly.me" &&
      pose.secure &&
      Math.abs(pose.expires - Date.now() / 1000 - 365 * 24 * 3600) < 60,
    "15. ?interne=oui pose le cookie pour un an, sur tout evoly.me",
    pose,
  );
  voir(
    (await avis(p).textContent()) ===
      "Ce navigateur est exclu des statistiques d’Evoly pour un an." &&
      p.url() === `${SITE}/associations/?utm_source=essai`,
    "15. une phrase le confirme, et la demande quitte l'adresse",
    [await avis(p).textContent(), p.url()],
  );
  const [gauche, haut, droite, bas] = await cadre(p, ".ck-avis");
  const barre = (await cadre(p, ".nav-in"))[3];
  voir(
    gauche >= 8 && droite <= 382 && haut >= barre && bas - haut <= 68,
    "15. la phrase tient à l'écran, sous la barre du site",
    [gauche, haut, droite, bas, barre],
  );
  voir((await passe()) === null, "15. l'onglet déjà ouvert n'envoie plus rien");
  await appuyer(p, "accept");
  await parti(p);
  await p.goto(`${SITE}/`, { waitUntil: "networkidle" });
  voir(
    egal(demandes, avant) &&
      (await p.evaluate(() => !window.gtag && !window.posthog)),
    "15. ni Google ni PostHog ne s'y chargent, même après un accord ; la question s'y pose comme ailleurs",
    demandes,
  );
  voir((await avis(p).count()) === 0, "15. sans la demande, aucune phrase");
  await p.goto(`${SITE}/?interne=non`, { waitUntil: "networkidle" });
  voir(
    !(await appareil()) &&
      (await avis(p).textContent()) ===
        "Ce navigateur est compté dans les statistiques d’Evoly." &&
      p.url() === `${SITE}/` &&
      demandes.gtag === avant.gtag + 1 &&
      demandes.posthog === avant.posthog + 1,
    "15. ?interne=non l'enlève : l'appareil est compté de nouveau, tout de suite",
    [await appareil(), demandes],
  );
  await avis(p).waitFor({ state: "detached", timeout: 12000 });
  voir(true, "15. la phrase s'en va d'elle-même");
  await ctx.close();
}

// ---------- 16. L'origine de la visite la suit jusqu'à la création, sans jamais en inventer une ; l'inscription confirmée
// part à Google une fois, avec un accord seulement (RG-RGPD-08) ----------
{
  const conversions = (p) =>
    couche(p).then((xs) =>
      xs.filter((x) => x[0] === "event" && x[1] !== "sign_up_start"),
    );
  // ce que start.js passe à la mesure quand l'application a créé le compte et l'organisation
  const confirmer = (p) =>
    p.evaluate(() =>
      dispatchEvent(
        new CustomEvent("evoly:mesure", {
          detail: ["sign_up", "organization_created"],
        }),
      ),
    );
  const versGoogle = [
    ["event", "sign_up"],
    ["event", "conversion", { send_to: "AW-18525196474/G9UICOXg0KQdELqhwIFF" }],
    ["event", "organization_created"],
    ["event", "conversion", { send_to: "AW-18525196474/xRrGCOLg0KQdELqhwIFF" }],
  ];

  // venu d'une annonce sur un iPhone (gbraid seul), sans répondre à la question ; l'accord n'est donné qu'à la création
  const a = await contexte(1440);
  const p = await page(a.ctx, `${SITE}/?utm_campaign=belgique&gbraid=abc123`);
  await p.locator("#hx-nom").fill("Bal des Lumières");
  await p.locator("#hx-nom").press("Enter");
  await p.waitForURL(/^https:\/\/evoly\.me\/start\//);
  await p.waitForLoadState("networkidle");
  voir(
    (await sourceLue(a.ctx)) === null,
    "16. sans réponse, aucune origine gardée",
  );
  const arrivee = "?utm_campaign=belgique&gbraid=abc123";
  const donnee = await adresseGoogle(p);
  voir(
    egal(donnee, {
      page_location: `${SITE}/start/${arrivee}`,
      page_referrer: `${SITE}/${arrivee}`,
    }) && new URL(p.url()).searchParams.get("evenement"),
    "16. Google n'a ni le nom de l'événement ni sa date, que porte l'adresse",
    [donnee, p.url()],
  );
  await confirmer(p);
  await p.evaluate(() =>
    document
      .querySelector("[data-mail-form]")
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
  );
  voir(
    (await couche(p)).every((x) => x[0] !== "event"),
    "16. ni aucune inscription transmise à Google, ni un clic vers la création où l'on est déjà",
    await couche(p),
  );
  await appuyer(p, "accept");
  const s = await sourceLue(a.ctx);
  voir(
    s &&
      s.source === "google" &&
      s.medium === "cpc" &&
      s.campaign === "belgique" &&
      s.gbraid === "abc123",
    "16. l'accord donné à la création : l'annonce de l'arrivée, qui a suivi depuis l'accueil",
    s,
  );
  voir(
    egal(await conversions(p), versGoogle),
    "16. l'inscription et l'organisation partent alors, avec leur conversion",
    await conversions(p),
  );
  await p.locator("[data-evoly-cookies]").first().click();
  await appuyer(p, "accept_all");
  voir(
    egal(await conversions(p), versGoogle),
    "16. une fois : une autre réponse ne les renvoie pas",
    await conversions(p),
  );
  await a.ctx.close();

  // un refus les oublie, même si l'accord vient ensuite
  const b = await contexte(1440);
  const q = await page(b.ctx, `${SITE}/start/`);
  await confirmer(q);
  await appuyer(q, "refuse");
  await q.locator("[data-evoly-cookies]").first().click();
  await appuyer(q, "accept_all");
  voir(
    (await conversions(q)).length === 0,
    "16. un refus les oublie, un accord donné plus tard ne les ramène pas",
    await conversions(q),
  );
  await b.ctx.close();

  // la mesure d'audience sans la publicité : l'inscription pour Google Analytics, sans conversion pour Google Ads
  const g = await contexte(1440);
  const w = await page(g.ctx, `${SITE}/start/`);
  await confirmer(w);
  await appuyer(w, "customize");
  await cocher(w, "analytics");
  await appuyer(w, "save");
  voir(
    egal(
      await conversions(w),
      versGoogle.filter((x) => x[1] !== "conversion"),
    ),
    "16. sans l'accord à la publicité, aucune conversion pour Google Ads",
    await conversions(w),
  );
  await g.ctx.close();

  // un lien simple emporte aussi la campagne, de page en page, jusqu'à la réponse ; après un refus, plus rien
  const c = await contexte(1440);
  const l = await page(
    c.ctx,
    `${SITE}/fonctionnalites/?utm_source=instagram&utm_medium=social&x=1`,
  );
  await l.locator('footer a[href="/tarifs/"]').first().click();
  await l.waitForURL(/\/tarifs\//);
  await l.locator('.nav a[href="/start/"]').first().click();
  await l.waitForURL(/\/start\//);
  const suite = new URL(l.url()).searchParams;
  suite.delete("depuis");
  voir(
    String(suite) === "utm_source=instagram&utm_medium=social",
    "16. les liens emportent la campagne, et elle seule",
    l.url(),
  );
  await appuyer(l, "accept");
  const o2 = await sourceLue(c.ctx);
  voir(
    o2 && o2.source === "instagram" && o2.medium === "social",
    "16. l'origine est celle de l'arrivée, deux pages plus tôt",
    o2,
  );
  await c.ctx.close();
  const e = await contexte(1440);
  const m = await page(e.ctx, `${SITE}/fonctionnalites/?utm_source=instagram`);
  await appuyer(m, "refuse");
  await m.locator('footer a[href="/tarifs/"]').first().click();
  await m.waitForURL(/\/tarifs\//);
  voir(
    m.url() === `${SITE}/tarifs/`,
    "16. la réponse donnée, les liens restent tels quels",
    m.url(),
  );
  await e.ctx.close();

  // ouvert dans un nouvel onglet (la molette, ou la touche Commande), le lien emporte la campagne et reprend son
  // adresse : un clic simple, ensuite, garde ce qui est tapé dans la barre
  const n = await contexte(1440);
  const o = await page(
    n.ctx,
    `${SITE}/billetterie-gala-etudiant/?utm_source=instagram`,
  );
  await o.locator('form[data-gbar] [name="evenement"]').fill("Bal");
  const bouton = o.locator(".nav-cta");
  for (const [quoi, comment] of [
    ["la molette", { button: "middle" }],
    ["la touche Commande", { modifiers: ["ControlOrMeta"] }],
  ]) {
    const onglet = n.ctx.waitForEvent("page");
    await bouton.click(comment);
    const neuf = await onglet;
    await neuf.waitForURL(/\/start\//);
    voir(
      new URL(neuf.url()).search === "?utm_source=instagram" &&
        (await bouton.getAttribute("href")) === "/start/",
      `16. ${quoi} : la campagne suit dans le nouvel onglet, et le lien garde son adresse`,
      [neuf.url(), await bouton.getAttribute("href")],
    );
    await neuf.close();
  }
  // une billetterie n'est pas mesurée : rien ne s'ajoute à son adresse
  const ajouts = await o.evaluate(() =>
    ["https://app.evoly.me/login", "https://bal.evoly.me/", "/aide/"].map(
      (href) => {
        const lien = document.createElement("a");
        lien.href = href;
        document.body.append(lien);
        let parti;
        addEventListener(
          "click",
          (e) => {
            parti = lien.href;
            e.preventDefault();
          },
          { once: true },
        );
        lien.click();
        lien.remove();
        return parti;
      },
    ),
  );
  voir(
    egal(ajouts, [
      "https://app.evoly.me/login?utm_source=instagram",
      "https://bal.evoly.me/",
      `${SITE}/aide/?utm_source=instagram`,
    ]),
    "16. le site et l'application reçoivent la campagne, jamais une billetterie",
    ajouts,
  );
  await bouton.click();
  await o.waitForURL(/\/start\//);
  voir(
    new URL(o.url()).searchParams.get("evenement") === "Bal" &&
      new URL(o.url()).searchParams.get("utm_source") === "instagram",
    "16. puis un clic simple garde ce qui est tapé dans la barre",
    o.url(),
  );
  await n.ctx.close();

  // depuis une autre page d'Evoly ou une connexion, sans campagne : l'arrivée n'est plus connue, rien n'est inventé
  for (const [depuis, attendu] of [
    [`${SITE}/tarifs/`, null],
    ["https://accounts.google.com/", null],
    ["https://appleid.apple.com/", null],
    ["https://www.google.be/", "www.google.be"],
  ]) {
    const { ctx } = await contexte(1440);
    const r = await ctx.newPage();
    await r.goto(`${SITE}/start/`, { referer: depuis, waitUntil: "load" });
    await appuyer(r, "accept");
    const o = await sourceLue(ctx);
    voir(
      (o && o.source) === attendu,
      `16. venu de ${depuis} : ${attendu ? "son origine" : "aucune origine inventée"}`,
      o,
    );
    await ctx.close();
  }
}

await nav.close();
voir(sorties.length === 0, "aucune demande hors de la machine", sorties);
voir(erreurs.length === 0, "aucune erreur dans les pages", erreurs);
console.log(
  defauts
    ? `\n${defauts} contrôle(s) en échec`
    : "\nTous les contrôles passent",
);
process.exit(defauts ? 1 : 0);
