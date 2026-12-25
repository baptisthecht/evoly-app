import { INTERNAL_COOKIE, INTERNAL_MAX_AGE } from "@evoly/core";
import { afterEach, describe, expect, it, vi } from "vitest";

// RG-RGPD-07 : les appareils et les comptes de l'équipe Evoly ne sont pas comptés. Les appels d'evoly.me et du
// back-office, rejoués avec les cookies d'un appareil, sans navigateur
const state = vi.hoisted(() => ({
  session: null as unknown,
  jar: new Map<string, { value: string; options: unknown }>(),
}));
vi.mock("@/server/session", () => ({ getSession: async () => state.session }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
    set: (name: string, value: string, options: unknown) =>
      void state.jar.set(name, { value, options }),
    delete: () => undefined,
  }),
  headers: async () => new Headers(),
}));

const { db } = await import("@/lib/db");
const { auth } = await import("@/lib/auth");
const { POST } = await import("@/app/api/admin/appareil/route");
const { call, lastCode, rid, SITE } = await import("./start-session");

const APPAREIL = `evoly_consent=x; ${INTERNAL_COOKIE}=1`;
const user = (platformRole: "NONE" | "SUPPORT" | "ADMIN" = "NONE") =>
  db.user.create({
    data: {
      name: "Camille",
      email: `appareil.${rid()}@exemple.be`,
      emailVerified: true,
      platformRole,
    },
  });
/** Connexion par code depuis evoly.me ; le compte naît s'il n'existe pas. */
async function signIn(email: string, cookie?: string) {
  await call("/email-otp/send-verification-otp", { email, type: "sign-in" });
  const res = await call(
    "/sign-in/email-otp",
    { email, otp: await lastCode(email) },
    SITE,
    cookie,
  );
  expect(res.status).toBe(200);
  const { user } = (await res.json()) as { user: Record<string, unknown> };
  return { cookies: res.headers.getSetCookie(), user };
}
const isTest = async (email: string) =>
  (await db.user.findUniqueOrThrow({ where: { email } })).isTest;

afterEach(() => {
  state.session = null;
  state.jar.clear();
  vi.unstubAllEnvs();
});

describe("appareil d'Evoly (RG-RGPD-07)", () => {
  it("se reconnaît un an, sur evoly.me comme dans l'app ; en local, sans domaine ni https", async () => {
    const { internalCookie } = await import("@/lib/internalDevice");
    expect(internalCookie()[2]).toMatchObject({
      domain: undefined,
      secure: false,
    });
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.evoly.me");
    vi.stubEnv("NEXT_PUBLIC_BASE_DOMAIN", "evoly.me");
    vi.resetModules();
    const enLigne = await import("@/lib/internalDevice");
    expect(enLigne.internalCookie()).toEqual([
      INTERNAL_COOKIE,
      "1",
      {
        domain: ".evoly.me",
        maxAge: INTERNAL_MAX_AGE,
        path: "/",
        sameSite: "lax",
        secure: true,
      },
    ]);
  });

  it("l'appareil où l'équipe se connecte l'est aussitôt, en plus de sa session ; celui d'un organisateur, jamais", async () => {
    for (const role of ["ADMIN", "SUPPORT"] as const) {
      const { cookies } = await signIn((await user(role)).email);
      expect(cookies.some((c) => /session_token=/.test(c))).toBe(true);
      const pose = cookies.filter((c) => c.startsWith(`${INTERNAL_COOKIE}=`));
      expect(pose).toHaveLength(1);
      expect(pose[0]).toContain(`${INTERNAL_COOKIE}=1;`);
      expect(pose[0]).toContain(`Max-Age=${INTERNAL_MAX_AGE}`);
      expect(pose[0]).not.toMatch(/HttpOnly/i); // lu par les pages
    }
    const { cookies } = await signIn((await user()).email);
    expect(cookies.some((c) => /session_token=/.test(c))).toBe(true);
    expect(cookies.join()).not.toContain(INTERNAL_COOKIE);
  });

  it("chaque visite du back-office le renouvelle ; hors de l'équipe, la route n'existe pas", async () => {
    expect((await POST()).status).toBe(404);
    state.session = { user: await user(), session: { id: rid() } };
    expect((await POST()).status).toBe(404);
    expect(state.jar.size).toBe(0);
    // avant même la double authentification
    state.session = { user: await user("SUPPORT"), session: { id: rid() } };
    expect((await POST()).status).toBe(204);
    expect(state.jar.get(INTERNAL_COOKIE)).toMatchObject({
      value: "1",
      options: { maxAge: INTERNAL_MAX_AGE, path: "/" },
    });
  });
});

describe("compte de test (RG-RGPD-07)", () => {
  it("créé sur un appareil d'Evoly, il l'est ; ailleurs, non ; s'y connecter n'y change rien", async () => {
    const la = `essai.${rid()}@exemple.be`;
    const ailleurs = `reel.${rid()}@exemple.be`;
    await signIn(la, APPAREIL);
    await signIn(ailleurs, `evoly_consent=x; ${INTERNAL_COOKIE}=0`);
    expect([await isTest(la), await isTest(ailleurs)]).toEqual([true, false]);
    await signIn(la);
    await signIn(ailleurs, APPAREIL);
    expect([await isTest(la), await isTest(ailleurs)]).toEqual([true, false]);
  });

  it("aussi par Google ou Apple, au retour comme par la fenêtre de Google", async () => {
    const before = auth.options.databaseHooks!.user!.create!.before!;
    const cree = async (ctx: unknown) =>
      (
        (await before({ locale: "fr" } as never, ctx as never)) as {
          data: { isTest: boolean };
        }
      ).data.isTest;
    const headers = new Headers({ cookie: APPAREIL });
    expect(await cree({ path: "/callback/google", headers })).toBe(true);
    expect(await cree({ path: "/callback/apple", request: { headers } })).toBe(
      true,
    );
    expect(await cree({ path: "/one-tap/callback" })).toBe(false);
    expect(await cree(null)).toBe(false);
  });

  it("une page ne peut ni le décider ni le lire", async () => {
    const inscrire = async (demande: boolean, cookie?: string) => {
      const email = `page.${rid()}@exemple.be`;
      const compte = { name: "Camille", email, password: `Un-${rid()}-9` };
      await call(
        "/sign-up/email",
        { ...compte, isTest: demande },
        SITE,
        cookie,
      );
      return email;
    };
    expect(await isTest(await inscrire(false, APPAREIL))).toBe(true);
    const email = await inscrire(true);
    expect(await isTest(email)).toBe(false);
    const { cookies, user } = await signIn(email);
    expect(user).toMatchObject({ email });
    expect(user).not.toHaveProperty("isTest");
    const session = cookies.find((c) => c.includes("session_token="))!;
    const modifie = await call(
      "/update-user",
      { isTest: true },
      SITE,
      session.split(";")[0],
    );
    expect(modifie.status).toBe(400);
    expect(await isTest(email)).toBe(false);
  });
});
