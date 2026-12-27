import {
  CONSENT_COOKIE,
  CONSENT_VERSION,
  EVENT_COOKIE,
  INTERNAL_COOKIE,
  parseAcquisition,
  parseConsent,
  SOURCE_COOKIE,
} from "@evoly/core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import it_ from "../../../../packages/i18n/messages/it.json";
import { CookieSettingsButton } from "@/components/tracking/CookieSettingsButton";
import { openConsent } from "@/components/tracking/cookies";
import { buttonClass } from "@/components/ui/Button";
import { Fr } from "./intl";

const nav = vi.hoisted(() => ({ path: "/register" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path }));
const texts = (m: unknown) =>
  (m as Record<string, Record<string, string>>).consent!;
const t = texts(fr);
const cookie = (name: string) =>
  document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))?.[1] ?? null;
const clearCookies = () =>
  document.cookie
    .split(";")
    .forEach(
      (c) =>
        (document.cookie = `${c.split("=")[0]!.trim()}=; Max-Age=0; Path=/`),
    );
beforeEach(() => {
  clearCookies();
  nav.path = "/register";
  delete window.gtag;
  delete window.dataLayer;
  document.getElementById("evoly-gtag")?.remove();
  document.documentElement.removeAttribute("class");
  window.history.pushState({}, "", "/register");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});
/** Les identifiants de Google sont lus au chargement du module : configurés avant l'import. */
async function load(env: Record<string, string> = {}) {
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  vi.resetModules();
  return (await import("@/components/tracking/Tracking")).Tracking;
}
const calls = () =>
  (window.dataLayer ?? []).map((a) => Array.from(a as IArguments));
/** Le bandeau : une région de la page, jamais une fenêtre qui la bloque. */
const card = () => screen.queryByRole("region");
const button = (name: string | undefined) =>
  within(card()!).getByRole("button", { name });
const press = (name: string | undefined) => fireEvent.click(button(name));
/** Un appui de souris ou de doigt ; `fireEvent.click` seul est celui du clavier. */
const tap = (name: string | undefined) =>
  fireEvent.click(button(name), { detail: 1 });
