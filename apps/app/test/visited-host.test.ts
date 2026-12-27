import { describe, expect, it, vi } from "vitest";

const demande = vi.hoisted(() => ({ entetes: {} as Record<string, string> }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(demande.entetes),
}));

const { env } = await import("@/lib/env");
const { isAppHost } = await import("@/lib/pwa");
const { siteOrigin } = await import("@/server/requestInfo");
const APP = new URL(env().NEXT_PUBLIC_APP_URL).host;

describe("hôte demandé par le visiteur", () => {
  const surApp = (entetes: Record<string, string>) => {
    demande.entetes = entetes;
    return isAppHost();
  };

  it("après une connexion, Next demande lui-même la page suivante à localhost : elle reste celle de l'application, avec sa mesure et ses arrêts (RG-RGPD-04)", async () => {
    expect(
      await surApp({ host: "localhost:3000", "x-forwarded-host": APP }),
    ).toBe(true);
    expect(await surApp({ host: APP })).toBe(true); // sans proxy : en développement
    for (const billetterie of ["bal.evoly.me", "billets.cercle.be"]) {
      const entetes = { host: APP, "x-forwarded-host": billetterie };
      expect(await surApp(entetes), billetterie).toBe(false);
    }
    expect(await surApp({})).toBe(false);
  });

  it("le site visité se lit de la même façon ; un hôte illisible n'en donne aucun", async () => {
    demande.entetes = {
      host: "localhost:3000",
      "x-forwarded-host": "bal.evoly.me, 10.0.0.2",
      "x-forwarded-proto": "https",
    };
    expect(await siteOrigin()).toBe("https://bal.evoly.me");
    demande.entetes = { "x-forwarded-host": "bal evoly/me" };
    expect(await siteOrigin()).toBeNull();
  });
});
