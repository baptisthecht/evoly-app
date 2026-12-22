import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
import { authentificateurLogiciel, cookiesDe } from "./passkey-authenticator";

// la page de connexion de l'app (US-AUTH-08, RG-AUTH-12) et les clés d'accès de Compte > Sécurité (RG-AUTH-13), sans
// navigateur : leurs actions et leurs appels à la connexion, avec les cookies et les en-têtes qu'un navigateur enverrait
// (un bocal de cookies par navigateur simulé)
const browser = vi.hoisted(() => ({
  jar: new Map<string, string>(),
  ip: "10.0.0.1",
  language: "fr-BE,fr;q=0.9",
  userAgent: "",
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
      ...(browser.userAgent ? { "user-agent": browser.userAgent } : {}),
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
// la page se recharge après un retrait (hors d'une vraie requête, il n'y a rien à recharger)
vi.mock("next/cache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/cache")>()),
  revalidatePath: () => undefined,
}));
// le travail lancé après la réponse (`after`) attend ici `afterResponse()` : on voit ce qui précède la réponse et ce
// qui la suit (RG-AUTH-06)
const later = vi.hoisted(() => [] as Array<() => unknown>);
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (task: unknown) => {
    later.push(
      typeof task === "function" ? (task as () => unknown) : () => task,
    );
  },
}));

const { db } = await import("@/lib/db");
const { auth } = await import("@/lib/auth");
const authRoute = await import("@/app/api/auth/[...all]/route");
const { APP, SITE, call, ip, lastCode, rid } = await import("./start-session");
const { sendLoginCodeAction, verifyLoginCodeAction } =
  await import("@/app/(auth)/login/codeActions");
const { forgotPasswordAction, resendVerificationAction } =
  await import("@/app/(auth)/actions");
const { removePasskeyAction } =
  await import("@/app/compte/securite/passkeyActions");
const { listPasskeys } = await import("@/server/passkeys/passkeys");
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
  browser.userAgent = "";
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
/** Ce qui suit la réponse : la recherche du compte, le code et l'e-mail. */
async function afterResponse() {
  while (later.length) await later.shift()!();
}
/** La demande d'un code, seule : la réponse que la page reçoit. */
const ask = (email: string) => sendLoginCodeAction(null, form({ email }));
/** La demande d'un code, puis ce qui suit la réponse. */
const send = async (email: string) => {
  const r = await ask(email);
  await afterResponse();
  return r;
};
const check = (fields: Record<string, string>) =>
  verifyLoginCodeAction(null, form(fields));
/** La ligne du code gardé pour une adresse (identifiant haché, `verification.storeIdentifier`). */
const codeKey = (email: string) =>
  createHash("sha256").update(`sign-in-otp-${email}`).digest("base64url");
const storedCodes = (email: string) =>
  db.verification.count({ where: { identifier: codeKey(email) } });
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
  ...(browser.userAgent ? { "user-agent": browser.userAgent } : {}),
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

