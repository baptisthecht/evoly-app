import { expect, test, type Page } from "./fixtures";
import {
  appUrl,
  buyFree,
  organizer,
  publishedFreeEvent,
  siteUrl,
  sql,
  staff,
  uid,
} from "./helpers";
import { lastEmail } from "./outbox";
import { appareil } from "./webauthn";

// création rapide (US-ONB-03, RG-ONB-05, RG-ONB-06, RG-AUTH-10) de bout en bout : la page du site evoly.me/start
// (apps/web, servie par playwright.config.ts à l'adresse NEXT_PUBLIC_SITE_URL des parcours), qui appelle l'app ;
// l'ancienne adresse de l'app y mène
const SITE = "http://localhost:3000";
const dans60Jours = () =>
  new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
// adresse IP propre au test : l'envoi du code est limité par adresse (5 par quart d'heure, RG-AUTH-09)
const ip = () =>
  `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250) + 1}`;

// le lieu se choisit parmi les suggestions d'un service extérieur (Photon, ou Geoapify avec une clé) : le parcours en
// donne une, au format de l'app (PlaceSuggestion de src/server/places.ts), sans quitter la machine
const MADELEINE = {
  id: "parcours-madeleine",
  kind: "venue",
  name: "La Madeleine",
  addressLine1: "Rue Duquesnoy 14",
  postalCode: "1000",
  city: "Bruxelles",
  country: "BE",
  detail: "Rue Duquesnoy 14, 1000 Bruxelles",
  lat: 50.8459,
  lon: 4.3554,
};

/**
 * De la barre de l'accueil à la question du compte : ce que la barre a passé est repris, restent l'heure et le lieu.
 * `campagne` : les paramètres de l'annonce ou de la publication par laquelle on arrive.
 */
async function jusquAuCompte(
  page: Page,
  titre: string,
  prix: string,
  campagne: Record<string, string> = {},
) {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": ip() });
  // ni l'invite de Google (l'identifiant des parcours est factice), ni le service des lieux ; dès qu'un appel est
  // intercepté, Playwright répond lui-même aux questions préalables (CORS) : la réponse de l'app à celles-ci est
  // vérifiée dans test/start-auth.test.ts
  await page.route("https://accounts.google.com/**", (r) => r.abort());
  await page.route(/\/api\/start\/lieux\?/, (r) =>
    r.fulfill({
      headers: {
        "access-control-allow-origin": SITE,
        "access-control-allow-credentials": "true",
        "cache-control": "no-store",
      },
      json: { lieux: [MADELEINE] },
    }),
  );
  // un réseau lent : « Publier », touché pendant que le nom s'enregistre, attend au lieu de se perdre (RG-EVT-13)
  await page.route(/\/api\/start\/evenement\/[^/]+$/, async (r) => {
    await new Promise((fini) => setTimeout(fini, 400));
    await r.continue();
  });
  await page.goto(
    `${SITE}/start/?${new URLSearchParams({ evenement: titre, date: dans60Jours(), prix, depuis: "accueil", ...campagne })}`,
  );

  // une question à la fois
  await expect(
    page.getByRole("heading", {
      name: new RegExp(`À quelle heure commence ${titre}`),
    }),
  ).toBeVisible();
  await page.locator('[data-step="heure"] [data-v="20:00"]').click();
  await page.locator("#l-lieu").fill("Madeleine");
  await page.getByRole("option", { name: /La Madeleine/ }).click();
}

/** Le code à six chiffres reçu à cette adresse. */
async function codeRecu(email: string) {
  const { subject } = await lastEmail(email, "account.sign_in_code");
  const code = subject.replace(/\D/g, "");
  expect(code).toMatch(/^\d{6}$/);
  return code;
}

/**
 * De la barre de l'accueil à la page en ligne : l'heure, le lieu, le compte (un code par e-mail), l'organisation. Sans
 * `confirmer`, « Publier » est touché dès le nom tapé : au téléphone, il est toujours là. Avec une `campagne`, on arrive
 * d'une annonce et on accepte les cookies en chemin.
 */
