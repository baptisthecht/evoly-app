// Le bandeau des cookies et la mesure d'audience du site (tracking.js, docs/TRACKING.md, RG-RGPD-04), essayés dans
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
window.__ph = { appels: [] };
window.posthog = {
  _in: false,
  init(cle, conf) { __ph.cle = cle; __ph.conf = conf; __ph.appels.push("init"); conf.loaded(this); },
  has_opted_in_capturing() { return this._in; },
  opt_in_capturing() {
    this._in = true;
    __ph.appels.push("opt_in");
    localStorage.setItem("ph_${CLE}_posthog", "{}");
    document.cookie = "ph_${CLE}_posthog=1; Path=/; Domain=.evoly.me; Secure; SameSite=Lax";
  },
  opt_out_capturing() { this._in = false; __ph.appels.push("opt_out"); },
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

const nav = await chromium.launch();
const sorties = []; // adresses hors de la machine demandées par une page (aucune attendue)
const erreurs = [];

// encadrable : la page servie comme par l'hôte d'un artefact, qui la laisse mettre dans un cadre (sans X-Frame-Options)
async function contexte(largeur = 1440, encadrable = false) {
  const ctx = await nav.newContext({
    viewport: { width: largeur, height: largeur < 768 ? 812 : 900 },
    reducedMotion: "reduce",
  });
  const demandes = { gtag: 0, posthog: 0 };
  await ctx.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    if (u.origin === SITE) {
      if (u.pathname === "/relais/static/array.js") {
        demandes.posthog += 1;
        return route.fulfill({
          contentType: "text/javascript",
          body: FAUX_POSTHOG,
        });
      }
      if (u.pathname.startsWith("/relais/")) {
        sorties.push(u.href);
        return route.fulfill({ status: 204 });
      }
      // la page de l'aperçu local, telle quelle (sans sa compression : fetch l'a déjà retirée)
      const r = await fetch(BASE + u.pathname + u.search, {
        redirect: "manual",
      });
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

async function page(ctx, url) {
  const p = await ctx.newPage();
  p.on("pageerror", (e) => erreurs.push(`${url} : ${e}`));
  p.on(
    "console",
    (m) => m.type() === "error" && erreurs.push(`${url} : ${m.text()}`),
  );
  await p.goto(url, { waitUntil: "load" });
  // les outils se chargent après « load », quand le navigateur est libre : attendre que le réseau se taise
  await p.waitForLoadState("networkidle");
  return p;
}

const bandeau = (p) => p.locator("section.ck[role=dialog]");
const couche = (p) =>
  p.evaluate(() => (window.dataLayer || []).map((x) => Array.from(x)));
const appels = (p) =>
  p.evaluate(() => (window.__ph ? window.__ph.appels.slice() : null));
const accordLu = async (ctx, url = SITE) => {
  const c = (await ctx.cookies(url)).find((x) => x.name === "evoly_consent");
  return c ? { ...c, valeur: JSON.parse(decodeURIComponent(c.value)) } : null;
};
const sourceLue = async (ctx, url = SITE) => {
  const c = (await ctx.cookies(url)).find((x) => x.name === "evoly_src");
  return c ? JSON.parse(decodeURIComponent(c.value)) : null;
};
const surPh = (ctx) =>
  ctx
    .cookies(SITE)
    .then((cs) => cs.filter((c) => /^_*ph_/.test(c.name)).map((c) => c.name));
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

// ---------- 1. Première visite sur evoly.me (ordinateur) : le bandeau, et rien sur l'appareil avant le choix ----------
{
  const { ctx, demandes } = await contexte(1440);
  const p = await page(ctx, `${SITE}/`);
  const b = bandeau(p);
  voir(await b.isVisible(), "1. le bandeau s'ouvre à la première visite");
  voir(
    (await b.getAttribute("aria-labelledby")) === "ck-t" &&
      (await p.locator("#ck-t").textContent()) === "Vos cookies",
    "1. il porte son titre, « Vos cookies »",
  );
  const boutons = await b.locator("button").allTextContents();
  voir(
    egal(boutons, ["Tout refuser", "Personnaliser", "Tout accepter"]),
    "1. trois boutons au même rang",
    boutons,
  );
  const classes = await b
    .locator("button")
    .evaluateAll((bs) => bs.map((x) => x.className));
  voir(new Set(classes).size === 1, "1. les trois de la même forme", classes);
  voir(
    (await b.locator("input").count()) === 0,
    "1. rien de coché d'avance (les choix sont sous « Personnaliser »)",
  );
  voir(
    await p.evaluate(() => document.activeElement === document.body),
    "1. le focus n'est pas déplacé à l'arrivée",
  );
  const suivants = [];
  for (let i = 0; i < 5; i += 1) {
    await p.keyboard.press("Tab");
    suivants.push(
      await p.evaluate(
        () =>
          (document.activeElement.closest(".ck") ? "bandeau : " : "") +
          (document.activeElement.className === "skip"
            ? "skip"
            : document.activeElement.textContent),
      ),
    );
  }
  voir(
    egal(suivants, [
      "skip",
      "bandeau : Politique cookies",
      "bandeau : Tout refuser",
      "bandeau : Personnaliser",
      "bandeau : Tout accepter",
    ]),
    "1. au clavier : « Aller au contenu », puis le bandeau",
    suivants,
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
      },
      $set: { $current_url: "https://evoly.me/?gclid=x" },
      $set_once: { $initial_referrer: "https://lien.example/?id=7" },
    });
    const r = __ph.conf.session_recording.maskCapturedNetworkRequestFn({
      name: "https://evoly.me/x?email=y",
    });
    return { e, r: r.name };
  });
  voir(
    egal(net.e.properties, {
      $current_url: "https://evoly.me/tarifs/?utm_source=lk",
      $referrer: "https://www.google.com/search",
      $pathname: "/tarifs/",
      $elements_chain: 'a:href="/start?utm_medium=y"nth-child="1"text="Créer"',
      $elements: [{ attr__href: "mailto:", $el_text: "Écrire" }],
      $snapshot_data: [{ type: 4, data: { href: "https://evoly.me/aide/" } }],
    }) &&
      net.e.$set.$current_url === "https://evoly.me/" &&
      net.e.$set_once.$initial_referrer === "https://lien.example/" &&
      net.r === "https://evoly.me/x",
    "1. PostHog : adresses réduites aux paramètres de campagne (événements, clics, sessions, requêtes)",
    net,
  );
  await axe(p, "bandeau ouvert, ordinateur");
  // « Tout refuser »
  await b.getByRole("button", { name: "Tout refuser" }).click();
  voir(
    (await bandeau(p).count()) === 0,
    "1. « Tout refuser » ferme le bandeau",
  );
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
  await p.reload({ waitUntil: "load" });
  voir(
    (await bandeau(p).count()) === 0,
    "1. le bandeau ne revient pas à la visite suivante",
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
  voir(await b2.isVisible(), "2. il rouvre le bandeau");
  voir(
    await p.evaluate(() => document.activeElement.classList.contains("ck")),
    "2. le focus va au bandeau",
  );
  const cases = await b2
    .locator("input[type=checkbox]")
    .evaluateAll((xs) => xs.map((x) => [x.dataset.ck, x.checked, x.disabled]));
  voir(
    egal(cases, [
      ["necessary", true, true],
      ["analytics", false, false],
      ["ads", false, false],
    ]),
    "2. les choix sont affichés : nécessaires toujours actifs, le reste comme choisi",
    cases,
  );
  voir(
    egal(await b2.locator("button").allTextContents(), [
      "Tout refuser",
      "Enregistrer mes choix",
      "Tout accepter",
    ]),
    "2. « Enregistrer mes choix » à la place de « Personnaliser »",
  );
  await axe(p, "choix détaillés, ordinateur");
  await p.keyboard.press("Escape");
  voir((await bandeau(p).count()) === 0, "2. Échap referme le bandeau rouvert");
  voir(
    await p.evaluate(() =>
      document.activeElement.hasAttribute("data-evoly-cookies"),
    ),
    "2. le focus revient au bouton du pied",
  );
  voir(
    (await accordLu(ctx)).valeur.analytics === false,
    "2. le choix d'avant reste",
  );
  await gerer.click();
  await bandeau(p).locator('[data-ck="analytics"]').check();
  await bandeau(p)
    .getByRole("button", { name: "Enregistrer mes choix" })
    .click();
  const a2 = (await accordLu(ctx)).valeur;
  voir(
    a2.analytics === true && a2.ads === false,
    "2. « Mesure d'audience » seule est enregistrée",
    a2,
  );
  voir(
    await p.evaluate(() =>
      document.activeElement.hasAttribute("data-evoly-cookies"),
    ),
    "2. le focus revient au bouton du pied",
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
    (await p.locator("#ck-t").textContent()) === "Your cookies",
    "3. le bandeau dans la langue de la page",
  );
  voir(
    egal(await b.locator("button").allTextContents(), [
      "Refuse all",
      "Customise",
      "Accept all",
    ]),
    "3. ses boutons aussi",
    await b.locator("button").allTextContents(),
  );
  const lien = b.locator(".dialog-body a");
  voir(
    (await lien.getAttribute("href")) === "/cookies/" &&
      (await lien.getAttribute("hreflang")) === "fr",
    "3. la politique cookies, en français, le dit (hreflang)",
  );
  const geo = await p.evaluate(() => {
    const r = document.querySelector(".ck").getBoundingClientRect();
    const bs = [...document.querySelectorAll(".ck .dialog-foot .btn")].map(
      (x) => x.getBoundingClientRect(),
    );
    const pied = document
      .querySelector(".ck .dialog-foot")
      .getBoundingClientRect();
    return {
      dedans:
        r.left >= 0 &&
        r.right <= innerWidth &&
        r.top >= 0 &&
        r.bottom <= innerHeight,
      marges: [
        Math.round(r.left),
        Math.round(innerWidth - r.right),
        Math.round(innerHeight - r.bottom),
      ],
      pleins: bs.every((x) => Math.round(x.width) === Math.round(pied.width)),
      empiles: bs.every((x, i) => i === 0 || x.top >= bs[i - 1].bottom),
      hauteurs: bs.map((x) => Math.round(x.height)),
      defile:
        parseFloat(
          getComputedStyle(document.documentElement).scrollPaddingBottom,
        ) >= r.height,
    };
  });
  voir(
    geo.dedans && egal(geo.marges, [20, 20, 20]),
    "3. tout le bandeau à l'écran, aux marges de la page (20 px)",
    geo,
  );
  voir(
    geo.pleins && geo.empiles && geo.hauteurs.every((h) => h === 50),
    "3. boutons empilés, pleine largeur, 50 px",
    geo,
  );
  voir(geo.defile, "3. la page défile au-dessus du bandeau (WCAG 2.4.11)", geo);
  await axe(p, "bandeau ouvert, téléphone");
  await b.getByRole("button", { name: "Accept all" }).click();
  const a = (await accordLu(ctx)).valeur;
  voir(a.analytics && a.ads, "3. « Accept all » : tout accordé", a);
  const s = await sourceLue(ctx);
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
  voir(
    await p.evaluate(
      () => document.documentElement.style.scrollPaddingBottom === "",
    ),
    "3. la marge de défilement s'en va avec le bandeau",
  );
  await p.locator("footer [data-evoly-cookies]").click();
  await bandeau(p).getByRole("button", { name: "Refuse all" }).click();
  const r = (await accordLu(ctx)).valeur;
  voir(!r.analytics && !r.ads, "3. « Refuse all » retire tout", r);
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
  await bandeau(p).getByRole("button", { name: "Tout accepter" }).click();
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
  voir(
    await bandeau(p).isVisible(),
    "5. hors d'evoly.me, le bandeau s'affiche",
  );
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
  await bandeau(p).getByRole("button", { name: "Tout refuser" }).click();
  const a = await accordLu(ctx, BASE);
  voir(
    a && a.domain === new URL(BASE).hostname,
    "5. le choix gardé pour cet hôte seul",
    a && a.domain,
  );
  await ctx.close();
}