describe("RG-AUTH-06 : la réponse ne dit jamais si une adresse a un compte, ni par son contenu ni par son délai", () => {
  it("code de connexion : rien de ce qui dépend du compte ne précède la réponse ; l'e-mail ne part que vers un compte", async () => {
    freshBrowser();
    const { email } = await account();
    const unknown = `inconnue.${rid()}@exemple.be`;
    expect(await ask(email)).toEqual({ ok: true, data: { email } });
    expect(await ask(unknown)).toEqual({ ok: true, data: { email: unknown } });
    // avant la réponse : ni recherche, ni code, ni e-mail, pour l'une comme pour l'autre
    expect(later).toHaveLength(2);
    expect(await storedCodes(email)).toBe(0);
    expect(await storedCodes(unknown)).toBe(0);
    expect(
      await db.emailMessage.count({
        where: { toEmail: { in: [email, unknown] } },
      }),
    ).toBe(0);
    // après : un code gardé pour les deux, l'e-mail pour le compte seulement
    await afterResponse();
    expect(await storedCodes(email)).toBe(1);
    expect(await storedCodes(unknown)).toBe(1);
    expect(
      await db.emailMessage.count({
        where: { toEmail: email, template: "account.sign_in_code" },
      }),
    ).toBe(1);
    expect(await db.emailMessage.count({ where: { toEmail: unknown } })).toBe(
      0,
    );
  });

  it("vérification : les mêmes réponses pour une adresse sans compte (code faux, essais épuisés, code expiré)", async () => {
    freshBrowser();
    const { email } = await account();
    const unknown = `inconnue.${rid()}@exemple.be`;
    await send(email);
    await send(unknown);
    // le code gardé pour l'adresse sans compte, connu ici par le parcours de création (qui l'envoie à toute adresse)
    expect(
      (
        await call("/email-otp/send-verification-otp", {
          email: unknown,
          type: "sign-in",
        })
      ).status,
    ).toBe(200);
    const wrong = {
      [email]: (await lastCode(email)) === "000000" ? "111111" : "000000",
      [unknown]: (await lastCode(unknown)) === "000000" ? "111111" : "000000",
    };
    // une adresse IP par essai : la limite par IP n'entre pas en jeu ici
    const tryCode = (address: string, code = wrong[address]!) => {
      browser.ip = ip();
      return check({ email: address, code });
    };
    for (let i = 0; i < 5; i++)
      for (const address of [email, unknown])
        expect(await tryCode(address)).toEqual({
          ok: false,
          error: "INVALID_CODE",
        });
    for (const address of [email, unknown])
      expect(await tryCode(address)).toEqual({
        ok: false,
        error: "CODE_TOO_MANY_ATTEMPTS",
      });
    for (const address of [email, unknown])
      expect(await tryCode(address)).toEqual({
        ok: false,
        error: "INVALID_CODE",
      });
    // de nouveaux codes, expirés. Chaque lecture d'un code efface tous les codes expirés, y compris ceux d'autres
    // fichiers de test : l'heure n'avance qu'ici, d'une adresse à l'autre, et les codes restent valables à l'heure réelle
    const now = Date.now();
    const expiry = (i: number) => now + (i + 1) * 20_000;
    for (const [i, address] of [email, unknown].entries()) {
      browser.ip = ip();
      await send(address);
      await db.verification.updateMany({
        where: { identifier: codeKey(address) },
        data: { expiresAt: new Date(expiry(i)) },
      });
    }
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      for (const [i, address] of [email, unknown].entries()) {
        vi.setSystemTime(expiry(i) + 10_000);
        expect(await tryCode(address, "123456")).toEqual({
          ok: false,
          error: "CODE_EXPIRED",
        });
      }
    } finally {
      vi.useRealTimers();
    }
    expect(await db.user.count({ where: { email: unknown } })).toBe(0);
  });

  it("« Mot de passe oublié » : la même réponse, sans l'attendre ; le lien ne part que vers un compte", async () => {
    freshBrowser();
    const { email, user } = await account();
    const unknown = `inconnue.${rid()}@exemple.be`;
    const forgot = (address: string) =>
      forgotPasswordAction(null as never, form({ email: address }));
    expect(await forgot(email)).toEqual({ ok: true, data: null });
    expect(await forgot(unknown)).toEqual({ ok: true, data: null });
    // avant la réponse : ni lien, ni e-mail
    expect(later).toHaveLength(2);
    expect(await db.verification.count({ where: { value: user.id } })).toBe(0);
    expect(
      await db.emailMessage.count({
        where: { toEmail: { in: [email, unknown] } },
      }),
    ).toBe(0);
    await afterResponse();
    expect(await db.verification.count({ where: { value: user.id } })).toBe(1);
    expect(
      await db.emailMessage.count({
        where: { toEmail: email, template: "account.reset_password" },
      }),
    ).toBe(1);
    expect(await db.emailMessage.count({ where: { toEmail: unknown } })).toBe(
      0,
    );
  });
  it("« Renvoyer l'e-mail de confirmation » : la même réponse, sans l'attendre ; le lien ne part que vers un compte à confirmer", async () => {
    freshBrowser();
    const email = `a.confirmer.${rid()}@exemple.be`;
    await db.user.create({
      data: { name: "Camille Dupont", email, emailVerified: false },
    });
    const unknown = `inconnue.${rid()}@exemple.be`;
    const resend = (address: string) =>
      resendVerificationAction(null as never, form({ email: address }));
    expect(await resend(email)).toEqual({ ok: true, data: null });
    expect(await resend(unknown)).toEqual({ ok: true, data: null });
    expect(later).toHaveLength(2);
    expect(
      await db.emailMessage.count({
        where: { toEmail: { in: [email, unknown] } },
      }),
    ).toBe(0);
    await afterResponse();
    expect(
      await db.emailMessage.count({
        where: { toEmail: email, template: "account.verify_email" },
      }),
    ).toBe(1);
    expect(await db.emailMessage.count({ where: { toEmail: unknown } })).toBe(
      0,
    );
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

/** Connecté par un code, comme depuis la page de connexion. */
async function signIn(email: string) {
  await send(email);
  await expect(check({ email, code: await lastCode(email) })).rejects.toThrow(
    exactly("/"),
  );
}
const remove = (id: string) => removePasskeyAction(null, form({ id }));
const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1";
const WINDOWS_EDGE =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0";
const passkeyMails = (email: string, kind: "added" | "removed") =>
  db.emailMessage.findMany({
    where: { toEmail: email, template: `account.passkey_${kind}` },
    orderBy: { queuedAt: "asc" },
    select: { id: true, subject: true, locale: true },
  });
/** Le texte d'un e-mail, lu dans la boîte d'envoi locale. */
async function textOf(mail: { id: string } | undefined) {
  const dir = process.env.EMAIL_OUTBOX_DIR!;
  const file = (await readdir(dir)).find(
    (f) => f.includes(mail!.id) && f.endsWith(".json"),
  )!;
  return (
    JSON.parse(await readFile(`${dir}/${file}`, "utf8")) as { text: string }
  ).text;
}

describe("RG-AUTH-13 : les clés d'accès du compte, vues et retirées dans Compte > Sécurité, un e-mail à chaque changement", () => {
  it("une clé ajoutée porte le nom de l'appareil, lu par le serveur (jamais celui de la page) ; l'e-mail part dans la langue du compte", async () => {
    freshBrowser();
    const { email, user } = await account();
    await db.user.update({ where: { id: user.id }, data: { locale: "nl" } });
    await signIn(email);
    browser.userAgent = IPHONE_SAFARI;
    await registerKey(email); // la page envoie l'adresse comme nom
    expect(
      (await db.passkey.findFirstOrThrow({ where: { userId: user.id } })).name,
    ).toBe("iPhone · Safari");
    // le texte de l'e-mail est celui de son modèle (passkeys.test.ts) : ici, la langue du compte, l'appareil, le lien
    const [added] = await passkeyMails(email, "added");
    expect(added!.locale).toBe("nl");
    const text = await textOf(added);
    expect(text).toContain("iPhone · Safari");
    expect(text).toContain("/compte/securite");
    // un appareil inconnu : pas de nom, l'e-mail part quand même
    browser.userAgent = "curl/8.11.1";
    await registerKey(email);
    expect(
      await db.passkey.count({ where: { userId: user.id, name: null } }),
    ).toBe(1);
    expect(await passkeyMails(email, "added")).toHaveLength(2);
  });

  it("la liste et le retrait : ses clés seulement ; un e-mail au retrait ; la clé retirée ne connecte plus", async () => {
    freshBrowser();
    const other = await account();
    await signIn(other.email);
    browser.userAgent = IPHONE_SAFARI;
    await registerKey(other.email);
    const otherKey = await db.passkey.findFirstOrThrow({
      where: { userId: other.user.id },
    });

    freshBrowser();
    const { email, user } = await account();
    await signIn(email);
    browser.userAgent = WINDOWS_EDGE;
    const key = await registerKey(email);
    const list = await listPasskeys(user.id);
    expect(list).toEqual([
      {
        id: expect.any(String),
        device: "Windows · Edge",
        createdAt: expect.any(Date),
      },
    ]);
    // la clé d'un autre compte : même réponse, rien ne change, rien ne part
    expect(await remove(otherKey.id)).toEqual({ ok: true, data: null });
    expect(await db.passkey.count({ where: { id: otherKey.id } })).toBe(1);
    expect(await passkeyMails(other.email, "removed")).toHaveLength(0);
    // la sienne, retirée depuis un autre appareil : l'e-mail dit lequel (l'indice utile en cas d'intrusion)
    browser.userAgent = IPHONE_SAFARI;
    expect(await remove(list[0]!.id)).toEqual({ ok: true, data: null });
    expect(await listPasskeys(user.id)).toEqual([]);
    const [removed] = await passkeyMails(email, "removed");
    expect(removed!.locale).toBe("fr");
    const text = await textOf(removed);
    expect(text).toContain("iPhone · Safari");
    expect(text).not.toContain("Windows · Edge");
    // déjà retirée : rien de plus
    expect(await remove(list[0]!.id)).toEqual({ ok: true, data: null });
    expect(await passkeyMails(email, "removed")).toHaveLength(1);
    // le lendemain, la clé ne connecte plus
    dropSession();
    expect((await signInWithKey(key)).status).toBe(401);
    expect(await getSession()).toBeNull();
  });

  it("après la double authentification seulement, quand elle est activée (validée pour la session)", async () => {
    freshBrowser();
    const { email, user, who, secret } = await account({ twoFactor: true });
    const created = await db.passkey.create({
      data: {
        userId: user.id,
        name: "Mac · Safari",
        publicKey: "cle-publique",
        credentialID: `cle-${rid()}`,
        counter: 0,
        deviceType: "multiDevice",
        backedUp: true,
      },
    });
    await signIn(email);
    await expect(remove(created.id)).rejects.toThrow(exactly("/2fa"));
    expect(await db.passkey.count({ where: { id: created.id } })).toBe(1);
    const session = (await getSession())!;
    expect(
      await verifyTwoFactor(
        who,
        session.session.id,
        totpFor(secret, email).generate(),
      ),
    ).toBe(true);
    expect(await remove(created.id)).toEqual({ ok: true, data: null });
    expect(await db.passkey.count({ where: { id: created.id } })).toBe(0);
    expect(await passkeyMails(email, "removed")).toHaveLength(1);
  });

  it("aucun appel direct pour voir, renommer ou retirer une clé : tout passe par Compte > Sécurité", async () => {
    freshBrowser();
    const { email, user } = await account();
    await signIn(email);
    await registerKey(email);
    const key = await db.passkey.findFirstOrThrow({
      where: { userId: user.id },
    });
    expect((await authGet("/passkey/list-user-passkeys")).status).toBe(404);
    expect(
      (await authPost("/passkey/update-passkey", { id: key.id, name: "x" }))
        .status,
    ).toBe(404);
    expect(
      (await authPost("/passkey/delete-passkey", { id: key.id })).status,
    ).toBe(404);
    expect(
      await db.passkey.findUnique({
        where: { id: key.id },
        select: { name: true },
      }),
    ).toEqual({ name: null });
  });
});