async function jusquEnLigne(
  page: Page,
  prix: string,
  confirmer = true,
  campagne?: Record<string, string>,
) {
  const id = uid();
  const email = `start${id}@exemple.be`;
  const titre = `Soirée de rentrée ${id}`;
  await jusquAuCompte(page, titre, prix, campagne);
  if (campagne)
    await page.getByRole("button", { name: "Accepter", exact: true }).click();

  // le compte : un code par e-mail, sans mot de passe ; il vérifie aussi l'adresse
  await page.locator("#c-mail").fill(email);
  await page.getByRole("button", { name: "Recevoir un code" }).click();
  await page.locator("#c-code").fill(await codeRecu(email));

  // l'événement créé en brouillon ; il reste l'organisation, puis la publication, sans Mollie (RG-EVT-02)
  await expect(page.getByText("Votre événement est créé.")).toBeVisible();
  await page.locator("#r-org").fill(`Club ${id}`);
  if (confirmer) await page.getByRole("button", { name: "Confirmer" }).click();
  await page.getByRole("button", { name: "Publier" }).click();
  await expect(page.getByText("Votre événement est en ligne.")).toBeVisible();
  return { id, email, titre };
}

test("création rapide : de la barre de l'accueil à l'événement en ligne, avec un code reçu par e-mail", async ({
  page,
}) => {
  const { id, email, titre } = await jusquEnLigne(page, "0");
  // billets gratuits : la vente est ouverte, ni Mollie à relier ni rappel
  await expect(page.locator(".pf-vente")).toBeHidden();

  // dans l'app : l'événement publié à 20 h, à La Madeleine (Bruxelles), dans l'organisation nommée ; l'adresse vérifiée
  expect(
    sql(
      `select e.status || '|' || o.name || '|' || e."locationName" || '|' || e.city || '|' || to_char((e."startsAt" at time zone 'UTC') at time zone e.timezone, 'HH24:MI') from "Event" e join "Organization" o on o.id = e."organizationId" where e.title = '${titre}'`,
    ),
  ).toBe(`PUBLISHED|Club ${id}|La Madeleine|Bruxelles|20:00`);
  expect(
    sql(`select "emailVerified" from "User" where email = '${email}'`),
  ).toBe("t");
});

test.describe("sans réponse aux cookies", () => {
  test.use({ consentChosen: false });

  test("création rapide au téléphone : « Publier » dès le nom tapé, sans « Confirmer », l'enregistre puis publie, même quand le bandeau des cookies attend sa réponse (RG-EVT-13, RG-RGPD-04)", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "mobile",
      "sur ordinateur, « Publier » paraît une fois tout donné",
    );
    const { id, titre } = await jusquEnLigne(page, "0", false);
    expect(
      sql(
        `select e.status || '|' || o.name from "Event" e join "Organization" o on o.id = e."organizationId" where e.title = '${titre}'`,
      ),
    ).toBe(`PUBLISHED|Club ${id}`);
    await expect(page.getByRole("button", { name: "Refuser" })).toBeVisible();
  });

  test("venu d'une annonce : l'origine suit le compte, de la création à Administration › Acquisition (RG-RGPD-08)", async ({
    page,
    browser,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "un seul format suffit");
    const nom = `belgique-${uid()}`;
    const { id } = await jusquEnLigne(page, "0", true, {
      utm_source: "google",
      utm_medium: "cpc",
      utm_campaign: nom,
      gclid: "EssaiClic-1",
    });
    expect(
      sql(
        `select concat_ws('|', acquisition->>'source', acquisition->>'medium', acquisition->>'campaign', acquisition->>'gclid', acquisition->>'landing') from "Organization" where name = 'Club ${id}'`,
      ),
    ).toBe(`google|cpc|${nom}|EssaiClic-1|/start/`);

    const bureau = await (
      await browser.newContext({ locale: "fr-BE" })
    ).newPage();
    await staff(bureau);
    await bureau.goto(appUrl("/admin/acquisition"));
    await expect(
      bureau.getByRole("row", { name: `google cpc ${nom} 1 1 · 100 %` }),
    ).toBeVisible();
    await expect(
      bureau.getByRole("row", {
        name: new RegExp(`Club ${id} .*google / cpc`),
      }),
    ).toBeVisible();
  });
});

