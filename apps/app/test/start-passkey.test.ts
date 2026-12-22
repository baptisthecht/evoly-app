import { describe, expect, it, vi } from "vitest";
import { passkeyRelyingParty } from "@/lib/authOrigins";
import { authentificateurLogiciel, cookiesDe } from "./passkey-authenticator";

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
const { APP, SITE, browserHeaders, signedIn } = await import("./start-session");
const authRoute = await import("@/app/api/auth/[...all]/route");
const { auth } = await import("@/lib/auth");

const RP_ID = new URL(SITE).hostname;

/** L'authentificateur logiciel du domaine du site, qui signe par défaut pour le site. */
const authentificateur = () => authentificateurLogiciel(RP_ID, SITE);

const get = (path: string, cookie = "", origin = SITE) =>
  authRoute.GET(
    new Request(`${APP}/api/auth${path}`, {
      headers: { ...browserHeaders(origin), ...(cookie ? { cookie } : {}) },
    }),
  );
const post = (path: string, body: unknown, cookie = "", origin = SITE) =>
  authRoute.POST(
    new Request(`${APP}/api/auth${path}`, {
      method: "POST",
      headers: { ...browserHeaders(origin), ...(cookie ? { cookie } : {}) },
      body: JSON.stringify(body),
    }),
  );

/** Un compte créé par un code, avec sa clé d'accès enregistrée depuis evoly.me/start. */
async function avecUneCle() {
  const { cookie, email, user } = await signedIn();
  const cle = authentificateur();
  const options = await get(
    `/passkey/generate-register-options?name=${encodeURIComponent(email)}`,
    cookie,
  );
  const { challenge } = (await options.json()) as { challenge: string };
  const res = await post(
    "/passkey/verify-registration",
    { response: cle.creer(challenge), name: email },
    [cookie, ...cookiesDe(options)].join("; "),
  );
  expect(res.status).toBe(200);
  return { cle, email, user };
}

/** Une connexion par la clé, depuis un navigateur sans session : les options (et leur cookie), puis la signature. */
async function connexion(
  cle: ReturnType<typeof authentificateur>,
  { origin = SITE, signeePour = SITE } = {},
) {
  const options = await get("/passkey/generate-authenticate-options");
  const { challenge } = (await options.json()) as { challenge: string };
  return post(
    "/passkey/verify-authentication",
    { response: cle.signer(challenge, signeePour) },
    cookiesDe(options).join("; "),
    origin,
  );
}

describe("RG-AUTH-11 : la clé d'accès, créée sur evoly.me/start, connecte sans code", () => {
  it("la clé appartient au domaine du site, que l'app partage ; seules leurs deux origines sont admises", () => {
    expect(
      passkeyRelyingParty({
        BETTER_AUTH_URL: "https://app.evoly.me",
        NEXT_PUBLIC_SITE_URL: "https://evoly.me",
      }),
    ).toEqual({
      rpID: "evoly.me",
      origin: ["https://app.evoly.me", "https://evoly.me"],
    });
    // un site sur un autre domaine : la clé reste celle de l'app, jamais celle d'un domaine étranger
    expect(
      passkeyRelyingParty({
        BETTER_AUTH_URL: "https://app.evoly.me",
        NEXT_PUBLIC_SITE_URL: "https://evoly.example",
      }),
    ).toEqual({ rpID: "app.evoly.me", origin: ["https://app.evoly.me"] });
    expect(
      passkeyRelyingParty({
        BETTER_AUTH_URL: "http://localhost:3001",
        NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
      }),
    ).toEqual({
      rpID: "localhost",
      origin: ["http://localhost:3001", "http://localhost:3000"],
    });
  });

  it("proposée après la publication : les options viennent de l'app, lisibles par le site, une clé découvrable au nom de l'adresse ; sans session, rien", async () => {
    const { cookie, email } = await signedIn();
    const res = await get(
      `/passkey/generate-register-options?name=${encodeURIComponent(email)}`,
      cookie,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe(SITE);
    const options = (await res.json()) as {
      rp: { id: string; name: string };
      user: { name: string };
      authenticatorSelection: { residentKey: string };
      attestation: string;
    };
    expect(options.rp).toEqual({ id: RP_ID, name: "Evoly" });
    expect(options.user.name).toBe(email);
    expect(options.authenticatorSelection.residentKey).toBe("required");
    expect(options.attestation).toBe("none");
    expect(
      cookiesDe(res).some((c) => c.startsWith("evoly.better-auth-passkey=")),
    ).toBe(true);
    expect((await get("/passkey/generate-register-options")).status).toBe(401);
  });

  it("enregistrée, puis la connexion suivante par la clé : une session du compte, le compteur avance ; la clé est supprimée avec le compte", async () => {
    const { cle, user } = await avecUneCle();
    const enregistree = await db.passkey.findUniqueOrThrow({
      where: { credentialID: cle.id },
    });
    expect(enregistree).toMatchObject({
      userId: user.id,
      counter: 0,
      deviceType: "multiDevice",
      backedUp: true,
      transports: "internal",
    });

    const res = await connexion(cle);
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe(SITE);
    expect(((await res.json()) as { user: { id: string } }).user.id).toBe(
      user.id,
    );
    expect(
      cookiesDe(res).some((c) => c.startsWith("evoly.session_token=")),
    ).toBe(true);
    expect(
      (await db.passkey.findUniqueOrThrow({ where: { credentialID: cle.id } }))
        .counter,
    ).toBe(1);

    await db.user.delete({ where: { id: user.id } });
    expect(await db.passkey.count({ where: { credentialID: cle.id } })).toBe(0);
  });

  it("refusée d'ailleurs : un autre site (connexion forcée), une page d'organisateur ou une clé inconnue", async () => {
    const { cle } = await avecUneCle();
    // un formulaire posé sur un autre site ne connecte pas le navigateur d'un visiteur
    const ailleurs = await connexion(cle, { origin: "https://pirate.example" });
    expect(ailleurs.status).toBe(403);
    expect(await ailleurs.json()).toMatchObject({ code: "INVALID_ORIGIN" });
    // signée pour une page d'organisateur (même site) : refusée, même relayée par le site
    const page = await connexion(cle, {
      signeePour: `http://club.${RP_ID}:3000`,
    });
    expect(page.status).toBe(400);
    expect(
      cookiesDe(page).some((c) => c.startsWith("evoly.session_token=")),
    ).toBe(false);
    // une clé que l'app ne connaît pas
    expect((await connexion(authentificateur())).status).toBe(401);
  });

  it("le module lui-même n'admet que l'app et le site : une page d'organisateur qui signerait pour elle est refusée, même sans la garde de la route", async () => {
    const { cle } = await avecUneCle();
    const club = `http://club.${RP_ID}:3001`;
    const options = await get("/passkey/generate-authenticate-options");
    const { challenge } = (await options.json()) as { challenge: string };
    const res = await auth.api.verifyPasskeyAuthentication({
      body: { response: cle.signer(challenge, club) },
      headers: new Headers({
        origin: club,
        cookie: cookiesDe(options).join("; "),
      }),
      asResponse: true,
    });
    expect(res.status).toBe(400);
    expect(
      cookiesDe(res).some((c) => c.startsWith("evoly.session_token=")),
    ).toBe(false);
  });
});
