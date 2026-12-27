/**
 * @vitest-environment jsdom
 * @vitest-environment-options { "url": "https://app.evoly.me/onboarding" }
 */
import { EVENT_COOKIE, SOURCE_COOKIE } from "@evoly/core";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Fr } from "./intl";

const nav = vi.hoisted(() => ({ path: "/onboarding" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path }));
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_BASE_DOMAIN", "evoly.me");
  nav.path = "/onboarding";
  for (const c of document.cookie.split("; "))
    for (const domaine of ["", "; Domain=.evoly.me"])
      document.cookie = `${c.split("=")[0]}=; Max-Age=0; Path=/${domaine}`;
});

afterEach(() => void vi.unstubAllGlobals());

const accord = (ads: boolean) => {
  const choix = JSON.stringify({ v: 2, analytics: true, ads, at: "x" });
  document.cookie = `evoly_consent=${encodeURIComponent(choix)}; Path=/; Domain=.evoly.me; Secure`;
};
/** Comme le serveur le pose : pour app.evoly.me seul (queueTrackedEvent). */
const confirmer = (evenement: string) =>
  (document.cookie = `${EVENT_COOKIE}=${evenement}; Max-Age=600; Path=/; SameSite=Lax; Secure`);
const conversion = (etiquette: string) => [
  "event",
  "conversion",
  { send_to: `AW-18525196474/${etiquette}` },
];
/** Ce que Google a reçu depuis le chargement de la page. */
const envois = () =>
  (window.dataLayer ?? [])
    .map((a) => Array.from(a as IArguments))
    .filter((c) => c[0] === "event");

/** Une page de l'application chargée en entier : ses modules et ce que Google y a reçu repartent de zéro. */
async function charger(adresse = "/onboarding") {
  cleanup();
  vi.resetModules();
  document.getElementById("evoly-gtag")?.remove();
  delete window.gtag;
  delete window.dataLayer;
  window.history.pushState({}, "", adresse);
  nav.path = window.location.pathname;
  const { Tracking } = await import("@/components/tracking/Tracking");
  const page = () => (
    <Fr>
      <Tracking />
    </Fr>
  );
  const { rerender } = render(page());
  /** Une page ouverte sans recharger, comme un lien de l'application. */
  return (adresse: string) => {
    window.history.pushState({}, "", adresse);
    nav.path = window.location.pathname;
    rerender(page());
  };
}

it("sur app.evoly.me, une inscription confirmée se transmet à Google une fois, pas à chaque page des dix minutes suivantes (RG-RGPD-08)", async () => {
  accord(true);
  confirmer("sign_up");
  await charger();
  expect(envois()).toEqual([
    ["event", "sign_up"],
    conversion("G9UICOXg0KQdELqhwIFF"),
  ]);
  expect(document.cookie).not.toContain(EVENT_COOKIE);
  await charger();
  expect(envois()).toEqual([]);
  // avec la mesure d'audience seule : jamais la conversion publicitaire
  accord(false);
  confirmer("sign_up");
  await charger();
  expect(envois()).toEqual([["event", "sign_up"]]);
});

it("une organisation créée ouvre sa page sans recharger : Google l'apprend à cette page, pas à la prochaine visite (RG-RGPD-08)", async () => {
  accord(true);
  const ouvrir = await charger();
  expect(envois()).toEqual([]);
  confirmer("organization_created");
  ouvrir("/o/asso/events/new");
  const creation = [
    ["event", "organization_created"],
    conversion("xRrGCOLg0KQdELqhwIFF"),
  ];
  expect(envois()).toEqual(creation);
  expect(document.cookie).not.toContain(EVENT_COOKIE);
  ouvrir("/o/asso");
  expect(envois()).toEqual(creation);
});

it("une inscription confirmée là où Google n'est pas chargé n'est pas perdue : elle attend la prochaine page chargée (RG-RGPD-08)", async () => {
  accord(true);
  // la connexion qui mène à une invitation : Google n'y lit pas le jeton, donc n'est pas là
  const ouvrir = await charger("/login?next=%2Finvitations%2Fjeton");
  expect(window.gtag).toBeUndefined();
  ouvrir("/register");
  confirmer("sign_up");
  ouvrir("/verify-email");
  expect(document.cookie).toContain(`${EVENT_COOKIE}=sign_up`);
  await charger();
  expect(envois()).toEqual([
    ["event", "sign_up"],
    conversion("G9UICOXg0KQdELqhwIFF"),
  ]);
  expect(document.cookie).not.toContain(EVENT_COOKIE);
});

it("un retour arrière vers une recherche ou un lien à jeton recharge la page sans Google, qui n'en voit pas l'adresse (RG-RGPD-04)", async () => {
  /** Le bouton « Retour » du navigateur : l'adresse a déjà changé, puis chacun l'apprend. Google écoute après nous. */
  const retour = async (depuis: string, vers: string) => {
    await charger(depuis);
    const google = vi.fn();
    const reload = vi.fn();
    const { pathname, search } = new URL(vers, window.location.origin);
    window.addEventListener("popstate", google);
    vi.stubGlobal("location", { ...window.location, pathname, search, reload });
    window.dispatchEvent(new PopStateEvent("popstate"));
    window.removeEventListener("popstate", google);
    vi.unstubAllGlobals();
    return {
      google: google.mock.calls.length,
      reload: reload.mock.calls.length,
    };
  };
  const sansLui = { google: 0, reload: 1 };
  expect(await retour("/o/asso/orders/1", "/o/asso/orders?q=Jeanne")).toEqual(
    sansLui,
  );
  expect(await retour("/register", "/invitations/jeton")).toEqual(sansLui);
  // une page permise, ou un document où Google n'est pas : le retour habituel
  const habituel = { google: 1, reload: 0 };
  expect(await retour("/o/asso/orders/1", "/o/asso/orders")).toEqual(habituel);
  expect(
    await retour("/o/asso/orders?q=Jeanne", "/o/asso/orders?q=Paul"),
  ).toEqual(habituel);
});

it("au retour d'une connexion chez Google, aucune origine n'est inventée (RG-RGPD-08)", async () => {
  accord(true);
  const depuis = vi.spyOn(document, "referrer", "get");
  depuis.mockReturnValue("https://accounts.google.com/");
  await charger();
  expect(document.cookie).not.toContain(SOURCE_COOKIE);
  depuis.mockReturnValue("https://www.google.be/");
  await charger();
  expect(document.cookie).toContain(`${SOURCE_COOKIE}=`);
});
