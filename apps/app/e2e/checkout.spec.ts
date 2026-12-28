import { expect, test } from "./fixtures";
import { lastEmail, firstLink } from "./outbox";
import {
  appUrl,
  buyFree,
  organizer,
  publishedFreeEvent,
  siteUrl,
  sql,
} from "./helpers";

test("achat gratuit : réservation, coordonnées, billets avec QR codes, e-mail, puis complet", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  const title = `Apéro ${id}`;
  const eventUrl = await publishedFreeEvent(page, slug, title, 2);

  await page.goto(siteUrl(slug, `/apero-${id}`));
  const tickets = page.locator("#billets");
  await tickets
    .getByRole("button", { name: "Un billet Fosse de plus" })
    .click();
  await tickets
    .getByRole("button", { name: "Un billet Fosse de plus" })
    .click();
  await tickets.getByRole("button", { name: "Continuer" }).click();
  await expect(
    tickets.getByText("Vos places sont réservées pendant"),
  ).toBeVisible();
  await expect(tickets.getByText("2 × Fosse")).toBeVisible();

  // coordonnées : contrôle des champs, puis suggestion sur une faute de domaine
  await tickets
    .getByRole("button", { name: "Confirmer ma réservation" })
    .click();
  await expect(tickets.getByText("Obligatoire.").first()).toBeVisible();
  const email = `lea.${id}@gmial.com`;
  await tickets.getByLabel("Prénom").fill("Léa");
  await tickets.getByLabel("Nom", { exact: true }).fill("Martin");
  await tickets.getByLabel("Adresse e-mail").fill(email);
  await tickets
    .getByRole("button", { name: `Vouliez-vous dire lea.${id}@gmail.com ?` })
    .click();
  await expect(tickets.getByLabel("Adresse e-mail")).toHaveValue(
    `lea.${id}@gmail.com`,
  );
  await tickets
    .getByRole("button", { name: "Confirmer ma réservation" })
    .click();

  await page.waitForURL(/\/billets\/[A-Za-z0-9_-]{43}$/);
  await expect(
    page.getByRole("heading", { name: "C’est réservé" }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: /QR code du billet/ }),
  ).toHaveCount(2);
  const ticketsUrl = page.url();

  // e-mail de confirmation avec le lien magique
  const mail = await lastEmail(`lea.${id}@gmail.com`, "order.confirmation");
  expect(mail.subject).toBe(`Vos billets pour ${title}`);
  expect(firstLink(mail.text)).toBe(ticketsUrl);

  // fichier calendrier
  // téléchargé depuis la page : seul le navigateur résout les sous-domaines de localhost
  const ics = await page.evaluate(async (url) => {
    const r = await fetch(url);
    return {
      status: r.status,
      type: r.headers.get("content-type"),
      body: await r.text(),
    };
  }, `${ticketsUrl}/calendrier.ics`);
  expect(ics.status).toBe(200);
  expect(ics.type).toContain("text/calendar");
  expect(ics.body).toContain(`SUMMARY:${title}`);

  // les 2 places sont vendues : la page affiche « Épuisé » (maquette de la page de vente)
  await page.goto(siteUrl(slug, `/apero-${id}`));
  await expect(page.locator("#billets").getByText("Épuisé")).toBeVisible();
  // vue d'ensemble (nouvelle charte, « Tarifs ») : 2 billets vendus sur 2, le tarif « Épuisé »
  await page.goto(eventUrl);
  const tiers = page.getByRole("region", { name: "Tarifs" });
  await expect(tiers).toContainText("2 sur 2");
  await expect(tiers).toContainText("Épuisé");
});

test("lien magique invalide : page introuvable, avec les événements et les billets de l'organisateur (RG-UI-03)", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  const res = await page.goto(siteUrl(slug, `/billets/${"x".repeat(43)}`));
  expect(res?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "Cette page n’existe pas" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Retrouver mes billets" }),
  ).toHaveAttribute("href", "/billets");
  await page.getByRole("link", { name: "Voir les événements" }).click();
  await expect(
    page.getByRole("heading", { name: `Orga ${id}`, level: 1 }),
  ).toBeVisible();
});

