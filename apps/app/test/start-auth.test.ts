import { readFile, readdir } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";

// appels du site vitrine (evoly.me/start) vers l'app, rejoués tels quels : requêtes avec leur origine, sans navigateur
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
    set: () => undefined,
    delete: () => undefined,
  }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9" }),
}));

const { db } = await import("@/lib/db");
const authRoute = await import("@/app/api/auth/[...all]/route");
const moiRoute = await import("@/app/api/start/moi/route");
const adresseRoute = await import("@/app/api/start/adresse/route");
const configRoute = await import("@/app/api/start/config/route");
const { signUpMethod, withSocialLocale } = await import("@/lib/socialLocale");
const { groupedCode, signInCodeEmail } =
  await import("@/server/start/codeEmail");

const APP = process.env.BETTER_AUTH_URL ?? "http://localhost:3001";
const SITE = new URL(
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
).origin;
const rid = () => Math.random().toString(36).slice(2, 10);
// une adresse IP au hasard par appel : la limite des demandes par IP (RG-AUTH-09) ne mélange ni les tests ni deux
// séries lancées dans le même quart d'heure
const ip = () =>
  `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 256)).join(".")}`;
const call = (path: string, body: unknown, origin = SITE) =>
  authRoute.POST(
    new Request(`${APP}/api/auth${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin,
        // en-têtes qu'un navigateur ajoute : evoly.me et app.evoly.me sont le même site
        "sec-fetch-site": origin === SITE ? "same-site" : "cross-site",
        "sec-fetch-mode": "cors",
        "sec-fetch-dest": "empty",
        "x-evoly-locale": "nl",
        "x-forwarded-for": ip(),
      },
      body: JSON.stringify(body),
    }),
  );

const sentCount = (to: string) =>
  db.emailMessage.count({
    where: { toEmail: to, template: "account.sign_in_code" },
  });

/** Le dernier code envoyé à une adresse, lu dans la boîte d'envoi locale. */
async function lastCode(to: string): Promise<string> {
  const msg = await db.emailMessage.findFirstOrThrow({
    where: { toEmail: to, template: "account.sign_in_code" },
    orderBy: { queuedAt: "desc" },
    select: { id: true, subject: true },
  });
  const dir = process.env.EMAIL_OUTBOX_DIR!;
  const file = (await readdir(dir)).find(
    (f) => f.includes(msg.id) && f.endsWith(".json"),
  )!;
  const mail = JSON.parse(await readFile(`${dir}/${file}`, "utf8")) as {
    text: string;
  };
  const m = /(\d{3}) (\d{3})/.exec(mail.text)!;
  expect(msg.subject).toContain(`${m[1]} ${m[2]}`);
  return m[1]! + m[2]!;
}

describe("connexion sans mot de passe du parcours de création (US-AUTH-07, RG-AUTH-09)", () => {
  it("un code par e-mail crée le compte, adresse vérifiée, dans la langue de la page", async () => {
    const email = `code.${rid()}@exemple.be`;
    const sent = await call("/email-otp/send-verification-otp", {
      email,
      type: "sign-in",
    });
    expect(sent.status).toBe(200);
    expect(sent.headers.get("access-control-allow-origin")).toBe(SITE);
    expect(sent.headers.get("access-control-allow-credentials")).toBe("true");
    const code = await lastCode(email);
    expect(code).toMatch(/^\d{6}$/);
    // l'e-mail part dans la langue de la page
    const mail = await db.emailMessage.findFirstOrThrow({
      where: { toEmail: email, template: "account.sign_in_code" },
    });
    expect(mail.subject).toMatch(/^\d{3} \d{3} is je Evoly-code$/);
    // le code est gardé chiffré, jamais en clair
    const stored = await db.verification.findMany({
      where: { value: { startsWith: code } },
    });
    expect(stored).toHaveLength(0);

    const res = await call("/sign-in/email-otp", { email, otp: code });
    expect(res.status).toBe(200);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/session_token=/);
    const user = await db.user.findUniqueOrThrow({ where: { email } });
    expect([user.emailVerified, user.locale]).toEqual([true, "nl"]);

    // le compte connecté se lit depuis le site, avec son cookie d'app.evoly.me
    const me = await moiRoute.GET(
      new Request(`${APP}/api/start/moi`, {
        headers: { origin: SITE, cookie: cookie.split(";")[0]! },
      }),
    );
    expect(me.status).toBe(200);
    expect(me.headers.get("access-control-allow-origin")).toBe(SITE);
    expect(await me.json()).toEqual({
      name: "",
      email,
      organisations: [],
    });
  });

  it("un code ne sert qu'une fois, et cinq erreurs l'annulent", async () => {
    const email = `essais.${rid()}@exemple.be`;
    await call("/email-otp/send-verification-otp", { email, type: "sign-in" });
    const code = await lastCode(email);
    const faux = code === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++)
      expect((await call("/sign-in/email-otp", { email, otp: faux })).ok).toBe(
        false,
      );
    expect((await call("/sign-in/email-otp", { email, otp: code })).ok).toBe(
      false,
    );
    // un nouveau code remplace l'ancien et ne sert qu'une fois
    await call("/email-otp/send-verification-otp", { email, type: "sign-in" });
    const neuf = await lastCode(email);
    expect((await call("/sign-in/email-otp", { email, otp: neuf })).ok).toBe(
      true,
    );
    expect((await call("/sign-in/email-otp", { email, otp: neuf })).ok).toBe(
      false,
    );
  });

  it("un code renvoyé est le même (celui du premier e-mail reste bon) ; 5 e-mails au plus vers une adresse", async () => {
    const email = `renvoi.${rid()}@exemple.be`;
    await call("/email-otp/send-verification-otp", { email, type: "sign-in" });
    const premier = await lastCode(email);
    for (let i = 0; i < 6; i++)
      expect(
        (
          await call("/email-otp/send-verification-otp", {
            email,
            type: "sign-in",
          })
        ).status,
      ).toBe(200);
    expect(await sentCount(email)).toBe(5);
    expect(await lastCode(email)).toBe(premier);
    expect((await call("/sign-in/email-otp", { email, otp: premier })).ok).toBe(
      true,
    );
  });

  it("un compte qui existait se connecte par code ; ni mot de passe ni adresse ne changent par un code", async () => {
    const email = `deja.${rid()}@exemple.be`;
    const existing = await db.user.create({
      data: { name: "Julie Gérard", email, emailVerified: true },
    });
    await call("/email-otp/send-verification-otp", { email, type: "sign-in" });
    const res = await call("/sign-in/email-otp", {
      email,
      otp: await lastCode(email),
    });
    expect(((await res.json()) as { user: { id: string } }).user.id).toBe(
      existing.id,
    );
    for (const path of [
      "/email-otp/request-password-reset",
      "/forget-password/email-otp",
      "/email-otp/reset-password",
      "/email-otp/request-email-change",
      "/email-otp/verify-email",
    ])
      expect((await call(path, { email })).status).toBe(404);
  });

  it("après la connexion : les organisations où créer un événement ; la double authentification reste exigée", async () => {
    const email = `orgs.${rid()}@exemple.be`;
    const user = await db.user.create({
      data: { name: "Julie", email, emailVerified: true },
    });
    const org = async (name: string, systemKey: "OWNER" | "SCANNER") => {
      const id = rid();
      const o = await db.organization.create({
        data: {
          name,
          slug: `org-${id}`,
          subdomain: `org-${id}`,
          country: "BE",
          currency: "EUR",
          timezone: "Europe/Brussels",
          locale: "fr",
        },
      });
      const role = await db.role.findFirstOrThrow({ where: { systemKey } });
      await db.organizationMember.create({
        data: { organizationId: o.id, userId: user.id, roleId: role.id },
      });
      return o;
    };
    const cercle = await org("Cercle Info", "OWNER");
    await org("Bal du Rotary", "SCANNER");
    await call("/email-otp/send-verification-otp", { email, type: "sign-in" });
    const res = await call("/sign-in/email-otp", {
      email,
      otp: await lastCode(email),
    });
    const cookie = (res.headers.get("set-cookie") ?? "").split(";")[0]!;
    const moi = async () =>
      moiRoute.GET(
        new Request(`${APP}/api/start/moi`, {
          headers: { origin: SITE, cookie },
        }),
      );
    // un scanner ne crée pas d'événement : seule l'organisation où l'on peut en créer est proposée
    expect(await (await moi()).json()).toEqual({
      name: "Julie",
      email,
      organisations: [
        { id: cercle.id, slug: cercle.slug, name: "Cercle Info", events: 0 },
      ],
    });
    await db.user.update({
      where: { id: user.id },
      data: { twoFactorEnabled: true },
    });
    const refus = await moi();
    expect(refus.status).toBe(401);
    expect(await refus.json()).toEqual({ error: "TWO_FACTOR_REQUIRED" });
  });

  it("RG-AUTH-10 : les en-têtes du site ne vont qu'à son origine ; un autre site ne connecte personne", async () => {
    const pre = authRoute.OPTIONS(
      new Request(`${APP}/api/auth/sign-in/email-otp`, {
        method: "OPTIONS",
        headers: { origin: SITE },
      }),
    );
    expect(pre.status).toBe(204);
    expect(pre.headers.get("access-control-allow-headers")).toContain(
      "x-evoly-locale",
    );
    const autre = authRoute.OPTIONS(
      new Request(`${APP}/api/auth/sign-in/email-otp`, {
        method: "OPTIONS",
        headers: { origin: "https://pirate.example" },
      }),
    );
    expect(autre.headers.get("access-control-allow-origin")).toBeNull();
    // une autre origine ne fait rien envoyer
    const email = `pirate.${rid()}@exemple.be`;
    const refus = await call(
      "/email-otp/send-verification-otp",
      { email, type: "sign-in" },
      "https://pirate.example",
    );
    expect(refus.status).toBe(403);
    expect(refus.headers.get("access-control-allow-origin")).toBeNull();
    expect(await sentCount(email)).toBe(0);
    // ni connexion par code ni One Tap depuis un autre site (login CSRF), même par un formulaire sans origine connue
    for (const path of ["/sign-in/email-otp", "/one-tap/callback"]) {
      expect(
        (await call(path, { email, otp: "123456" }, "https://pirate.example"))
          .status,
      ).toBe(403);
      const formulaire = await authRoute.POST(
        new Request(`${APP}/api/auth${path}`, {
          method: "POST",
          headers: {
            "content-type": "text/plain",
            "sec-fetch-site": "cross-site",
            "sec-fetch-mode": "navigate",
          },
          body: "{}",
        }),
      );
      expect(formulaire.status).toBe(403);
    }
    const sansCompte = await moiRoute.GET(
      new Request(`${APP}/api/start/moi`, { headers: { origin: SITE } }),
    );
    expect(sansCompte.status).toBe(401);
  });

  it("e-mail du code : en deux groupes, dans la langue demandée, sans lien", () => {
    expect(groupedCode("482913")).toBe("482 913");
    expect(groupedCode("12")).toBe("12");
    const mail = signInCodeEmail({ code: "482913", locale: "de" });
    expect(mail.subject).toBe("482 913 ist Ihr Evoly-Code");
    expect(mail.text).toContain("10 Minuten");
    expect(mail.html).not.toMatch(/<a\s/);
  });

  it("méthode et langue d'une inscription depuis le parcours", () => {
    expect(signUpMethod("/callback/google")).toBe("google");
    expect(signUpMethod("/callback/")).toBe("social");
    expect(signUpMethod("/one-tap/callback")).toBe("google_one_tap");
    expect(signUpMethod("/sign-in/email-otp")).toBe("email_code");
    expect(signUpMethod("/sign-up/email")).toBe("email");
    expect(signUpMethod(undefined)).toBe("email");
    const headers = new Headers({ "x-evoly-locale": "it" });
    expect(
      withSocialLocale(
        { locale: "fr" },
        { path: "/one-tap/callback", headers },
      ),
    ).toEqual({ locale: "it" });
    // langue inconnue : celle du navigateur
    expect(
      withSocialLocale(
        { locale: "fr" },
        {
          path: "/sign-in/email-otp",
          headers: new Headers({
            "x-evoly-locale": "xx",
            "accept-language": "es-ES,es;q=0.9",
          }),
        },
      ),
    ).toEqual({ locale: "es" });
    expect(
      withSocialLocale({ locale: "fr" }, { path: "/sign-up/email", headers }),
    ).toEqual({ locale: "fr" });
  });
});

describe("adresse de l'événement montrée à l'étape du compte (RG-ONB-05)", () => {
  it("la première libre : le nom, puis l'année", async () => {
    const nom = `Bal ${rid()}`;
    const ask = async () =>
      (await (
        await adresseRoute.GET(
          new Request(
            `${APP}/api/start/adresse?nom=${encodeURIComponent(nom)}&annee=2027`,
            { headers: { origin: SITE } },
          ),
        )
      ).json()) as { adresse: string | null };
    const libre = await ask();
    expect(libre.adresse).toMatch(/^bal-[a-z0-9]+$/);
    const org = await db.organization.create({
      data: {
        name: nom,
        slug: libre.adresse!,
        subdomain: libre.adresse!,
        country: "BE",
        currency: "EUR",
        timezone: "Europe/Brussels",
        locale: "fr",
      },
    });
    expect((await ask()).adresse).toBe(`${libre.adresse}-2027`);
    await db.organization.delete({ where: { id: org.id } });
    const court = await adresseRoute.GET(
      new Request(`${APP}/api/start/adresse?nom=a`, {
        headers: { origin: SITE },
      }),
    );
    expect(court.status).toBe(400);
  });

  it("réglages de la page du compte", async () => {
    const res = configRoute.GET(
      new Request(`${APP}/api/start/config`, { headers: { origin: SITE } }),
    );
    const body = (await res.json()) as {
      google: boolean;
      googleClientId: string | null;
    };
    expect(typeof body.google).toBe("boolean");
    expect(body.googleClientId === null).toBe(!body.google);
  });
});
