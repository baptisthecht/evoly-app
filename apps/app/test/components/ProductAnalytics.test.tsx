import { CONSENT_COOKIE, CONSENT_VERSION, INTERNAL_COOKIE } from "@evoly/core";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import { Fr } from "./intl";

const nav = vi.hoisted(() => ({ path: "/start" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path }));
const t = (fr as unknown as Record<string, Record<string, string>>).consent!;
const KEY = "phc_essai";

const clearCookies = () =>
  document.cookie
    .split(";")
    .forEach(
      (c) =>
        (document.cookie = `${c.split("=")[0]!.trim()}=; Max-Age=0; Path=/`),
    );
const go = (path: string) => {
  nav.path = path;
  window.history.pushState({}, "", path);
};
const consent = (analytics: boolean, at = "x") =>
  (document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify({ v: CONSENT_VERSION, analytics, ads: false, at }))}; Path=/`);

/** PostHog tel que son script le laisse dans la page : seules les fonctions utilisées par Evoly. */
function fakePostHog(optedIn = false) {
  let id = "anonyme";
  return {
    init: vi.fn(),
    opt_in_capturing: vi.fn(() => void (optedIn = true)),
    opt_out_capturing: vi.fn(() => void (optedIn = false)),
    has_opted_in_capturing: () => optedIn,
    startSessionRecording: vi.fn(),
    stopSessionRecording: vi.fn(),
    identify: vi.fn((u: string) => void (id = u)),
    register: vi.fn(),
    get_distinct_id: () => id,
    capture: vi.fn(),
  };
}
type Fake = ReturnType<typeof fakePostHog>;
type Config = {
  loaded: (p: Fake) => void;
  before_send: (e: unknown) => unknown;
  session_recording: {
    maskTextFn: (s: string) => string;
    maskAttributeFn: (name: string, value: string, el?: Element) => string;
    maskCapturedNetworkRequestFn: (r: { name: string }) => { name: string };
  };
} & Record<string, unknown>;

beforeEach(() => {
  clearCookies();
  localStorage.clear();
  sessionStorage.clear();
  document.getElementById("evoly-posthog")?.remove();
  delete window.posthog;
  go("/start");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function load(
  env: Record<string, string> = { NEXT_PUBLIC_POSTHOG_KEY: KEY },
) {
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  vi.resetModules();
  const { Tracking } = await import("@/components/tracking/Tracking");
  const { IdentifyVisitor } =
    await import("@/components/tracking/IdentifyVisitor");
  return { Tracking, IdentifyVisitor };
}
/** Le script de PostHog arrive : il initialise PostHog, qui rappelle Evoly une fois prêt. */
function scriptLoaded(ph: Fake): Config {
  const s = document.getElementById("evoly-posthog") as HTMLScriptElement;
  window.posthog = ph as unknown as typeof window.posthog;
  act(() => void s.onload!(new Event("load")));
  const [key, config] = ph.init.mock.calls[0] as [string, Config];
  expect(key).toBe(KEY);
  act(() => config.loaded(ph));
  return config;
}

describe("PostHog : mesure sans cookie, puis complète après accord (RG-RGPD-04)", () => {
  it("sans clé : rien n'est chargé ; avec clé : par le relais de l'app, en mode sans cookie tant que rien n'est accepté", async () => {
    const off = await load({});
    const a = render(
      <Fr>
        <off.Tracking />
      </Fr>,
    );
    expect(document.getElementById("evoly-posthog")).toBeNull();
    a.unmount();

    const { Tracking } = await load();
    render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    const s = document.getElementById("evoly-posthog") as HTMLScriptElement;
    expect(s.getAttribute("src")).toBe("/relais/static/array.js");
    const ph = fakePostHog();
    const config = scriptLoaded(ph);
    expect(config).toMatchObject({
      api_host: "/relais",
      ui_host: "https://eu.posthog.com",
      cookieless_mode: "on_reject",
      opt_out_capturing_by_default: true,
      person_profiles: "identified_only",
      disable_session_recording: true,
      enable_recording_console_log: false,
      advanced_disable_feature_flags: true, // cette demande portait l'adresse entière de la première page
      session_recording: { maskAllInputs: true, maskTextSelector: "*" },
    });
    // aucun choix : ni accord, ni compte reconnu, ni session enregistrée, rien de gardé sur l'appareil
    expect(ph.opt_in_capturing).not.toHaveBeenCalled();
    expect(ph.startSessionRecording).not.toHaveBeenCalled();
    expect(ph.stopSessionRecording).toHaveBeenCalled();
    expect(localStorage.length + sessionStorage.length).toBe(0);
    // dernier contrôle de chaque événement : adresses nettoyées ; rien depuis une page d'acheteur
    expect(
      config.before_send({
        event: "$pageview",
        properties: { $current_url: "http://localhost/start?email=a%40b.be" },
      }),
    ).toEqual({
      event: "$pageview",
      properties: { $current_url: "http://localhost/start" },
    });
    const { maskTextFn, maskAttributeFn } = config.session_recording;
    expect(maskTextFn("Code envoyé à jeanne@exemple.be")).toBe(
      "Code envoyé à *****************",
    );
    const lien = document.createElement("a");
    expect(maskAttributeFn("href", "/verify-email?email=a%40b.be", lien)).toBe(
      "/verify-email",
    );
    expect(maskAttributeFn("href", "#i-check")).toBe("#i-check"); // une icône : sans élément connu, rien ne change
    expect(
      config.session_recording.maskCapturedNetworkRequestFn({
        name: "http://localhost/api/x?q=jeanne",
      }),
    ).toEqual({ name: "http://localhost/api/x" });
    go("/o/asso/orders");
    expect(maskTextFn("Jeanne D.")).toBe("****** **");
    expect(maskAttributeFn("href", "mailto:jeanne@exemple.be", lien)).toBe(
      "mailto:",
    );
    expect(maskAttributeFn("aria-label", "Jeanne D.", lien)).toBe("****** **");
    go("/compte/securite");
    expect(maskTextFn("JBSW Y3DP")).toBe("**** ****");
    go("/mon-espace");
    expect(config.before_send({ event: "$pageview" })).toBeNull();
  });

  it("accord dans le bandeau : mesure complète, compte et organisation reconnus, sessions enregistrées sauf réglages du compte", async () => {
    go("/o/asso");
    const { Tracking, IdentifyVisitor } = await load();
    const r = render(
      <Fr>
        <Tracking />
        <IdentifyVisitor id="u1" organizationId="o1" organizationSlug="asso" />
      </Fr>,
    );
    const ph = fakePostHog();
    scriptLoaded(ph);
    expect(ph.identify).not.toHaveBeenCalled(); // sans accord : jamais reconnu
    fireEvent.click(screen.getByRole("button", { name: t.accept }));
    expect(ph.opt_in_capturing).toHaveBeenCalledTimes(1);
    expect(ph.identify).toHaveBeenCalledWith("u1");
    expect(ph.register).toHaveBeenCalledWith({
      organization_id: "o1",
      organization_slug: "asso",
    });
    expect(ph.startSessionRecording).toHaveBeenCalled();
    // page suivante : déjà reconnu, pas de nouvel accord ; réglages du compte : enregistrement arrêté
    ph.stopSessionRecording.mockClear();
    go("/compte/securite");
    r.rerender(
      <Fr>
        <Tracking />
        <IdentifyVisitor id="u1" organizationId="o1" organizationSlug="asso" />
      </Fr>,
    );
    expect(ph.opt_in_capturing).toHaveBeenCalledTimes(1);
    expect(ph.identify).toHaveBeenCalledTimes(1);
    expect(ph.stopSessionRecording).toHaveBeenCalled();
  });

  it("accord retiré (ou donné puis refusé ailleurs) : retour au mode sans cookie, tout ce que PostHog gardait est effacé", async () => {
    consent(false);
    localStorage.setItem(`ph_${KEY}_posthog`, "{}");
    sessionStorage.setItem(`ph_${KEY}_window_id`, "w");
    localStorage.setItem("evoly_autre", "gardé");
    document.cookie = `ph_${KEY}_posthog=x; Path=/`;
    const { Tracking } = await load();
    render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    const ph = fakePostHog(true);
    scriptLoaded(ph);
    expect(ph.opt_out_capturing).toHaveBeenCalled();
    expect(localStorage.getItem(`ph_${KEY}_posthog`)).toBeNull();
    expect(sessionStorage.length).toBe(0);
    expect(localStorage.getItem("evoly_autre")).toBe("gardé");
    expect(document.cookie).not.toContain("ph_");
  });

  it("accord retiré dans un autre onglet : au retour sur celui-ci, la mesure s'arrête et rien ne reste sur l'appareil", async () => {
    consent(true);
    const { Tracking } = await load();
    render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    const ph = fakePostHog();
    scriptLoaded(ph);
    expect(ph.opt_in_capturing).toHaveBeenCalledTimes(1);
    localStorage.setItem(`ph_${KEY}_posthog`, "{}");
    consent(false, "plus tard");
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(ph.opt_out_capturing).toHaveBeenCalledTimes(1);
    expect(localStorage.length).toBe(0);
    // la page suivante ne la relance pas
    const { productAnalyticsPage } =
      await import("@/components/tracking/posthogClient");
    productAnalyticsPage();
    expect(ph.opt_in_capturing).toHaveBeenCalledTimes(1);
  });

  it("chaque réponse au bandeau est comptée une fois, même donnée avant que PostHog soit prêt", async () => {
    const { Tracking } = await load();
    const { openConsent } = await import("@/components/tracking/cookies");
    render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    fireEvent.click(screen.getByRole("button", { name: t.accept }));
    const ph = fakePostHog();
    scriptLoaded(ph);
    expect(ph.capture.mock.calls).toEqual([
      [
        "consent_choice",
        {
          consent_choice: "accept",
          consent_screen: "question",
          analytics: true,
          ads: true,
        },
      ],
    ]);
    ph.capture.mockClear();
    act(() => openConsent(document.body));
    fireEvent.click(screen.getByRole("switch", { name: t.ads }));
    fireEvent.click(screen.getByRole("button", { name: t.save }));
    expect(ph.capture.mock.calls).toEqual([
      [
        "consent_choice",
        {
          consent_choice: "save",
          consent_screen: "detail",
          analytics: true,
          ads: false,
        },
      ],
    ]);
  });

  it("déjà accepté à une visite précédente : mode complet dès l'arrivée, sans redemander", async () => {
    consent(true);
    const { Tracking } = await load();
    const a = render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    expect(screen.queryByRole("region")).toBeNull();
    const ph = fakePostHog();
    scriptLoaded(ph);
    expect(ph.opt_in_capturing).toHaveBeenCalledTimes(1);
    expect(ph.startSessionRecording).toHaveBeenCalled();
    // la mesure quitte la page : l'enregistrement s'arrête avec elle, plutôt que de suivre les pages d'après
    expect(ph.stopSessionRecording).not.toHaveBeenCalled();
    a.unmount();
    expect(ph.stopSessionRecording).toHaveBeenCalled();
    // retour sur une page mesurée après une page d'acheteur : le script n'est pas rechargé
    render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    expect(document.querySelectorAll("#evoly-posthog")).toHaveLength(1);
  });
});

describe("appareil d'Evoly : jamais mesuré (RG-RGPD-07)", () => {
  const internal = () => (document.cookie = `${INTERNAL_COOKIE}=1; Path=/`);

  it("PostHog n'y est pas chargé, même après un accord ; la question s'y pose comme ailleurs", async () => {
    internal();
    const { Tracking } = await load();
    render(
      <Fr>
        <Tracking />
      </Fr>,
    );
    fireEvent.click(screen.getByRole("button", { name: t.accept }));
    expect(document.getElementById("evoly-posthog")).toBeNull();
    expect(window.posthog).toBeUndefined();
  });

  it("un compte de l'équipe s'y connecte pour la première fois : plus rien ne part, et la page suivante repart sans les outils, une seule fois", async () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    const { Tracking } = await load();
    const page = () => (
      <Fr>
        <Tracking />
      </Fr>
    );
    const r = render(page());
    const config = scriptLoaded(fakePostHog());
    const event = { event: "$pageview", properties: {} };
    expect(config.before_send(event)).toEqual(event);
    // une page de plus, appareil encore inconnu : rien à refaire
    go("/register");
    r.rerender(page());
    internal();
    expect(config.before_send(event)).toBeNull();
    expect(reload).not.toHaveBeenCalled();
    go("/admin");
    r.rerender(page());
    expect(reload).toHaveBeenCalledTimes(1);
    // rechargée, la page n'a plus les outils : elle ne se recharge plus
    r.unmount();
    document.getElementById("evoly-posthog")!.remove();
    render(page());
    expect(document.getElementById("evoly-posthog")).toBeNull();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
