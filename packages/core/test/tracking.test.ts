import { describe, expect, it } from "vitest";
import {
  acquisitionFromVisit,
  cleanPath,
  googleAllowed,
  googlePage,
  cleanUrl,
  cookieDomain,
  CONSENT_VERSION,
  googleConsent,
  INTERNAL_COOKIE,
  internalDevice,
  makeConsent,
  parseAcquisition,
  parseConsent,
  parseEvents,
  privateArea,
  replayAllowed,
  replayAttribute,
  replayText,
  scrubEvent,
  serializeAcquisition,
  serializeConsent,
  trackingAllowed,
  withoutClickIds,
} from "../src/tracking";

const visit = (url: string, referrer = "", adsAllowed = false) =>
  acquisitionFromVisit({
    url,
    referrer,
    baseDomain: "evoly.me",
    adsAllowed,
    now: new Date("2026-10-20T10:00:00Z"),
  })!;

describe("consentement (RGPD, ePrivacy)", () => {
  it("un choix valable est relu tel quel ; aucun choix, un choix illisible ou d'une ancienne version : le bandeau revient", () => {
    const c = makeConsent(true, false, new Date("2026-10-20T10:00:00Z"));
    expect(parseConsent(serializeConsent(c))).toEqual(c);
    expect(parseConsent(null)).toBeNull();
    expect(parseConsent("n'importe quoi")).toBeNull();
    expect(
      parseConsent(serializeConsent({ ...c, v: CONSENT_VERSION - 1 })),
    ).toBeNull();
    expect(
      parseConsent(
        encodeURIComponent(
          JSON.stringify({
            v: CONSENT_VERSION,
            analytics: "oui",
            ads: false,
            at: "x",
          }),
        ),
      ),
    ).toBeNull();
  });

  it("signaux de Google : tout refusé sans choix ; publicité refusée : aucune donnée publicitaire", () => {
    expect(googleConsent(null)).toEqual({
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    expect(googleConsent(makeConsent(true, false))).toEqual({
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
  });

  it("RG-RGPD-04 : publicité acceptée, Google mesure les inscriptions sans jamais personnaliser d'annonces", () => {
    const accepte = {
      ad_storage: "granted",
      ad_user_data: "granted",
      ad_personalization: "denied",
    };
    expect(googleConsent(makeConsent(true, true))).toEqual({
      analytics_storage: "granted",
      ...accepte,
    });
    expect(googleConsent(makeConsent(false, true))).toEqual({
      analytics_storage: "denied",
      ...accepte,
    });
  });
});

describe("source d'une visite", () => {
  it("paramètres de campagne, en priorité", () => {
    expect(
      visit(
        "https://evoly.me/tarifs?utm_source=newsletter&utm_medium=email&utm_campaign=rentree",
      ),
    ).toMatchObject({
      source: "newsletter",
      medium: "email",
      campaign: "rentree",
      landing: "/tarifs",
      firstAt: "2026-10-20T10:00:00.000Z",
    });
  });

  it("clic Google Ads : source et support déduits ; identifiant gardé seulement avec le consentement à la publicité", () => {
    // sur iPhone, l'annonce n'ajoute souvent que gbraid ou wbraid
    for (const id of ["gclid", "gbraid", "wbraid"])
      expect(visit(`https://evoly.me/?${id}=Cj0-abc_1`)).toMatchObject({
        source: "google",
        medium: "cpc",
      });
    expect(visit("https://evoly.me/?gclid=Cj0-abc_1").gclid).toBeUndefined();
    expect(visit("https://evoly.me/?gclid=Cj0-abc_1", "", true).gclid).toBe(
      "Cj0-abc_1",
    );
  });

  it("site d'origine : moteur de recherche (naturel) ou site tiers (lien) ; sans page précédente, « direct »", () => {
    expect(visit("https://evoly.me/", "https://www.google.be/")).toMatchObject({
      source: "www.google.be",
      medium: "organic",
    });
    expect(
      visit("https://evoly.me/", "https://www.facebook.com/groupe"),
    ).toMatchObject({
      source: "www.facebook.com",
      medium: "referral",
      referrer: "www.facebook.com",
    });
    expect(visit("https://evoly.me/")).toMatchObject({
      source: "direct",
      medium: "none",
      referrer: null,
    });
  });

  it("depuis une autre page d'Evoly ou une connexion : l'arrivée n'est plus connue, jamais un « direct » inventé, sauf si l'adresse porte encore la campagne (RG-RGPD-08)", () => {
    const interieures = [
      "https://evoly.me/",
      "https://club.evoly.me/gala",
      "http://localhost:3000/",
      "https://accounts.google.com/",
      "https://appleid.apple.com/",
    ];
    for (const depuis of interieures) {
      expect(visit("https://evoly.me/start/?retour=google", depuis)).toBeNull();
      expect(
        visit("https://evoly.me/start/?utm_source=instagram", depuis),
      ).toMatchObject({ source: "instagram", medium: "none", referrer: null });
      expect(visit("https://evoly.me/start/?gclid=abc", depuis)).toMatchObject({
        source: "google",
        medium: "cpc",
        referrer: null,
      });
    }
  });

  it("valeurs piégées : caractères dangereux retirés, longueurs bornées", () => {
    const a = visit(
      `https://evoly.me/?utm_source=${encodeURIComponent('<script>"x"</script>')}&utm_campaign=${"a".repeat(500)}`,
    );
    expect(a.source).not.toMatch(/[<>"]/);
    expect(a.campaign!.length).toBe(120);
  });

  it("cookie relu : champs connus seulement ; cookie illisible ou incomplet : aucune source", () => {
    const a = visit(
      "https://evoly.me/?utm_source=x&utm_medium=y&gclid=abc",
      "",
      true,
    );
    expect(parseAcquisition(serializeAcquisition(a))).toEqual(a);
    expect(
      parseAcquisition(
        encodeURIComponent(JSON.stringify({ ...a, admin: true })),
      ) as unknown as Record<string, unknown>,
    ).not.toHaveProperty("admin");
    expect(parseAcquisition("pas du json")).toBeNull();
    expect(
      parseAcquisition(encodeURIComponent(JSON.stringify({ medium: "y" }))),
    ).toBeNull();
    // sur le serveur, le cookie arrive déjà décodé : un « % » dans le nom d'une campagne ne l'efface pas
    const promo = visit("https://evoly.me/?utm_source=x&utm_campaign=-20%25");
    expect(promo.campaign).toBe("-20%");
    const recu = decodeURIComponent(serializeAcquisition(promo));
    expect(parseAcquisition(recu)).toEqual(promo);
  });

  it("publicité refusée ou consentement retiré : identifiants de clic retirés", () => {
    const a = visit("https://evoly.me/?gclid=abc&gbraid=def", "", true);
    expect(withoutClickIds(a)).not.toHaveProperty("gclid");
    expect(withoutClickIds(a)).not.toHaveProperty("gbraid");
    expect(withoutClickIds(a).source).toBe("google");
  });
});

describe("cookies sur tout le domaine, et événements confirmés", () => {
  it("site et application partagent le choix ; en local, aucun domaine", () => {
    expect(cookieDomain("evoly.me", "evoly.me")).toBe(".evoly.me");
    expect(cookieDomain("app.evoly.me", "evoly.me")).toBe(".evoly.me");
    expect(cookieDomain("localhost", "localhost:3001")).toBeUndefined();
    expect(cookieDomain("autre-site.be", "evoly.me")).toBeUndefined();
  });

  it("seuls les événements connus sont relus", () => {
    expect(parseEvents("sign_up,organization_created,purchase,<x>")).toEqual([
      "sign_up",
      "organization_created",
    ]);
    expect(parseEvents(undefined)).toEqual([]);
    // la virgule arrive encodée dans la page ; une valeur abîmée n'empêche jamais la page de s'ouvrir
    expect(parseEvents("sign_up%2Corganization_created")).toHaveLength(2);
    expect(parseEvents("%,sign_up")).toEqual(["sign_up"]);
  });
});

describe("appareils d'Evoly, jamais comptés (RG-RGPD-07)", () => {
  it("reconnus à leur cookie, mis à 1 ; tout autre appareil est compté", () => {
    const oui = `${INTERNAL_COOKIE}=1`;
    for (const cookies of [oui, `evoly_consent=x; ${oui}`, `${oui}; _ga=2`])
      expect(internalDevice(cookies), cookies).toBe(true);
    for (const cookies of [
      null,
      undefined,
      "",
      "evoly_consent=x",
      `${INTERNAL_COOKIE}=`,
      `${INTERNAL_COOKIE}=0`,
      `${oui}0`,
      `x_${oui}`,
    ])
      expect(internalDevice(cookies), String(cookies)).toBe(false);
  });
});

describe("PostHog : pages mesurées et données transmises (RG-RGPD-04)", () => {
  it("jamais sur les pages des acheteurs, le scanner, la billetterie intégrée, le back-office ni les liens à jeton", () => {
    for (const p of [
      "/",
      "/start",
      "/register",
      "/verify-email",
      "/onboarding",
      "/o/asso/events",
    ])
      expect(trackingAllowed(p)).toBe(true);
    for (const p of [
      "/integre/evt",
      "/scanner",
      "/acces-scanner/x",
      "/admin/acquisition",
      "/mon-espace",
      "/attente/jeton",
      "/alerte/jeton",
      "/desinscription/jeton",
      "/ambassadeur/jeton",
      "/invitations/jeton",
      "/reset-password",
      "/rappel/jeton",
      "/arret-rappels/jeton",
    ])
      expect(trackingAllowed(p)).toBe(false);
    expect(trackingAllowed("/scanners-pro")).toBe(true); // une rubrique, pas un début de mot
    expect(privateArea("/o/asso/orders")).toBe(true);
    expect(privateArea("/onboarding")).toBe(false);
    expect(replayAllowed("/o/asso")).toBe(true);
    expect(replayAllowed("/compte/securite")).toBe(false);
    expect(replayAllowed("/2fa")).toBe(false);
    expect(replayAllowed("/mon-espace")).toBe(false);
  });

  it("adresses : paramètres de campagne seulement, jeton et adresse e-mail retirés", () => {
    expect(
      cleanUrl(
        "https://app.evoly.me/verify-email?email=a%40b.be&utm_source=google#x",
      ),
    ).toBe("https://app.evoly.me/verify-email?utm_source=google");
    expect(cleanUrl("https://app.evoly.me/invitations/jeton-secret?x=1")).toBe(
      "https://app.evoly.me/invitations",
    );
    expect(cleanUrl("/o/asso/orders?q=jean")).toBe("/o/asso/orders");
    expect(cleanUrl("mailto:acheteur@exemple.be")).toBe("mailto:");
    expect(cleanUrl("")).toBe("");
    expect(cleanUrl("http://[")).toBe("");
    expect(cleanPath("/attente/jeton")).toBe("/attente");
    expect(cleanPath("/start")).toBe("/start");
  });

  it("hors du site et de l'application : le site seul, et jamais le nom d'une billetterie", () => {
    for (const [adresse, gardee] of [
      [
        "https://bal-de-jeanne.evoly.me/gala?utm_source=x",
        "https://*.evoly.me/",
      ],
      [
        "https://billets.cercle.be/bal-de-jeanne?p=1#x",
        "https://billets.cercle.be/",
      ],
      ["https://wa.me/?text=Bal%20de%20Jeanne", "https://wa.me/"],
      ["https://www.evoly.me/tarifs/?p=1", "https://www.evoly.me/tarifs/"],
      ["http://localhost:3001/start?p=1", "http://localhost:3001/start"],
    ] as const)
      expect(cleanUrl(adresse), adresse).toBe(gardee);
    expect(
      scrubEvent(
        {
          event: "$pageview",
          properties: { $referring_domain: "bal-de-jeanne.evoly.me" },
          $set_once: { $initial_referring_domain: "www.google.com" },
        },
        "/start",
      ),
    ).toEqual({
      event: "$pageview",
      properties: { $referring_domain: "*.evoly.me" },
      $set_once: { $initial_referring_domain: "www.google.com" },
    });
  });

  it("Google reçoit la page et la précédente sans ce qui y est saisi, avec ce qui les relie à une annonce", () => {
    const annonce =
      "utm_source=google&gclid=a1&gbraid=b2&wbraid=c3&dclid=d4&gclsrc=aw.ds&gad_source=1&gad_campaignid=7&_gl=1*x";
    expect(
      googlePage(
        `https://app.evoly.me/verify-email?email=a%40b.be&${annonce}#x`,
        "https://evoly.me/start/?evenement=Bal+de+Jeanne&prix=12&gclid=a1",
      ),
    ).toEqual({
      page_location: `https://app.evoly.me/verify-email?${annonce}`,
      page_referrer: "https://evoly.me/start/?gclid=a1",
    });
    expect(googlePage("https://app.evoly.me/rappel/jeton", "")).toEqual({
      page_location: "https://app.evoly.me/rappel",
    });
    // une recherche de l'espace organisateur, souvent le nom d'un acheteur : Google ne s'y charge pas
    expect(googleAllowed("/o/asso/orders", "?q=Jeanne")).toBe(false);
    expect(googleAllowed("/o/asso/orders", "?q=")).toBe(false);
    expect(googleAllowed("/o/asso/orders", "?event=x")).toBe(true);
    expect(googleAllowed("/register", "?q=x")).toBe(true);
    // ni sur la connexion qui y mène sans rechargement, ou qui mène à une page jamais mesurée et à son jeton
    const vers = (next: string) => `?next=${encodeURIComponent(next)}`;
    for (const next of [
      "/o/asso/orders?q=Jeanne",
      "/invitations/jeton",
      "/admin",
      `/register${vers("/invitations/jeton")}`,
      "http://[",
    ])
      expect(googleAllowed("/login", vers(next)), next).toBe(false);
    for (const next of ["/o/asso/orders", "/onboarding", ""])
      expect(googleAllowed("/login", vers(next)), next).toBe(true);
  });

  it("chaque événement : rien depuis une page non mesurée ; adresses nettoyées partout, y compris la personne", () => {
    expect(scrubEvent(null, "/start")).toBeNull();
    expect(scrubEvent({ event: "$pageview" }, "/mon-espace")).toBeNull();
    const e = scrubEvent(
      {
        event: "$pageview",
        properties: {
          $current_url: "https://app.evoly.me/verify-email?email=a%40b.be",
          $referrer: "https://app.evoly.me/invitations/jeton",
          $pathname: "/verify-email",
          title: "Vérifiez votre adresse",
        },
        $set: { $current_url: "https://app.evoly.me/start?utm_campaign=noel" },
        $set_once: {
          $initial_referrer: "https://www.google.com/search?q=evoly",
        },
      },
      "/verify-email",
    )!;
    expect(e.properties).toEqual({
      $current_url: "https://app.evoly.me/verify-email",
      $referrer: "https://app.evoly.me/invitations",
      $pathname: "/verify-email",
      title: "Vérifiez votre adresse", // hors de l'espace organisateur : le titre reste
    });
    expect(e.$set).toEqual({
      $current_url: "https://app.evoly.me/start?utm_campaign=noel",
    });
    expect(e.$set_once).toEqual({
      $initial_referrer: "https://www.google.com/",
    });
    expect(scrubEvent({ event: "x" }, "/start")).toEqual({ event: "x" });
  });

  it("mesures de vitesse et cartes de chaleur : l'adresse entière s'y trouvait plus loin que les propriétés, ou à la place d'un nom", () => {
    const page = "https://evoly.me/start/?evenement=Bal+de+Jeanne&prix=12";
    const mesure = () => ({
      name: "LCP",
      value: 812,
      $current_url: page,
      navigationURL: page,
      attribution: { url: `${page}#haut`, target: "h1" },
      entries: [{ url: page }],
    });
    // un élément de la page se contient lui-même (React) : jamais parcouru
    class Element {
      moi = this;
      url = page;
    }
    const element = new Element();
    const e = scrubEvent(
      {
        event: "$web_vitals",
        properties: {
          $current_url: page,
          $web_vitals_LCP_value: 812,
          $web_vitals_LCP_event: mesure(),
          element,
        },
        $set: { premiere: { $current_url: page } },
      },
      "/start/",
    )!;
    const nette = "https://evoly.me/start/";
    expect(e.properties).toEqual({
      $current_url: nette,
      $web_vitals_LCP_value: 812,
      $web_vitals_LCP_event: {
        name: "LCP",
        value: 812,
        $current_url: nette,
        navigationURL: nette,
        attribution: { url: nette, target: "h1" },
        entries: [{ url: nette }],
      },
      element,
    });
    expect(element.url).toBe(page);
    expect(e.$set).toEqual({ premiere: { $current_url: nette } });

    const point = (x: number) => ({ x, y: 1, target_fixed: false });
    expect(
      scrubEvent(
        {
          event: "$$heatmap",
          properties: {
            $heatmap_data: {
              [page]: [point(1)],
              "https://evoly.me/start/?evenement=Gala": [point(2), point(3)],
              "https://evoly.me/": "illisible",
            },
          },
        },
        "/start/",
      )!.properties,
    ).toEqual({ $heatmap_data: { [nette]: [point(1), point(2), point(3)] } });
  });

  it("espace organisateur : aucun texte d'un clic (noms des acheteurs), liens gardés sans paramètres", () => {
    const e = scrubEvent(
      {
        event: "$autocapture",
        properties: {
          $el_text: "Jeanne Dupont",
          title: "Commandes",
          $elements: [
            {
              tag_name: "a",
              $el_text: "Jeanne Dupont",
              attr__href: "/o/asso/orders/c1?q=jeanne",
              "attr__aria-label": "Commande de Jeanne Dupont",
              attr__class: "ligne",
            },
            null,
          ],
          $elements_chain:
            'a.ligne:text="Jeanne Dupont"attr__href="/o/asso/orders/c1?q=jeanne"attr__title="Jeanne"attr__class="ligne"nth-child="1"',
        },
      },
      "/o/asso/orders",
    )!;
    expect(e.properties).toEqual({
      $elements: [
        {
          tag_name: "a",
          attr__href: "/o/asso/orders/c1",
          attr__class: "ligne",
        },
        null,
      ],
      $elements_chain:
        'a.ligne:attr__href="/o/asso/orders/c1"attr__class="ligne"nth-child="1"',
    });
    // la réponse au bandeau des cookies n'a aucun texte de la page : elle reste entière, ici aussi
    const answer = {
      consent_choice: "refuse",
      consent_screen: "question",
      analytics: false,
      ads: false,
    };
    expect(
      scrubEvent(
        { event: "consent_choice", properties: { ...answer } },
        "/o/asso/orders",
      )!.properties,
    ).toEqual(answer);
    // hors de l'espace organisateur : les textes des boutons restent, les adresses sont nettoyées
    const f = scrubEvent(
      {
        event: "$autocapture",
        properties: {
          $el_text: "Créer ma billetterie",
          $elements: [
            { $el_text: "Créer ma billetterie", attr__href: "/start?email=a" },
          ],
          $elements_chain: 'a:text="Créer ma billetterie"href="/start?email=a"',
        },
      },
      "/start",
    )!;
    expect(f.properties).toEqual({
      $el_text: "Créer ma billetterie",
      $elements: [{ $el_text: "Créer ma billetterie", attr__href: "/start" }],
      $elements_chain: 'a:text="Créer ma billetterie"href="/start"',
    });
  });

  it("sessions rejouées : aucun texte dans l'espace organisateur, jamais une adresse e-mail ailleurs", () => {
    expect(replayText("Jeanne Dupont, 2 billets", "/o/asso/orders")).toBe(
      "****** ******* * *******",
    );
    expect(
      replayText("Code envoyé à jeanne.d+bal@exemple.be. Modifier", "/login"),
    ).toBe("Code envoyé à ************************ Modifier");
    expect(replayText("Billets @ 12 €", "/login")).toBe("Billets @ 12 €");
    // les pages où aucune session ne s'enregistre : rien de lisible, si l'une d'elles y arrivait
    for (const p of ["/compte/securite", "/2fa", "/mon-espace"])
      expect(replayText("JBSW Y3DP", p), p).toBe("**** ****");
  });

  it("sessions rejouées : un attribut ne dit jamais un nom, un lien ne garde que ses campagnes", () => {
    const lien =
      "https://evoly.me/start/?evenement=Bal+de+Jeanne&utm_source=x#";
    expect(replayAttribute("aria-label", "Écrire à Jeanne", "button")).toBe(
      "****** * ******",
    );
    expect(replayAttribute("title", "Jeanne", "SPAN")).toBe("******");
    expect(replayAttribute("href", lien, "A")).toBe(
      "https://evoly.me/start/?utm_source=x",
    );
    expect(replayAttribute("href", "mailto:jeanne@exemple.be", "a")).toBe(
      "mailto:",
    );
    expect(replayAttribute("action", "/recherche?q=jeanne", "FORM")).toBe(
      "/recherche",
    );
    expect(replayAttribute("formaction", "/x?q=jeanne", "BUTTON")).toBe("/x");
    // l'aperçu d'un e-mail est une page entière, avec le nom de qui le recevra
    expect(replayAttribute("srcdoc", "<p>Bonjour Jeanne</p>", "IFRAME")).toBe(
      "",
    );
    // ce qui dessine la page ne change pas : une icône, une feuille de style, une classe
    expect(replayAttribute("href", "#i-check", "use")).toBe("#i-check");
    expect(replayAttribute("href", "/a.css?v=1", "LINK")).toBe("/a.css?v=1");
    expect(replayAttribute("class", "btn", "A")).toBe("btn");
  });

  it("enregistrements de session : adresse des pages nettoyée", () => {
    const e = scrubEvent(
      {
        event: "$snapshot",
        properties: {
          $snapshot_data: [
            {
              type: 4,
              data: {
                href: "https://app.evoly.me/verify-email?email=a%40b.be",
                width: 390,
              },
            },
            {
              type: 5,
              data: {
                tag: "$pageview",
                payload: { href: "https://app.evoly.me/start?token=x" },
              },
            },
            { type: 3, data: { source: 2 } },
            { type: 2 },
            "illisible",
          ],
        },
      },
      "/verify-email",
    )!;
    expect(e.properties!.$snapshot_data).toEqual([
      {
        type: 4,
        data: { href: "https://app.evoly.me/verify-email", width: 390 },
      },
      {
        type: 5,
        data: {
          tag: "$pageview",
          payload: { href: "https://app.evoly.me/start" },
        },
      },
      { type: 3, data: { source: 2 } },
      { type: 2 },
      "illisible",
    ]);
    expect(
      scrubEvent(
        { event: "$snapshot", properties: { $snapshot_data: "x" } },
        "/start",
      ),
    ).toEqual({
      event: "$snapshot",
      properties: { $snapshot_data: "x" },
    });
  });
});