test.describe("un acheteur devient organisateur", () => {
  test.use({ consentChosen: false });

  test("« Créer ma billetterie », après sa commande : son organisation porte l'origine « billets » jusqu'à Administration › Acquisition (RG-BRD-08, RG-RGPD-08)", async ({
    page,
    browser,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "un seul format suffit");
    test.slow(); // quatre parcours en un : vendre, acheter, créer, lire le compte
    const seller = await (
      await browser.newContext({ locale: "fr-FR" })
    ).newPage();
    const { id: vente, slug } = await organizer(seller);
    await publishedFreeEvent(seller, slug, `Trail ${vente}`, 10);

    // il achète, puis touche la carte
    await buyFree(
      page,
      siteUrl(slug, `/trail-${vente}`),
      "Fosse",
      1,
      `lea${vente}@exemple.fr`,
    );
    await page.getByRole("link", { name: "Créer ma billetterie" }).click();
    await page.waitForURL(/\/start\/\?utm_source=billets&/);
    // un appui dans la demi-seconde qui suit son apparition visait la page : la carte des cookies n'en tient pas compte
    const accepter = page.getByRole("button", {
      name: "Accepter",
      exact: true,
    });
    await expect(accepter).toBeVisible();
    await page.waitForTimeout(600);
    await accepter.click();
    await expect(accepter).toHaveCount(0);
    const { id } = await jusquEnLigne(page, "0");
    expect(
      sql(
        `select concat_ws('|', acquisition->>'source', acquisition->>'medium', acquisition->>'campaign', acquisition->>'landing') from "Organization" where name = 'Club ${id}'`,
      ),
    ).toBe("billets|referral|confirmation|/start/");

    const bureau = await (
      await browser.newContext({ locale: "fr-FR" })
    ).newPage();
    await staff(bureau);
    await bureau.goto(appUrl("/admin/acquisition"));
    await expect(
      bureau.getByRole("row", { name: /^billets referral confirmation \d/ }),
    ).toBeVisible();
    await expect(
      bureau.getByRole("row", {
        name: new RegExp(`Club ${id} .*billets / referral`),
      }),
    ).toBeVisible();
    await expect(
      bureau
        .getByRole("region", { name: "Bilan" })
        .getByText(/^sur \d+ commandes? en ligne$/),
    ).toBeVisible();
  });
});

test.describe("depuis Lisbonne", () => {
  // l'appareil n'est pas à l'heure de l'événement (Bruxelles) : le rappel suit l'appareil
  test.use({ timezoneId: "Europe/Lisbon" });

  test("billets payants sans Mollie : « Plus tard », puis un rappel demain à 18 h (RG-ONB-07), annulé d'une touche", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "un seul format suffit");
    const { email, titre } = await jusquEnLigne(page, "15");
    await page.getByRole("button", { name: "Plus tard" }).click();
    await page
      .getByRole("button", { name: "Me le rappeler demain à 18\u00a0h" })
      .click();
    const ok = page.locator("[data-rappel-ok]");
    await expect(ok).toBeVisible();
    await expect(ok).toBeFocused();
    await expect(ok.locator("[data-rappel-mail]")).toHaveText(email);
    const rappel = () =>
      sql(
        `select r.email || '|' || r.locale || '|' || to_char((r."dueAt" at time zone 'UTC') at time zone 'Europe/Lisbon', 'HH24:MI') || '|' || ((r."dueAt" at time zone 'UTC') at time zone 'Europe/Lisbon')::date - (now() at time zone 'Europe/Lisbon')::date from "StartReminder" r join "Event" e on e.id = r."eventId" where e.title = '${titre}'`,
      );
    expect(rappel()).toBe(`${email}|fr|18:00|1`);

    await ok.getByRole("button", { name: "Annuler le rappel" }).click();
    await expect(page.locator("[data-rappel-annule]")).toHaveText(
      "Rappel annulé.",
    );
    await expect(
      page.getByRole("button", { name: "Me le rappeler demain à 18\u00a0h" }),
    ).toBeFocused();
    expect(rappel()).toBe("");
  });
});

