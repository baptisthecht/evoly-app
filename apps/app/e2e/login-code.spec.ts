import { expect, test } from "./fixtures";
import { appUrl, organizer, sql, uid } from "./helpers";
import { lastEmail } from "./outbox";
import { appareil } from "./webauthn";

// connexion de l'app sans mot de passe (US-AUTH-08, RG-AUTH-12), de bout en bout, sur ordinateur et au téléphone : un
// code reçu par e-mail sous le bouton « Se connecter », une clé d'accès proposée dans le champ de l'adresse

/**
 * Le code du dernier e-mail « code de connexion » reçu à cette adresse (« 123 456 » dans l'e-mail ; l'e-mail de la
 * nouvelle charte sépare les deux groupes par une espace insécable).
 */
async function codeFor(email: string) {
  const m = /(\d{3})\s(\d{3})/.exec(
    (await lastEmail(email, "account.sign_in_code")).text,
  );
  expect(m).not.toBeNull();
  return m![1]! + m![2]!;
}

test("un code reçu par e-mail : même écran pour une adresse sans compte, puis la connexion", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  const email = `orga${id}@exemple.be`;
  await page.context().clearCookies();
  await page.goto(appUrl("/login"));

  // une adresse sans compte : le même écran que les autres, et aucun e-mail
  const unknown = `inconnue.${uid()}@exemple.be`;
  await page.getByLabel("Adresse e-mail").fill(unknown);
  await page
    .getByRole("button", { name: "Recevoir un code par e-mail" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Entrez le code reçu" }),
  ).toBeVisible();
  await expect(
    page.getByText(`Si un compte existe pour ${unknown}`),
  ).toBeVisible();
  const code = page.getByLabel("Code à 6 chiffres");
  await expect(code).toBeFocused();
  await expect(
    page.getByRole("button", { name: /^Renvoyer le code \(\d+\s+s\)$/ }),
  ).toBeDisabled();

  // l'adresse corrigée : le code part, puis se tape ; la connexion suit d'elle-même
  await page.getByRole("button", { name: "Modifier l’adresse" }).click();
  // le champ de l'écran du code (celui du formulaire, caché, garde ce qui y était tapé)
  const field = page.getByRole("textbox", { name: "Adresse e-mail" });
  await expect(field).toBeFocused();
  await field.fill(email);
  await page
    .getByRole("button", { name: "Recevoir un code", exact: true })
    .click();
  await expect(
    page.getByText(`Si un compte existe pour ${email}`),
  ).toBeVisible();
  await code.fill(await codeFor(email));
  await page.waitForURL(new RegExp(`/o/${slug}$`));
  expect(
    sql(`select count(*) from "EmailMessage" where "toEmail" = '${unknown}'`),
  ).toBe("0");
});

test("le mot de passe reste possible : retour au formulaire, ce qui y était tapé est gardé", async ({
  page,
}) => {
  await page.goto(appUrl("/login"));
  // le champ où le navigateur propose la clé d'accès
  await expect(page.getByLabel("Adresse e-mail")).toHaveAttribute(
    "autocomplete",
    "email webauthn",
  );
  await page
    .getByRole("button", { name: "Recevoir un code par e-mail" })
    .click();
  // sans adresse : l'écran la demande
  await expect(
    page.getByRole("textbox", { name: "Adresse e-mail" }),
  ).toBeFocused();
  await page
    .getByRole("button", { name: "Se connecter avec le mot de passe" })
    .click();
  const link = page.getByRole("button", {
    name: "Recevoir un code par e-mail",
  });
  await expect(link).toBeFocused();
  await expect(page.getByLabel("Mot de passe")).toBeVisible();

  // depuis l'écran du code, le retour retrouve l'adresse et le mot de passe tapés
  const unknown = `inconnue.${uid()}@exemple.be`;
  await page.getByLabel("Adresse e-mail").fill(unknown);
  await page.getByLabel("Mot de passe").fill("Motdepasse-2026!");
  await link.click();
  await expect(
    page.getByRole("heading", { name: "Entrez le code reçu" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Se connecter avec le mot de passe" })
    .click();
  await expect(link).toBeFocused();
  await expect(page.getByLabel("Adresse e-mail")).toHaveValue(unknown);
  await expect(page.getByLabel("Mot de passe")).toHaveValue("Motdepasse-2026!");
});

test("une clé d'accès, proposée dans le champ de l'adresse : connecté sans mot de passe ni code", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  const email = `orga${id}@exemple.be`;
  const { cdp, authenticatorId } = await appareil(page);
  // une clé enregistrée sur cet appareil (comme après la publication sur evoly.me/start)
  const status = await page.evaluate(async (name) => {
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
  }, email);
  expect(status).toBe(200);
  const { credentials } = await cdp.send("WebAuthn.getCredentials", {
    authenticatorId,
  });
  expect(credentials).toHaveLength(1);

  // plus tard, sans session : la page de connexion demande la clé de façon discrète (médiation « conditional ») :
  // le navigateur la propose dans la liste du champ de l'adresse, sans fenêtre. L'authentificateur virtuel de Chrome
  // répond de lui-même à cette demande, sans attendre qu'on choisisse la clé : la connexion suit sans clic.
  await page.context().clearCookies();
  const mediations: string[] = [];
  await page.exposeFunction("demandeDeCle", (m: string) => {
    mediations.push(m);
  });
  await page.addInitScript(() => {
    const get = navigator.credentials.get.bind(navigator.credentials);
    navigator.credentials.get = (options) => {
      void (
        window as unknown as { demandeDeCle: (m: string) => Promise<void> }
      ).demandeDeCle(String(options?.mediation));
      return get(options);
    };
  });
  await page.goto(appUrl("/login"));
  await page.waitForURL(new RegExp(`/o/${slug}$`));
  await expect.poll(() => mediations).toEqual(["conditional"]);
  expect(
    sql(
      `select counter > 0 from "Passkey" p join "User" u on u.id = p."userId" where u.email = '${email}'`,
    ),
  ).toBe("t");
});