const saved = () => parseConsent(cookie(CONSENT_COOKIE));
const switches = () => screen.getAllByRole("switch") as HTMLInputElement[];
/** Une réponse donnée dans un autre onglet, puis le retour sur celui-ci. */
const answerElsewhere = (analytics: boolean, ads: boolean, at: string) => {
  document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify({ v: CONSENT_VERSION, analytics, ads, at }))}; Path=/`;
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
};

describe("bandeau de consentement (RGPD, ePrivacy)", () => {
  it("la question : une région qui ne bloque rien et ne prend pas le focus ; refuser et accepter, en un geste, à la même taille", async () => {
    const Tracking = await load();
    render(
      <Fr>
        <Tracking />
        <input aria-label="champ de la page" autoFocus />
      </Fr>,
    );
    expect(card()!.getAttribute("aria-labelledby")).toBe("consent-title");
    expect(
      screen.getByRole("region", { name: t.question }).textContent,
    ).toContain("PostHog");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByLabelText("champ de la page"),
    );
    // les boutons du design system : même taille, « Refuser » d'abord ; la politique, à un geste de là
    expect(button(t.refuse).className).toBe(buttonClass("secondary", "lg"));
    expect(button(t.accept).className).toBe(buttonClass("primary", "lg"));
    expect(
      within(card()!)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual([t.refuse, t.accept, t.customize]);
    expect(within(card()!).getByRole("link").getAttribute("href")).toMatch(
      /\/cookies\/$/,
    );
    // Échap ne répond pas à la question : elle reste
    fireEvent.keyDown(card()!, { key: "Escape" });
    expect(card()).not.toBeNull();
    expect(saved()).toBeNull();
    // la page sait la place qu'elle prend, et la reprend avec la réponse
    const root = document.documentElement;
    expect(root.classList.contains("ck-ici")).toBe(true);
    press(t.refuse);
    expect(saved()).toMatchObject({ analytics: false, ads: false });
    expect(root.classList.contains("ck-ici")).toBe(false);
    await waitFor(() => expect(card()).toBeNull());
  });

  it("accepter : les deux finalités ; un second appui pendant qu'elle s'efface ne change rien", async () => {
    const Tracking = await load();
    render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    press(t.accept);
    expect(saved()).toMatchObject({ analytics: true, ads: true });
    press(t.refuse);
    expect(saved()).toMatchObject({ analytics: true, ads: true });
    await waitFor(() => expect(card()).toBeNull());
  });

  it("personnaliser : rien coché d'avance, seul ce qui est coché est accepté ; Échap ramène la question, sans rien garder", async () => {
    const Tracking = await load();
    render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    press(t.customize);
    expect(document.activeElement!.textContent).toBe(t.title); // lu depuis son début
    expect(switches().map((s) => s.checked)).toEqual([false, false]);
    // « Tout refuser » et « Tout accepter » restent identiques
    expect(button(t.refuseAll).className).toBe(button(t.acceptAll).className);
    fireEvent.click(screen.getByRole("switch", { name: t.ads }));
    fireEvent.keyDown(card()!, { key: "Escape" });
    expect(saved()).toBeNull();
    expect(document.activeElement).toBe(button(t.customize));
    press(t.customize);
    expect(switches().map((s) => s.checked)).toEqual([false, false]);
    fireEvent.click(screen.getByRole("switch", { name: t.analytics }));
    press(t.save);
    expect(saved()).toMatchObject({ analytics: true, ads: false });
    await waitFor(() => expect(card()).toBeNull());
  });

  it("« Gérer les cookies » : le choix gardé, une croix qui ne change rien, le focus rendu au bouton ou à son menu ; absent des pages jamais mesurées", async () => {
    const Tracking = await load();
    const page = () => (
      <Fr>
        <Tracking />
        <CookieSettingsButton />
        <button aria-expanded="true" aria-controls="menu">
          Compte
        </button>
        <div id="menu">
          <CookieSettingsButton className="du-menu" />
        </div>
      </Fr>
    );
    const r = render(page());
    // avant toute réponse : la croix ramène la question
    const [inPage, inMenu] = screen.getAllByRole("button", { name: t.manage });
    fireEvent.click(inPage!);
    press(t.close);
    expect(screen.getByRole("region", { name: t.question })).toBeTruthy();
    expect(document.activeElement).toBe(inPage);
    press(t.customize);
    fireEvent.click(screen.getByRole("switch", { name: t.analytics }));
    press(t.save);
    await waitFor(() => expect(card()).toBeNull());
    const before = cookie(CONSENT_COOKIE);
    fireEvent.click(inMenu!);
    expect(switches().map((s) => s.checked)).toEqual([true, false]);
    fireEvent.click(screen.getByRole("switch", { name: t.ads }));
    press(t.close);
    await waitFor(() => expect(card()).toBeNull());
    expect(cookie(CONSENT_COOKIE)).toBe(before);
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Compte" }),
    );
    // l'accord se retire en deux gestes
    fireEvent.click(inPage!);
    press(t.refuseAll);
    expect(saved()).toMatchObject({ analytics: false, ads: false });
    nav.path = "/admin";
    r.rerender(page());
    expect(screen.queryAllByRole("button", { name: t.manage })).toEqual([]);
  });

  it("un appui dans la demi-seconde visait la page : il ne répond pas à la question ; le clavier n'attend pas", async () => {
    const Tracking = await load();
    render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    const now = vi.spyOn(performance, "now");
    const shownAt = performance.now();
    try {
      tap(t.accept);
      expect(saved()).toBeNull();
      now.mockReturnValue(shownAt + 501);
      tap(t.customize);
      tap(t.acceptAll); // « Personnaliser » touché deux fois
      expect(saved()).toBeNull();
      now.mockReturnValue(shownAt + 1100);
      tap(t.refuseAll);
      expect(saved()).toMatchObject({ analytics: false, ads: false });
    } finally {
      now.mockRestore();
    }
  });

  it("elle monte du bord à l'arrivée ; venu d'une autre page d'Evoly, elle est déjà là", async () => {
    const Tracking = await load({ NEXT_PUBLIC_BASE_DOMAIN: "evoly.me" });
    const referrer = vi.spyOn(document, "referrer", "get");
    const arrivesInPlace = (from: string) => {
      referrer.mockReturnValue(from);
      const r = render(
        <Fr>
          <Tracking />
        </Fr>,
      );
      const inPlace = card()!.classList.contains("ck-la");
      r.unmount();
      return inPlace;
    };
    try {
      expect(
        [
          "",
          "https://www.google.com/",
          "https://pasevoly.me/",
          "https://evoly.me/",
          "https://app.evoly.me/login",
          `${location.origin}/login`,
        ].map(arrivesInPlace),
      ).toEqual([false, false, false, true, true, true]);
    } finally {
      referrer.mockRestore();
    }
  });

  it("une réponse donnée dans un autre onglet vaut ici aussi, un accord retiré compris, que le bandeau soit là ou non", async () => {
    const Tracking = await load();
    render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    const applied: { analytics: boolean; ads: boolean }[] = [];
    const listen = (e: Event) => void applied.push((e as CustomEvent).detail);
    window.addEventListener("evoly:consent", listen);
    try {
      document.dispatchEvent(new Event("visibilitychange"));
      expect(card()).not.toBeNull();
      answerElsewhere(true, false, "un");
      expect(applied).toMatchObject([{ analytics: true, ads: false }]);
      await waitFor(() => expect(card()).toBeNull());
      // plus de bandeau : le retrait vaut quand même, une seule fois
      answerElsewhere(false, false, "deux");
      act(() => void document.dispatchEvent(new Event("visibilitychange")));
      expect(applied).toMatchObject([{}, { analytics: false, ads: false }]);
      // rouvert ici pendant qu'on répond là-bas : il se ferme sur cette réponse
      act(() => openConsent(document.body));
      answerElsewhere(true, true, "trois");
      expect(applied).toHaveLength(3);
      await waitFor(() => expect(card()).toBeNull());
      // une réponse donnée ici n'est pas appliquée une deuxième fois au retour
      act(() => openConsent(document.body));
      press(t.refuseAll);
      act(() => void document.dispatchEvent(new Event("visibilitychange")));
      expect(applied).toHaveLength(4);
    } finally {
      window.removeEventListener("evoly:consent", listen);
    }
  });

  it("écran très bas : la question se pose en haut de la page ; « Gérer les cookies » l'ouvre en bas, là où on est", async () => {
    const Tracking = await load();
    const root = document.documentElement;
    root.style.fontSize = "16px";
    const screenHeight = vi
      .spyOn(Element.prototype, "clientHeight", "get")
      .mockReturnValue(375);
    const cardHeight = vi
      .spyOn(HTMLElement.prototype, "offsetHeight", "get")
      .mockReturnValue(189);
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    try {
      render(
        <Fr>
          <Tracking />
        </Fr>,
      );
      const place = () => [
        card()!.classList.contains("ck-flux"),
        root.classList.contains("ck-ici"),
      ];
      expect(place()).toEqual([true, false]);
      act(() => openConsent(document.body));
      expect(place()).toEqual([false, true]);
      expect(document.activeElement!.textContent).toBe(t.title);
      expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
      press(t.close);
      expect(place()).toEqual([true, false]);
      // un iPhone couché, plusieurs onglets ouverts dans Safari : une seule rangée, elle reste à l'écran
      screenHeight.mockReturnValue(292);
      cardHeight.mockReturnValue(87);
      act(() => void window.dispatchEvent(new Event("resize")));
      expect(place()).toEqual([false, true]);
    } finally {
      for (const spy of [screenHeight, cardHeight, focus]) spy.mockRestore();
      root.removeAttribute("style");
    }
  });

  it("en italien, une croix dès la question, qui vaut refus ; ensuite, elle ferme sans rien changer", async () => {
    const Tracking = await load();
    const i = texts(it_);
    render(
      <NextIntlClientProvider locale="it" messages={it_} timeZone="Europe/Rome">
        <Tracking />
      </NextIntlClientProvider>,
    );
    press(i.closeRefuse);
    expect(saved()).toMatchObject({ analytics: false, ads: false });
    await waitFor(() => expect(card()).toBeNull());
    act(() => openConsent(document.body));
    expect(button(i.close)).toBeTruthy();
    expect(
      within(card()!).queryByRole("button", { name: i.closeRefuse }),
    ).toBeNull();
  });

  it("mesure : chaque bouton porte le même nom que sur evoly.me, dans toutes les langues", async () => {
    const Tracking = await load();
    render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    const names = () =>
      [...card()!.querySelectorAll("button")].map((b) =>
        b.getAttribute("data-ph-capture-attribute-consent_choice"),
      );
    expect(names()).toEqual(["refuse", "accept", "customize"]);
    act(() => openConsent(document.body));
    expect(names()).toEqual(["close", "refuse_all", "accept_all", "save"]);
    expect(
      card()!.getAttribute("data-ph-capture-attribute-consent_screen"),
    ).toBe("detail");
    const site = readFileSync(
      resolve(__dirname, "../../../../apps/web/tracking.js"),
      "utf8",
    );
    for (const name of [...names(), "refuse", "accept", "customize"])
      expect(site).toContain(`"${name}"`);
    expect(site).toContain("data-ph-capture-attribute-consent_choice");
    expect(site).toContain("data-ph-capture-attribute-consent_screen");
  });

  it("une seule version du choix : l'app, le site vitrine et les parcours complets (RG-RGPD-04)", () => {
    // une version en retard ferait revenir le bandeau à chaque page du site, ou sur les boutons des parcours complets
    const root = resolve(__dirname, "../../../..");
    const site = readFileSync(resolve(root, "apps/web/tracking.js"), "utf8");
    const e2e = readFileSync(resolve(root, "apps/app/e2e/fixtures.ts"), "utf8");
    expect(site).toContain(`const VERSION = ${CONSENT_VERSION};`);
    expect(site).toContain("c.v === VERSION");
    expect(site).toContain("v: VERSION,");
    expect(e2e).toContain(`v: ${CONSENT_VERSION},`);
  });

  it("choix déjà fait : pas de bandeau ; billetterie intégrée et scanner : rien du tout", async () => {
    const Tracking = await load();
    const a = render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    press(t.accept);
    a.unmount();
    render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    expect(card()).toBeNull();
    clearCookies();
    // RG-RGPD-04 : ni bandeau ni mesure sur les pages des acheteurs, le back-office et les liens à jeton
    for (const path of [
      "/integre/club/gala",
      "/scanner",
      "/acces-scanner/x",
      "/mon-espace",
      "/attente/jeton",
      "/admin",
      "/invitations/jeton",
    ]) {
      nav.path = path;
      const r = render(
        <Fr>
          <Tracking />
        </Fr>,
      );
      expect(r.container.innerHTML).toBe("");
      r.unmount();
    }
  });
});

describe("Google en mode Consentement v2, source des visites, événements confirmés", () => {
  it("sans choix : tout refusé par défaut, Google chargé seulement si configuré", async () => {
    const Off = await load();
    const a = render(
      <Fr>
        <Off />
      </Fr>,
    );
    expect(document.getElementById("evoly-gtag")).toBeNull();
    a.unmount();
    const On = await load({ NEXT_PUBLIC_GA_ID: "G-TEST123" });
    render(
      <Fr>
        <On />
      </Fr>,
    );
    expect(calls()[0]).toEqual([
      "consent",
      "default",
      {
        analytics_storage: "denied",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
        wait_for_update: 500,
      },
    ]);
    expect(
      document.getElementById("evoly-gtag")!.getAttribute("src"),
    ).toContain("id=G-TEST123");
    fireEvent.click(screen.getByRole("button", { name: t.accept }));
    expect(calls().at(-1)).toEqual([
      "consent",
      "update",
      {
        analytics_storage: "granted",
        ad_storage: "granted",
        ad_user_data: "granted",
        ad_personalization: "granted",
      },
    ]);
  });

  it("appareil d'Evoly : Google n'y est jamais chargé, même après un accord ; la question s'y pose comme ailleurs (RG-RGPD-07)", async () => {
    document.cookie = `${INTERNAL_COOKIE}=1; Path=/`;
    document.cookie = `${EVENT_COOKIE}=sign_up; Path=/`;
    const Tracking = await load({
      NEXT_PUBLIC_GA_ID: "G-TEST123",
      NEXT_PUBLIC_GOOGLE_ADS_ID: "AW-TEST",
    });
    render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    press(t.accept);
    expect(saved()).toMatchObject({ analytics: true, ads: true });
    expect(document.getElementById("evoly-gtag")).toBeNull();
    expect([window.gtag, window.dataLayer]).toEqual([undefined, undefined]);
    // l'étape confirmée par le serveur ne part pas non plus, et n'attend pas une prochaine visite
    expect(cookie(EVENT_COOKIE)).toBeNull();
  });

  it("Google reçoit l'adresse des pages sans ce qui y est saisi, à l'arrivée puis à chaque page ouverte", async () => {
    window.history.pushState(
      {},
      "",
      "/register?email=a%40b.be&utm_source=google&gclid=Cj0abc",
    );
    const Tracking = await load({ NEXT_PUBLIC_GA_ID: "G-TEST123" });
    const { rerender } = render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    const given = () =>
      calls().filter(([, v]) =>
        (v as object | null)?.hasOwnProperty("page_location"),
      );
    const order = calls().map(([k, v]) =>
      k === "set" && typeof v === "object" ? "adresse" : k,
    );
    expect(order.indexOf("adresse")).toBeLessThan(order.indexOf("js"));
    expect(given().length).toBeGreaterThan(0);
    for (const g of given())
      expect(g).toEqual([
        "set",
        {
          page_location: `${location.origin}/register?utm_source=google&gclid=Cj0abc`,
        },
      ]);
    // la page suivante, ouverte sans recharger
    window.history.pushState({}, "", "/verify-email?email=a%40b.be");
    nav.path = "/verify-email";
    rerender(
      <Fr>
        <Tracking />
      </Fr>,
    );
    expect(given().at(-1)).toEqual([
      "set",
      { page_location: `${location.origin}/verify-email` },
    ]);
    // l'accord donné ici garde l'arrivée, une page plus tôt
    press(t.accept);
    expect(parseAcquisition(cookie(SOURCE_COOKIE))).toMatchObject({
      source: "google",
      medium: "cpc",
      gclid: "Cj0abc",
      landing: "/register",
    });
  });

  it("une recherche de l'espace organisateur, souvent le nom d'un acheteur, ou la connexion qui y mène : Google ne s'y charge pas", async () => {
    const Tracking = await load({ NEXT_PUBLIC_GA_ID: "G-TEST123" });
    for (const adresse of [
      "/o/asso/orders?q=Jeanne+Exemple",
      "/login?next=%2Fo%2Fasso%2Forders%3Fq%3DJeanne",
      "/register?next=%2Finvitations%2Fjeton",
    ]) {
      window.history.pushState({}, "", adresse);
      nav.path = location.pathname;
      const { unmount } = render(
        <Fr>
          <Tracking />
        </Fr>,
      );
      expect(document.getElementById("evoly-gtag"), adresse).toBeNull();
      expect([window.gtag, window.dataLayer]).toEqual([undefined, undefined]);
      unmount();
    }
  });

  it("source de la première visite : seulement avec consentement ; identifiant de clic seulement avec la publicité", async () => {
    window.history.pushState(
      {},
      "",
      "/register?utm_source=google&utm_medium=cpc&gclid=Cj0abc",
    );
    const Tracking = await load();
    const consent = (analytics: boolean, ads: boolean) =>
      (document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify({ v: CONSENT_VERSION, analytics, ads, at: "x" }))}; Path=/`);
    const a = render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    expect(cookie(SOURCE_COOKIE)).toBeNull(); // aucun choix : aucun cookie de mesure
    a.unmount();
    consent(true, false);
    const b = render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    expect(parseAcquisition(cookie(SOURCE_COOKIE))).toMatchObject({
      source: "google",
      medium: "cpc",
    });
    expect(parseAcquisition(cookie(SOURCE_COOKIE))!.gclid).toBeUndefined();
    b.unmount();
    document.cookie = `${SOURCE_COOKIE}=; Max-Age=0; Path=/`;
    consent(true, true);
    const c = render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    expect(parseAcquisition(cookie(SOURCE_COOKIE))!.gclid).toBe("Cj0abc");
    c.unmount();
    consent(true, false); // publicité retirée : identifiant effacé
    const d = render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    expect(parseAcquisition(cookie(SOURCE_COOKIE))!.gclid).toBeUndefined();
    d.unmount();
    consent(false, false); // tout refusé : source effacée
    render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    expect(cookie(SOURCE_COOKIE)).toBeNull();
  });

  it("événements confirmés par le serveur : envoyés une fois avec leur conversion Google Ads, puis effacés", async () => {
    document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify({ v: CONSENT_VERSION, analytics: true, ads: true, at: "x" }))}; Path=/`;
    document.cookie = `${EVENT_COOKIE}=sign_up; Path=/`;
    const Tracking = await load({
      NEXT_PUBLIC_GOOGLE_ADS_ID: "AW-123",
      NEXT_PUBLIC_GOOGLE_ADS_SIGNUP_LABEL: "abcLabel",
    });
    render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    const sent = calls().filter((c) => c[0] === "event");
    expect(sent).toEqual([
      ["event", "sign_up"],
      ["event", "conversion", { send_to: "AW-123/abcLabel" }],
    ]);
    expect(cookie(EVENT_COOKIE)).toBeNull();
  });
});