// Frais de service payés par l'acheteur (docs/FRAIS_DE_SERVICE.md) : 0,49 € + 3 % du prix payé, plafonnés à 1,49 € par
// billet. Mollie est absent des parcours : le parcours s'arrête au bouton de paiement, dont le montant est vérifié
test("achat payant : ligne « Frais de service » et total frais compris avant de payer, dans le sélecteur puis le panier (RG-FEE-01, RG-FEE-06, RG-FEE-22)", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  // compte Mollie prêt simulé : un tarif payant peut être publié
  const orgId = sql(`select id from "Organization" where slug = '${slug}'`);
  sql(
    `insert into "MollieAccount" (id, "organizationId", "mollieOrganizationId", testmode, "profileId", "profileStatus", methods, "onboardingStatus", "canReceivePayments", "canReceiveSettlements", "refreshToken", scopes, "updatedAt") values ('ma_${id}', '${orgId}', 'org_e2e_${id}', true, 'pfl_e2e_${id}', 'verified', '{creditcard,bancontact}', 'COMPLETED', true, true, 'e2e', '{}', now())`,
  );
  await page.goto(appUrl(`/o/${slug}/events/new`));
  await page.getByLabel("Titre").fill(`Revue ${id}`);
  await page.getByLabel("Nom du lieu").fill("Flagey");
  await page.getByLabel("Ville").fill("Bruxelles");
  await page.getByLabel("Nom du tarif").fill("Parterre");
  await page.getByLabel(/^Prix/).fill("10");
  await page.getByRole("button", { name: "Créer le brouillon" }).click();
  await page.waitForURL(/\/events\/c[a-z0-9]{20,}$/);
  const eventUrl = page.url();
  // un deuxième tarif, assez cher pour atteindre le plafond des frais
  await page.goto(`${eventUrl}/tickets`);
  await page.getByRole("button", { name: "Nouveau tarif" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nom du tarif").fill("Loge");
  await dialog.getByLabel("Prix").fill("45");
  await dialog.getByRole("button", { name: "Créer le tarif" }).click();
  await expect(dialog).toHaveCount(0);
  await page.goto(eventUrl);
  await page.getByRole("button", { name: "Publier" }).click();
  await expect(
    page.getByRole("heading", { level: 1 }).locator(".."),
  ).toContainText("En vente");

  await page.goto(siteUrl(slug, `/revue-${id}`));
  const box = page.locator("#billets");
  const line = (label: string) =>
    box.getByRole("listitem").filter({ hasText: label });
  // le prix affiché du tarif reste celui du billet ; rien n'est choisi : pas de ligne de frais
  await expect(box.getByText(/^10(,00)?\s€$/).first()).toBeVisible();
  await expect(box.getByText("Frais de service")).toHaveCount(0);

  // un billet à 10 € : 0,49 € + 3 % = 0,79 €, total 10,79 €
  await box.getByRole("button", { name: "Un billet Parterre de plus" }).click();
  await expect(line("Frais de service")).toContainText(/0,79\s€/);
  await expect(box.getByText(/10,79\s€/)).toBeVisible();
  // deux billets à 10 € et un à 45 € (plafond de 1,49 €) : 0,79 € × 2 + 1,49 € = 3,07 €, total 68,07 €
  await box.getByRole("button", { name: "Un billet Parterre de plus" }).click();
  await box.getByRole("button", { name: "Un billet Loge de plus" }).click();
  await expect(line("Frais de service")).toContainText(/3,07\s€/);
  await expect(box.getByText(/68,07\s€/)).toBeVisible();

  // panier : mêmes frais, total frais compris, et le paiement porte sur ce total
  await box.getByRole("button", { name: "Continuer" }).click();
  await expect(
    box.getByText("Vos places sont réservées pendant"),
  ).toBeVisible();
  await expect(box.getByText("2 × Parterre")).toBeVisible();
  await expect(line("Frais de service")).toContainText(/3,07\s€/);
  await expect(line("Total")).toContainText(/68,07\s€/);
  await expect(
    box.getByText("Les frais de service ne sont pas remboursables."),
  ).toBeVisible();
  await expect(
    box.getByRole("button", { name: /^Payer 68,07\s€$/ }),
  ).toBeVisible();
  // la commande retenue : 65 € de billets pour l'organisateur, 3,07 € de frais de service en plus, aucune commission
  expect(
    sql(
      `select "totalMinor" || '|' || "serviceFeeMinor" || '|' || "applicationFeeMinor" from "Order" where "organizationId" = '${orgId}'`,
    ),
  ).toBe("6500|307|0");
});

test("« Vous organisez aussi ? » : une carte juste après l'achat, une ligne quand la page est rouverte, rien sans la mention d'Evoly (RG-BRD-08, RG-BRD-03)", async ({
  page,
  browser,
}) => {
  const { id, slug } = await organizer(page);
  await publishedFreeEvent(page, slug, `Trail ${id}`, 5);
  const buyer = await (await browser.newContext({ locale: "fr-FR" })).newPage();
  const email = `lea${id}@exemple.fr`;
  await buyFree(buyer, siteUrl(slug, `/trail-${id}`), "Fosse", 1, email);
  const start =
    "http://localhost:3000/start/?utm_source=billets&utm_medium=referral&utm_campaign=confirmation";

  // la carte vient après le billet, jamais avant
  const card = buyer.getByRole("complementary", {
    name: /^Vous organisez aussi/,
  });
  await expect(card).toContainText("Evoly est gratuit pour l’organisateur");
  await expect(
    card.getByRole("link", { name: "Créer ma billetterie" }),
  ).toHaveAttribute("href", start);
  const qr = buyer.getByRole("img", { name: /QR code du billet/ });
  expect((await card.boundingBox())!.y).toBeGreaterThan(
    (await qr.boundingBox())!.y,
  );
  // la mention du pied de page mène à l'accueil, avec sa propre étiquette
  const mention = buyer.getByRole("link", {
    name: "Billetterie propulsée par Evoly",
  });
  await expect(mention).toHaveAttribute(
    "href",
    "http://localhost:3000/?utm_source=billets&utm_medium=referral&utm_campaign=mention",
  );
  await expect(mention).not.toHaveAttribute("rel", /./);

  // la page rouverte une heure plus tard, depuis l'e-mail : une ligne
  sql(
    `update "Order" set "paidAt" = "paidAt" - interval '1 hour' where "buyerEmail" = '${email}'`,
  );
  await buyer.reload();
  const line = buyer.getByRole("link", { name: "Créez votre billetterie" });
  await expect(line).toHaveAttribute("href", start);
  await expect(card).toHaveCount(0);

  // l'organisateur retire la mention d'Evoly : ni la ligne, ni la mention
  sql(
    `insert into "OrganizationBrand" (id, "organizationId", "hideEvolyBranding", "updatedAt") select 'b_' || id, id, true, now() from "Organization" where slug = '${slug}'`,
  );
  await buyer.reload();
  await expect(
    buyer.getByRole("heading", { name: "C’est réservé" }),
  ).toBeVisible();
  await expect(line).toHaveCount(0);
  await expect(mention).toHaveCount(0);
});
