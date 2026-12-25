import { describe, expect, it } from "vitest";
import {
  acquisitionFromVisit,
  cleanPath,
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
  });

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
    expect(googleConsent(makeConsent(true, true)).ad_user_data).toBe("granted");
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
    expect(visit("https://evoly.me/?gclid=Cj0-abc_1")).toMatchObject({
      source: "google",
      medium: "cpc",
    });
    expect(visit("https://evoly.me/?gclid=Cj0-abc_1").gclid).toBeUndefined();
    expect(visit("https://evoly.me/?gclid=Cj0-abc_1", "", true).gclid).toBe(
      "Cj0-abc_1",
    );
  });

  it("site d'origine : moteur de recherche (naturel) ou site tiers (lien) ; nos propres sites ne sont jamais une source", () => {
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
    expect(
      visit("https://app.evoly.me/register", "https://evoly.me/"),
    ).toMatchObject({ source: "direct", medium: "none", referrer: null });
    expect(
      visit("https://app.evoly.me/register", "https://club.evoly.me/gala"),
    ).toMatchObject({ source: "direct" });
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
      $initial_referrer: "https://www.google.com/search",
    });
    expect(scrubEvent({ event: "x" }, "/start")).toEqual({ event: "x" });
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
