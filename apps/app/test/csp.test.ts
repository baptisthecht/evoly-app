import { afterEach, describe, expect, it, vi } from "vitest";
import { buildCsp } from "@/lib/csp";

/** Sources d'une directive de la CSP (« form-action 'self' https://… » → ["'self'", "https://…"]). */
const sources = (csp: string, directive: string) =>
  csp
    .split("; ")
    .find((d) => d.startsWith(`${directive} `))!
    .split(" ")
    .slice(1);

const REDIRECTS = [
  "https://my.mollie.com", // autorisation Mollie Connect (docs/MOLLIE.md)
  "https://www.mollie.com", // page de paiement de Mollie
  "https://accounts.google.com",
  "https://appleid.apple.com",
];

describe("politique de sécurité du contenu, destinations des formulaires (CDC section 13)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("l'app, le scanner et les sites où une action serveur redirige : un formulaire envoyé avant le chargement du JavaScript n'y est pas bloqué (US-SCN-06)", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.evoly.me");
    vi.stubEnv("NEXT_PUBLIC_BASE_DOMAIN", "evoly.me");
    expect(sources(buildCsp(), "form-action")).toEqual([
      "'self'",
      "https://scanner.evoly.me",
      ...REDIRECTS,
    ]);
  });

  it("le scanner garde le protocole et le port de l'app (développement, CI)", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3001");
    vi.stubEnv("NEXT_PUBLIC_BASE_DOMAIN", "localhost:3001");
    expect(sources(buildCsp(), "form-action")).toContain(
      "http://scanner.localhost:3001",
    );
  });

  it("sans adresse de l'app valide, aucune origine de scanner inventée", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_DOMAIN", "evoly.me");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    expect(sources(buildCsp(), "form-action")).toEqual([
      "'self'",
      ...REDIRECTS,
    ]);
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "pas une adresse");
    expect(sources(buildCsp(), "form-action")).toEqual([
      "'self'",
      ...REDIRECTS,
    ]);
  });
});

describe("politique de sécurité du contenu, images (CDC section 13)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("en production, les images en https seulement : l'adresse de l'app y est déjà", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.evoly.me");
    expect(sources(buildCsp(), "img-src")).toEqual([
      "'self'",
      "data:",
      "blob:",
      "https:",
    ]);
  });

  it("l'app en http (développement, CI) : ses fichiers importés s'affichent aussi sur les pages d'une organisation, à une autre adresse (le logo de la marque, US-BRD-01)", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3001");
    expect(sources(buildCsp(), "img-src")).toEqual([
      "'self'",
      "data:",
      "blob:",
      "https:",
      "http://localhost:3001",
    ]);
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "pas une adresse");
    expect(sources(buildCsp(), "img-src")).toHaveLength(4);
  });
});

describe("politique de sécurité du contenu, Google Analytics et Google Ads (CDC section 13)", () => {
  it("les mesures de Google ne sont pas bloquées, dont pagead2.googlesyndication.com et le domaine de Google de chacun des 13 pays d'Evoly (guide de Google sur la CSP du Google tag)", () => {
    expect(sources(buildCsp(), "connect-src")).toEqual(
      expect.arrayContaining([
        "https://www.googletagmanager.com",
        "https://*.google-analytics.com",
        "https://*.google.com",
        "https://*.doubleclick.net",
        "https://www.googleadservices.com",
        "https://pagead2.googlesyndication.com",
        ...[
          "be",
          "fr",
          "lu",
          "nl",
          "ie",
          "de",
          "at",
          "es",
          "it",
          "pt",
          "fi",
          "co.uk",
          "ch",
        ].map((domain) => `https://*.google.${domain}`),
      ]),
    );
    expect(sources(buildCsp(), "script-src")).toEqual(
      expect.arrayContaining([
        "https://www.googletagmanager.com",
        "https://www.googleadservices.com",
        "https://www.google.com",
      ]),
    );
  });
});
