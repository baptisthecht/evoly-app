import type { Page } from "@playwright/test";

/** L'authentificateur de l'appareil, simulé par Chromium (WebAuthn de DevTools) : visage ou doigt toujours reconnus. */
export async function appareil(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const { authenticatorId } = await cdp.send(
    "WebAuthn.addVirtualAuthenticator",
    {
      options: {
        protocol: "ctap2",
        transport: "internal",
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    },
  );
  return { cdp, authenticatorId };
}

/**
 * Une clé d'accès enregistrée sur l'appareil simulé pour le compte connecté, comme après la publication sur
 * evoly.me/start ; le nom envoyé par la page est ignoré (le serveur nomme la clé d'après l'appareil). Rend le statut
 * de l'enregistrement.
 */
export async function enregistrerCle(page: Page, name: string) {
  return page.evaluate(async (name) => {
    const options = await fetch(
      `/api/auth/passkey/generate-register-options?name=${encodeURIComponent(name)}`,
    ).then((r) => r.json());
    const created = (await navigator.credentials.create({
      publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(options),
    })) as PublicKeyCredential;
    const res = await fetch("/api/auth/passkey/verify-registration", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ response: created.toJSON(), name }),
    });
    return res.status;
  }, name);
}