// ---------- 6. Les trois boutons : sur une ligne (toujours à l'ordinateur), ou empilés, jamais un seul à la ligne ----
for (const [largeur, lg] of [
  [1440, "fr"],
  [1440, "nl"],
  [1440, "pt"],
  [1024, "pt"],
  [768, "de"],
  [600, "pt"],
  [600, "fr"],
]) {
  const { ctx } = await contexte(largeur);
  const p = await page(ctx, `${SITE}/${lg === "fr" ? "" : lg + "/"}`);
  for (const mode of ["simple", "choix"]) {
    if (mode === "choix") await p.locator(".ck [data-ck-a=custom]").click();
    // les polices chargées, et deux tours d'image : le bandeau s'est rangé
    await p.evaluate(() =>
      document.fonts.ready.then(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          ),
      ),
    );
    const r = await p.evaluate(() => {
      const bs = [...document.querySelectorAll(".ck .dialog-foot .btn")].map(
        (b) => b.getBoundingClientRect(),
      );
      const pied = document
        .querySelector(".ck .dialog-foot")
        .getBoundingClientRect();
      return {
        lignes: new Set(bs.map((b) => Math.round(b.top))).size,
        pleins: bs.every((b) => Math.round(b.width) === Math.round(pied.width)),
      };
    });
    const ok = r.lignes === 1 || (r.lignes === 3 && r.pleins);
    voir(
      ok && (largeur < 1024 || r.lignes === 1),
      `6. ${lg}, ${largeur} px, ${mode} : ${r.lignes === 1 ? "sur une ligne" : "empilés en pleine largeur"}`,
      r,
    );
  }
  await ctx.close();
}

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
    "7. sans cookies possibles, le bandeau s'ouvre",
  );
  await bandeau(p).getByRole("button", { name: "Tout refuser" }).click();
  voir((await bandeau(p).count()) === 0, "7. et se ferme au choix");
  // le choix est gardé pour la visite, dans l'onglet : le bandeau ne revient pas à la page suivante
  await p.goto(`${SITE}/tarifs/`, { waitUntil: "load" });
  voir(
    (await bandeau(p).count()) === 0,
    "7. le choix tient à la page suivante (gardé pour la visite)",
  );
  await p.locator("footer [data-evoly-cookies]").click();
  voir(await bandeau(p).isVisible(), "7. « Gérer les cookies » le rouvre");
  voir(
    (await bandeau(p).locator('[data-ck="analytics"]').isChecked()) === false,
    "7. avec le choix gardé (mesure non cochée)",
  );
  voir(erreurs.length === avant, "7. sans erreur", erreurs.slice(avant));
  await ctx.close();
}