test("après la publication, une clé d'accès (RG-AUTH-11) : créée sur l'appareil, elle connecte ensuite sans code", async ({
  page,
  browser,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "un seul format suffit");
  const { cdp, authenticatorId } = await appareil(page);
  const { email } = await jusquEnLigne(page, "0");

  // proposée une fois à qui s'est inscrit par un code ; la fenêtre est celle du navigateur
  const cle = page.locator("[data-cle]");
  await expect(cle).toBeVisible();
  await cle.getByRole("button", { name: "Créer une clé d’accès" }).click();
  const ok = page.locator("[data-cle-k]");
  await expect(ok).toBeVisible();
  await expect(ok).toBeFocused();
  await expect(cle.getByRole("button", { name: "Plus tard" })).toBeHidden();
  expect(
    sql(
      `select count(*) from "Passkey" p join "User" u on u.id = p."userId" where u.email = '${email}'`,
    ),
  ).toBe("1");
  const { credentials } = await cdp.send("WebAuthn.getCredentials", {
    authenticatorId,
  });
  expect(credentials).toHaveLength(1);
  expect(credentials[0]).toMatchObject({
    rpId: "localhost",
    isResidentCredential: true,
  });

  // plus tard, sur le même appareil, sans session : le navigateur propose la clé dans le champ de l'adresse
  const ailleurs = await (await browser.newContext()).newPage();
  const second = await appareil(ailleurs);
  await second.cdp.send("WebAuthn.addCredential", {
    authenticatorId: second.authenticatorId,
    credential: credentials[0]!,
  });
  await ailleurs.setExtraHTTPHeaders({ "x-forwarded-for": ip() });
  await ailleurs.route("https://accounts.google.com/**", (r) => r.abort());
  await ailleurs.goto(
    `${SITE}/start/?${new URLSearchParams({ evenement: `Gala ${uid()}`, date: dans60Jours(), prix: "0", depuis: "accueil" })}`,
  );
  // la question du compte demande la clé de façon discrète (proposée dans la liste du champ de l'adresse) ;
  // l'authentificateur virtuel de Chrome y répond de lui-même, sans attendre qu'on la choisisse : pas de clic
  await ailleurs.getByRole("link", { name: "Se connecter" }).first().click();
  // connecté par la clé, sans code : la question des organisations de ce compte
  await expect(
    ailleurs.getByRole("radio", { name: /Club / }).first(),
  ).toBeVisible();
  expect(
    sql(
      `select counter > 0 from "Passkey" p join "User" u on u.id = p."userId" where u.email = '${email}'`,
    ),
  ).toBe("t");
});

