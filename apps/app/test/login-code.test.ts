import { describe, expect, it, vi } from "vitest";
import { authentificateurLogiciel, cookiesDe } from "./passkey-authenticator";

// la page de connexion de l'app (US-AUTH-08, RG-AUTH-12), sans navigateur : ses actions et ses appels à la connexion,
// avec les cookies et les en-têtes qu'un navigateur enverrait (un bocal de cookies par navigateur simulé)
const browser = vi.hoisted(() => ({
  jar: new Map<string, string>(),
  ip: "10.0.0.1",
  language: "fr-BE,fr;q=0.9",
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) =>
      browser.jar.has(k) ? { name: k, value: browser.jar.get(k)! } : undefined,
    getAll: () => [...browser.jar].map(([name, value]) => ({ name, value })),
    has: (k: string) => browser.jar.has(k),
    set: (k: string, v: string) => void browser.jar.set(k, v),
    delete: (k: string) => void browser.jar.delete(k),
  }),
  headers: async () =>
    new Headers({
      "x-forwarded-for": browser.ip,
      "accept-language": browser.language,
      ...(browser.jar.size
        ? {
            cookie: [...browser.jar].map(([k, v]) => `${k}=${v}`).join("; "),
          }
        : {}),
    }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

const { db } = await import("@/lib/db");
const { auth } = await import("@/lib/auth");
const authRoute = await import("@/app/api/auth/[...all]/route");
const { APP, SITE, call, ip, lastCode, rid } = await import("./start-session");
const { sendLoginCodeAction, verifyLoginCodeAction } =
  await import("@/app/(auth)/login/codeActions");
const { getSession, requireUser } = await import("@/server/session");
const { requireOrgContext } = await import("@/server/context");
const { requireStaff } = await import("@/server/platform");
const { enableTwoFactor, setupSecret, totpFor, verifyTwoFactor } =
  await import("@/server/twoFactor");

/** Un navigateur neuf : sans cookie, avec son adresse IP (les limites par IP ne mélangent pas les tests). */
function freshBrowser(language = "fr-BE,fr;q=0.9") {
  browser.jar.clear();
  browser.ip = ip();
  browser.language = language;
}
const keep = (res: Response | Headers) => {
  const h = res instanceof Headers ? res : res.headers;
  for (const c of h.getSetCookie()) {
    const pair = c.split(";")[0]!;
    const i = pair.indexOf("=");
    browser.jar.set(pair.slice(0, i), pair.slice(i + 1));
  }
};
const dropSession = () => {
  for (const k of [...browser.jar.keys()])
    if (k.startsWith("evoly.")) browser.jar.delete(k);
};

// la session que l'action ouvre : son cookie, posé par la connexion (hors d'une vraie requête, Next.js ne le pose pas)
const signInEmailOTP = auth.api.signInEmailOTP;
vi.spyOn(auth.api, "signInEmailOTP").mockImplementation((async (
  options: Parameters<typeof signInEmailOTP>[0],
) => {
  const r = (await signInEmailOTP({
    ...options,
    returnHeaders: true,
  } as never)) as unknown as { headers: Headers; response: unknown };
  keep(r.headers);
  return r.response;
}) as never);

const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
const send = (email: string) => sendLoginCodeAction(null, form({ email }));
const check = (fields: Record<string, string>) =>
  verifyLoginCodeAction(null, form(fields));
const exactly = (url: string) =>
  new RegExp(`^REDIRECT ${url.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}$`);

/** Un compte vérifié ; l'équipe Evoly en option ; la double authentification activée depuis une autre session. */
async function account({ staff = false, twoFactor = false } = {}) {
  const email = `login.${rid()}@exemple.be`;
  const user = await db.user.create({
    data: {
      name: "Camille Dupont",
      email,
      emailVerified: true,
      platformRole: staff ? "SUPPORT" : "NONE",
    },
  });
  const who = { id: user.id, email };
  let secret = "";
  if (twoFactor) {
    secret = (await setupSecret(user.id, email))!.secret;
    expect(
      await enableTwoFactor(
        who,
        "session-d-hier",
        totpFor(secret, email).generate(),
      ),
    ).not.toBeNull();
  }
  return { email, user, who, secret };
}

/** Les appels de la page de connexion (même origine que l'app) à la connexion. */
const fromLoginPage = () => ({
  "content-type": "application/json",
  origin: APP,
  "sec-fetch-site": "same-origin",
  "sec-fetch-mode": "cors",
  "sec-fetch-dest": "empty",
  "x-forwarded-for": browser.ip,
  ...(browser.jar.size
    ? { cookie: [...browser.jar].map(([k, v]) => `${k}=${v}`).join("; ") }
    : {}),
});
const authGet = async (path: string) => {
  const res = await authRoute.GET(
    new Request(`${APP}/api/auth${path}`, { headers: fromLoginPage() }),
  );
  keep(res);
  return res;
};
const authPost = async (path: string, body: unknown) => {
  const res = await authRoute.POST(
    new Request(`${APP}/api/auth${path}`, {
      method: "POST",
      headers: fromLoginPage(),
      body: JSON.stringify(body),
    }),
  );
  keep(res);
  return res;
};
const RP_ID = new URL(SITE).hostname;

/** Clé d'accès enregistrée pendant la session en cours (comme après la publication sur evoly.me/start). */
async function registerKey(email: string) {
  const key = authentificateurLogiciel(RP_ID, APP);
  const options = await authGet(
    `/passkey/generate-register-options?name=${encodeURIComponent(email)}`,
  );
  expect(options.status).toBe(200);
  const { challenge } = (await options.json()) as { challenge: string };
  const res = await authPost("/passkey/verify-registration", {
    response: key.creer(challenge),
    name: email,
  });
  expect(res.status).toBe(200);
  return key;
}

/** Connexion par la clé, proposée dans le champ de l'adresse de la page de connexion. */
async function signInWithKey(key: ReturnType<typeof authentificateurLogiciel>) {
  const options = await authGet("/passkey/generate-authenticate-options");
  const { challenge } = (await options.json()) as { challenge: string };
  return authPost("/passkey/verify-authentication", {
    response: key.signer(challenge),
  });
}

describe("RG-AUTH-12 : connexion de l'app par un code reçu par e-mail", () => {
  it("une adresse sans compte reçoit la même réponse que les autres (RG-AUTH-06) : ni e-mail, ni compte", async () => {
    freshBrowser();
    const { email } = await account();
    const unknown = `inconnue.${rid()}@exemple.be`;
    expect(await send(unknown)).toEqual({ ok: true, data: { email: unknown } });
    expect(await send(`  ${email.toUpperCase()} `)).toEqual({
      ok: true,
      data: { email },
    });
    expect(await db.emailMessage.count({ where: { toEmail: unknown } })).toBe(
      0,
    );
    expect(
      await db.emailMessage.count({
        where: { toEmail: email, template: "account.sign_in_code" },
      }),
    ).toBe(1);
    // un code demandé par le parcours de création pour cette adresse ne crée pas de compte depuis la connexion
    expect(
      (
        await call("/email-otp/send-verification-otp", {
          email: unknown,
          type: "sign-in",
        })
      ).status,
    ).toBe(200);
    expect(
      await check({ email: unknown, code: await lastCode(unknown) }),
    ).toEqual({ ok: false, error: "INVALID_CODE" });
    expect(await db.user.count({ where: { email: unknown } })).toBe(0);
  });

  it("le code connecte une fois ; un code faux est refusé ; `next` est filtré comme pour le mot de passe", async () => {
    freshBrowser();
    const { email, user } = await account();
    await send(email);
    const code = await lastCode(email);
    expect(
      await check({ email, code: code === "000000" ? "111111" : "000000" }),
    ).toEqual({ ok: false, error: "INVALID_CODE" });
    expect(await check({ email, code: "12345" })).toEqual({
      ok: false,
      error: "INVALID_CODE",
    });
    // une adresse d'un autre site n'est jamais suivie : retour à l'accueil de l'app
    await expect(
      check({ email, code, next: "//pirate.example/vol" }),
    ).rejects.toThrow(exactly("/"));
    expect((await requireUser()).user.id).toBe(user.id);
    expect(
      (await db.user.findUniqueOrThrow({ where: { id: user.id } })).lastLoginAt,
    ).not.toBeNull();
    // le même code ne resert pas, même depuis un autre navigateur
    freshBrowser();
    expect(await check({ email, code })).toEqual({
      ok: false,
      error: "INVALID_CODE",
    });
    // un nouveau code, et la page demandée avant la connexion
    await send(email);
    await expect(
      check({
        email,
        code: await lastCode(email),
        next: "/o/club/events?vue=liste",
      }),
    ).rejects.toThrow(exactly("/o/club/events?vue=liste"));
  });

  it("l'e-mail du code part dans la langue de l'interface : son choix, sinon celle du navigateur", async () => {
    freshBrowser();
    browser.jar.set("evoly_locale", "nl");
    const first = await account();
    await send(first.email);
    const nl = await db.emailMessage.findFirstOrThrow({
      where: { toEmail: first.email, template: "account.sign_in_code" },
    });
    expect(nl.locale).toBe("nl");
    expect(nl.subject).toMatch(/ is je Evoly-code$/);
    freshBrowser("de-DE,de;q=0.9");
    const second = await account();
    await send(second.email);
    const de = await db.emailMessage.findFirstOrThrow({
      where: { toEmail: second.email, template: "account.sign_in_code" },
    });
    expect(de.locale).toBe("de");
    expect(de.subject).toMatch(/ ist Ihr Evoly-Code$/);
  });

  it("5 demandes par quart d'heure et par IP, puis un refus", async () => {
    freshBrowser();
    for (let i = 0; i < 5; i++)
      expect((await send(`essai${i}.${rid()}@exemple.be`))?.ok).toBe(true);
    expect(await send(`essai.${rid()}@exemple.be`)).toEqual({
      ok: false,
      error: "TOO_MANY_ATTEMPTS",
    });
  });
});

describe("US-AUTH-06 : après un code ou une clé, la double authentification est toujours demandée (par session)", () => {
  it("après un code : pages d'organisation et back-office envoient vers /2fa, même validée hier dans une autre session", async () => {
    for (const staff of [false, true]) {
      freshBrowser();
      const { email, who, secret } = await account({ staff, twoFactor: true });
      expect(browser.jar.has("evoly_2fa")).toBe(true); // la validation de l'autre session est toujours là
      await send(email);
      await expect(
        check({ email, code: await lastCode(email), next: "/admin" }),
      ).rejects.toThrow(exactly("/admin"));
      if (staff)
        await expect(requireStaff()).rejects.toThrow(
          exactly("/2fa?next=/admin"),
        );
      else {
        await expect(requireUser()).rejects.toThrow(exactly("/2fa"));
        await expect(requireOrgContext("club")).rejects.toThrow(
          exactly("/2fa"),
        );
      }
      // le code de l'application d'authentification, pour cette session : l'accès est accordé
      const session = (await getSession())!;
      expect(
        await verifyTwoFactor(
          who,
          session.session.id,
          totpFor(secret, email).generate(),
        ),
      ).toBe(true);
      if (staff) expect((await requireStaff()).user.id).toBe(who.id);
      else {
        expect((await requireUser()).user.id).toBe(who.id);
        await expect(requireOrgContext("club")).rejects.toThrow("NOT_FOUND"); // passé /2fa : l'organisation, inconnue
      }
    }
  });

  it("après une clé d'accès : de même, et une session qui ne l'a pas passée n'enregistre pas de clé", async () => {
    for (const staff of [false, true]) {
      freshBrowser();
      const { email, who } = await account({ staff });
      await send(email);
      await expect(
        check({ email, code: await lastCode(email) }),
      ).rejects.toThrow(exactly("/"));
      const key = await registerKey(email);
      // double authentification activée ensuite, dans cette session
      const secret = (await setupSecret(who.id, email))!.secret;
      const today = (await getSession())!.session.id;
      expect(
        await enableTwoFactor(who, today, totpFor(secret, email).generate()),
      ).not.toBeNull();
      // le lendemain : la session est finie, la validation d'hier reste dans le navigateur
      dropSession();
      expect((await signInWithKey(key)).status).toBe(200);
      const session = (await getSession())!;
      expect(session.user.id).toBe(who.id);
      expect(session.session.id).not.toBe(today);
      if (staff)
        await expect(requireStaff()).rejects.toThrow(
          exactly("/2fa?next=/admin"),
        );
      else {
        await expect(requireUser()).rejects.toThrow(exactly("/2fa"));
        await expect(requireOrgContext("club")).rejects.toThrow(
          exactly("/2fa"),
        );
      }
      // tant que la double authentification n'est pas passée : pas de nouvelle clé (ni par la clé, ni par un code)
      const refused = await authGet(
        `/passkey/generate-register-options?name=${encodeURIComponent(email)}`,
      );
      expect(refused.status).toBe(403);
      expect(((await refused.json()) as { code?: string }).code).toBe(
        "TWO_FACTOR_REQUIRED",
      );
      expect(
        await verifyTwoFactor(
          who,
          session.session.id,
          totpFor(secret, email).generate(),
        ),
      ).toBe(true);
      if (staff) expect((await requireStaff()).user.id).toBe(who.id);
      else expect((await requireUser()).user.id).toBe(who.id);
      expect(
        (
          await authGet(
            `/passkey/generate-register-options?name=${encodeURIComponent(email)}`,
          )
        ).status,
      ).toBe(200);
    }
  });
});
