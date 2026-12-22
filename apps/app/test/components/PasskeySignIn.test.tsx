import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import { PasskeySignIn } from "@/app/(auth)/login/PasskeySignIn";
import { Fr } from "./intl";

// RG-AUTH-11, RG-AUTH-12 : la clé d'accès proposée dans le champ de l'adresse de la page de connexion (demande
// discrète, « conditionnelle ») ; rien ne change pour qui n'en a pas

const OPTIONS = {
  challenge: "AQID", // 1, 2, 3
  allowCredentials: [{ id: "BAUG", type: "public-key" }], // 4, 5, 6
  rpId: "localhost",
  timeout: 60000,
  userVerification: "preferred",
};
const buffer = (...b: number[]) => new Uint8Array(b).buffer;

/** Le navigateur simulé : ses fonctions WebAuthn, les appels au serveur, la navigation. */
let available = true;
let json = true;
const get = vi.fn();
const assign = vi.fn();
type Reply = { ok: boolean; json?: () => Promise<unknown> };
const server = vi.fn<(url: string, init?: RequestInit) => Promise<Reply>>();

class FakeCredential {
  static isConditionalMediationAvailable = async () => available;
}
/** Une clé choisie dans le champ, avec ou sans `toJSON` (navigateurs plus anciens). */
function chosenKey() {
  const key = Object.assign(Object.create(FakeCredential.prototype), {
    id: "cle",
    rawId: buffer(7, 8),
    type: "public-key",
    authenticatorAttachment: null,
    getClientExtensionResults: () => ({}),
    response: {
      clientDataJSON: buffer(1),
      authenticatorData: buffer(2),
      signature: buffer(3),
      userHandle: buffer(4),
    },
  });
  if (json) key.toJSON = () => ({ id: "cle", depuis: "toJSON" });
  return key;
}