test("ni le nom ni l'adresse du visiteur, ni l'événement, son lieu et son prix ne partent à PostHog, dans un clic ou une session rejouée (RG-RGPD-04)", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "un seul format suffit");
  const id = uid();
  const local = `zelie${id}`;
  const email = `${local}@exemple.be`;
  // un compte déjà connu, au nom que Google ou Apple lui a donné
  sql(
    `insert into "User" (id, name, email, "emailVerified", "updatedAt") values ('zelie-${id}', 'Zélie Testard', '${email}', true, now())`,
  );
  /**
   * Ce que PostHog lirait : les textes et les attributs qui le portent, hors de « ph-no-capture » ; les textes d'une liste
   * « ph-mask » n'y sont que des étoiles.
   */
  const lisible = () =>
    page.evaluate(
      (mots) => {
        const porte = (t: string | null) => mots.some((m) => t?.includes(m));
        return [...document.body.querySelectorAll("*")]
          .filter(
            (el) =>
              !el.closest(".ph-no-capture") &&
              ((!el.closest(".ph-mask") &&
                [...el.childNodes].some(
                  (n) => n.nodeType === Node.TEXT_NODE && porte(n.textContent),
                )) ||
                [...el.attributes].some((a) => porte(a.value))),
          )
          .map((el) => (el.cloneNode(true) as Element).outerHTML);
      },
      [
        "Zélie",
        "Testard",
        local,
        "Zanzibar",
        "Madeleine",
        "Duquesnoy",
        "17,35",
      ],
    );
  await jusquAuCompte(page, `Gala Zanzibar ${id}`, "17,35");
  await expect(page.locator('[data-o="lieu"]').first()).toContainText(
    "La Madeleine",
  );
  expect(await lisible()).toEqual([]);

  // l'adresse corrigée, sur un bouton ; puis celle où le code est parti
  await page.locator("#c-mail").fill(`${local}@gmial.com`);
  await page.locator("#c-mail").blur();
  await expect(
    page.getByRole("button", { name: `${local}@gmail.com` }),
  ).toBeVisible();
  expect(await lisible()).toEqual([]);
  await page.locator("#c-mail").fill(email);
  await page.getByRole("button", { name: "Recevoir un code" }).click();
  await expect(page.getByText(`Envoyé à ${email}`)).toBeVisible();
  expect(await lisible()).toEqual([]);

  // le nom du compte, proposé pour l'organisation : une touche, et elle le porte partout dans la page
  await page.locator("#c-code").fill(await codeRecu(email));
  const puce = page.getByRole("button", { name: "Zélie Testard" });
  await expect(puce).toBeVisible();
  await expect(page.locator(".side-foot")).toContainText("Zélie Testard");
  expect(await lisible()).toEqual([]);
  await puce.click();
  await page.getByRole("button", { name: "Publier" }).click();
  await expect(page.getByText("Votre événement est en ligne.")).toBeVisible();
  await expect(page.locator(".side-org")).toContainText("Zélie Testard");
  expect(await lisible()).toEqual([]);

  // l'adresse du rappel de demain
  await page.getByRole("button", { name: "Plus tard" }).click();
  await page.locator("[data-rappel]").click();
  await expect(page.locator("[data-rappel-mail]")).toHaveText(email);
  expect(await lisible()).toEqual([]);

  // de retour, déjà connecté : son prénom, et ses organisations
  await jusquAuCompte(page, `Gala Zanzibar bis ${id}`, "0");
  await expect(page.getByText("Bon retour, Zélie")).toBeVisible();
  await expect(
    page.getByRole("radio", { name: /Zélie Testard/ }),
  ).toBeVisible();
  expect(await lisible()).toEqual([]);
});

test("l'ancienne adresse de l'app mène à la création rapide du site, dans la langue du visiteur, avec ce que le lien passe", async ({
  page,
  browser,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "un seul format suffit");
  // une vraie redirection, que suivent aussi les robots des annonces ; temporaire, la destination dépend de la langue
  const r = await page.request.get(appUrl("/start?evenement=Gala"), {
    maxRedirects: 0,
  });
  expect(r.status()).toBe(307);
  expect(r.headers().location).toBe(`${SITE}/start/?evenement=Gala`);
  await page.goto(appUrl("/start?evenement=Gala&utm_source=annonce"));
  await expect(page).toHaveURL(
    `${SITE}/start/?evenement=Gala&utm_source=annonce`,
  );
  const en = await (await browser.newContext({ locale: "en-IE" })).newPage();
  await en.goto(appUrl("/start?evenement=Gala"));
  await expect(en).toHaveURL(`${SITE}/en/start/?evenement=Gala`);
});