// ---------- 8. Dans le cadre d'un autre site (l'aperçu en artefact sur claude.ai) : le navigateur ignore les cookies
// du cadre ; le choix fait sur une page vaut pour les suivantes de la visite, sans rien d'autre sur l'appareil ----------
{
  const { ctx } = await contexte(1440, true);
  const CADRE = "https://cadre.example";
  await ctx.route(`${CADRE}/**`, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><title>Cadre</title><iframe src="${SITE}/" style="width:1400px;height:860px;border:0"></iframe>`,
    }),
  );
  const avant = erreurs.length;
  const p = await page(ctx, `${CADRE}/`);
  const cadre = () => p.frames().find((f) => f.url().startsWith(SITE));
  const dansLeCadre = p.frameLocator("iframe");
  voir(
    await dansLeCadre.locator("section.ck[role=dialog]").isVisible(),
    "8. dans le cadre, le bandeau s'ouvre",
  );
  await dansLeCadre
    .locator("section.ck[role=dialog]")
    .getByRole("button", { name: "Tout refuser" })
    .click();
  const garde = await cadre().evaluate(() => ({
    cookie: document.cookie.includes("evoly_consent="),
    visite: !!sessionStorage.getItem("evoly_consent"),
  }));
  voir(
    !garde.cookie && garde.visite,
    "8. le cookie n'y tient pas : le choix est gardé pour la visite",
    garde,
  );
  for (const chemin of ["/start/", "/en/pricing/"]) {
    await cadre().goto(`${SITE}${chemin}`, { waitUntil: "load" });
    voir(
      (await dansLeCadre.locator("section.ck[role=dialog]").count()) === 0,
      `8. le bandeau ne revient pas sur ${chemin}`,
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

await nav.close();
voir(sorties.length === 0, "aucune demande hors de la machine", sorties);
voir(erreurs.length === 0, "aucune erreur dans les pages", erreurs);
console.log(
  defauts
    ? `\n${defauts} contrôle(s) en échec`
    : "\nTous les contrôles passent",
);
process.exit(defauts ? 1 : 0);