beforeEach(() => {
  available = true;
  json = true;
  get.mockReset();
  assign.mockReset();
  server.mockReset();
  server.mockImplementation(async (url) =>
    url.endsWith("generate-authenticate-options")
      ? { ok: true, json: async () => OPTIONS }
      : { ok: true },
  );
  get.mockImplementation(async () => chosenKey());
  vi.stubGlobal(
    "PublicKeyCredential",
    Object.assign(FakeCredential, {
      parseRequestOptionsFromJSON: (o: unknown) => ({ parsed: o }),
    }),
  );
  vi.stubGlobal("fetch", server);
  vi.stubGlobal("location", { ...window.location, assign });
  Object.defineProperty(navigator, "credentials", {
    value: { get },
    configurable: true,
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "credentials");
  Reflect.deleteProperty(FakeCredential, "parseRequestOptionsFromJSON");
});

const show = (next: string | null = "/o/club") =>
  render(
    <Fr>
      <PasskeySignIn next={next} />
    </Fr>,
  );
const optionCalls = () =>
  server.mock.calls.filter(([url]) =>
    url.endsWith("generate-authenticate-options"),
  ).length;
const verifyCall = () =>
  server.mock.calls.find(([url]) => url.endsWith("verify-authentication"));

describe("clé d'accès sur la page de connexion (RG-AUTH-12)", () => {
  it("navigateur sans demande discrète : rien d'affiché, rien demandé au serveur", async () => {
    vi.stubGlobal("PublicKeyCredential", undefined);
    const { container, unmount } = show();
    expect(container.textContent).toBe("");
    unmount();
    vi.stubGlobal("PublicKeyCredential", class {});
    show();
    available = false;
    vi.stubGlobal("PublicKeyCredential", FakeCredential);
    show();
    await act(async () => undefined);
    expect(server).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
  });

  it("options refusées par le serveur : aucune demande au navigateur", async () => {
    server.mockResolvedValue({ ok: false });
    show();
    await waitFor(() => expect(optionCalls()).toBe(1));
    expect(get).not.toHaveBeenCalled();
  });

  it("clé choisie dans le champ : connecté, puis la page demandée, filtrée", async () => {
    show();
    await waitFor(() => expect(assign).toHaveBeenCalledWith("/o/club"));
    const request = get.mock.calls[0]![0] as CredentialRequestOptions;
    expect(request.mediation).toBe("conditional");
    expect(request.publicKey).toEqual({ parsed: OPTIONS });
    const [, init] = verifyCall()!;
    expect(init!.method).toBe("POST");
    expect(JSON.parse(init!.body as string)).toEqual({
      response: { id: "cle", depuis: "toJSON" },
    });
    // une adresse de retour hors de l'app : l'accueil
    assign.mockReset();
    show("https://exemple.be/piege");
    await waitFor(() => expect(assign).toHaveBeenCalledWith("/"));
    assign.mockReset();
    show(null);
    await waitFor(() => expect(assign).toHaveBeenCalledWith("/"));
  });

  it("navigateur sans les fonctions JSON de WebAuthn : options et réponse converties (base64url)", async () => {
    json = false;
    Reflect.deleteProperty(FakeCredential, "parseRequestOptionsFromJSON");
    show();
    await waitFor(() => expect(assign).toHaveBeenCalledWith("/o/club"));
    const { publicKey } = get.mock.calls[0]![0] as CredentialRequestOptions;
    expect([...new Uint8Array(publicKey!.challenge as ArrayBuffer)]).toEqual([
      1, 2, 3,
    ]);
    expect([
      ...new Uint8Array(
        publicKey!.allowCredentials![0]!.id as unknown as ArrayBuffer,
      ),
    ]).toEqual([4, 5, 6]);
    expect(publicKey!.rpId).toBe("localhost");
    expect(JSON.parse(verifyCall()![1]!.body as string)).toEqual({
      response: {
        id: "cle",
        rawId: "Bwg",
        type: "public-key",
        clientExtensionResults: {},
        response: {
          clientDataJSON: "AQ",
          authenticatorData: "Ag",
          signature: "Aw",
          userHandle: "BA",
        },
      },
    });
  });

  it("sans liste de clés permises ni identifiant d'utilisateur : la conversion suit", async () => {
    json = false;
    Reflect.deleteProperty(FakeCredential, "parseRequestOptionsFromJSON");
    server.mockImplementation(async (url) =>
      url.endsWith("generate-authenticate-options")
        ? { ok: true, json: async () => ({ challenge: "AQID" }) }
        : { ok: true },
    );
    get.mockImplementation(async () => {
      const key = chosenKey();
      key.response.userHandle = null;
      key.authenticatorAttachment = "platform";
      return key;
    });
    show();
    await waitFor(() => expect(assign).toHaveBeenCalled());
    const { publicKey } = get.mock.calls[0]![0] as CredentialRequestOptions;
    expect(publicKey!.allowCredentials).toEqual([]);
    const sent = JSON.parse(verifyCall()![1]!.body as string) as {
      response: {
        authenticatorAttachment: string;
        response: Record<string, string>;
      };
    };
    expect(sent.response.authenticatorAttachment).toBe("platform");
    expect(sent.response.response).not.toHaveProperty("userHandle");
  });

  it("clé annulée : proposée de nouveau, trois fois au plus, sans message", async () => {
    get.mockRejectedValue(new DOMException("annulée", "NotAllowedError"));
    show();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(4));
    await act(async () => undefined);
    expect(optionCalls()).toBe(4);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(verifyCall()).toBeUndefined();
  });

  it("clé refusée par le serveur, ou serveur injoignable : un message, et la clé proposée de nouveau", async () => {
    server.mockImplementation(async (url) => {
      if (url.endsWith("generate-authenticate-options"))
        return { ok: true, json: async () => OPTIONS };
      if (optionCalls() === 1) return { ok: false };
      throw new TypeError("réseau");
    });
    show();
    expect((await screen.findByRole("alert")).textContent).toBe(
      fr.loginCode.passkeyFailed,
    );
    await waitFor(() => expect(optionCalls()).toBe(4));
    expect(assign).not.toHaveBeenCalled();
  });

  it("le navigateur ne rend pas de clé : rien n'est envoyé", async () => {
    get.mockResolvedValue(null);
    show();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    await act(async () => undefined);
    expect(verifyCall()).toBeUndefined();
    expect(assign).not.toHaveBeenCalled();
  });

  it("page quittée pendant la demande : elle s'arrête, rien n'est envoyé ensuite", async () => {
    let choose!: (key: unknown) => void;
    get.mockImplementation(() => new Promise((r) => (choose = r)));
    const { unmount } = show();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    const { signal } = get.mock.calls[0]![0] as CredentialRequestOptions;
    expect(signal!.aborted).toBe(false);
    unmount();
    expect(signal!.aborted).toBe(true);
    await act(async () => choose(chosenKey()));
    expect(verifyCall()).toBeUndefined();
    expect(assign).not.toHaveBeenCalled();
  });

  it("page quittée pendant la vérification : pas de message ni de navigation", async () => {
    let answer!: (r: Reply) => void;
    server.mockImplementation((url) =>
      url.endsWith("generate-authenticate-options")
        ? Promise.resolve({ ok: true, json: async () => OPTIONS })
        : new Promise<Reply>((r) => (answer = r)),
    );
    const { unmount, container } = show();
    await waitFor(() => expect(verifyCall()).toBeDefined());
    unmount();
    await act(async () => answer({ ok: false }));
    expect(container.textContent).toBe("");
    expect(assign).not.toHaveBeenCalled();
    expect(optionCalls()).toBe(1);
  });
});
