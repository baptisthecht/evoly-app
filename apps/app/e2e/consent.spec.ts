import { expect, test, type Page } from "./fixtures";
import { appUrl, organizer, siteUrl } from "./helpers";

// bandeau des cookies (RG-RGPD-04), le même sur evoly.me et dans l'application : une carte qui flotte au bas de l'écran.
// Les autres parcours arrivent avec un choix déjà fait (fixtures.ts) ; ceux-ci y répondent
test.use({ consentChosen: false });

const SITE = "http://localhost:3000"; // le site des parcours (playwright.config.ts)
const question = (page: Page) =>
  page.getByRole("region", {
    name: "Des cookies d’audience et de publicité ?",
  });
const detail = (page: Page) =>
  page.getByRole("region", { name: "Vos cookies" });
const card = (page: Page) => page.locator("section.ck");
/** Un appui dans la demi-seconde qui suit son apparition visait la page : le bandeau n'en tient pas compte. */
const settled = (page: Page) => page.waitForTimeout(600);
const saved = async (page: Page) => {
  const c = (await page.context().cookies()).find(
    (x) => x.name === "evoly_consent",
  );
  return c ? JSON.parse(decodeURIComponent(c.value)) : null;
};

test("la carte ne bloque rien et reste jusqu'à la réponse ; refuser en un geste vaut dans l'application et sur le site, où le choix se change", async ({
  page,
}) => {
  await page.goto("/login");
  await expect(question(page)).toBeVisible();
  // la page reste vivante : on y écrit, on la parcourt jusqu'au bout, et la carte reste là
  await page.getByLabel("Adresse e-mail").fill("camille@exemple.be");
  await page.getByRole("link", { name: "Créer mon compte" }).click();
  await page.waitForURL(/\/register/);
  await expect(question(page)).toBeVisible();
  await page.getByLabel("Votre nom").fill("Camille Dupont");
  expect(await saved(page)).toBeNull(); // rien de gardé sans réponse
  await settled(page);
  await question(page).getByRole("button", { name: "Refuser" }).click();
  await expect(card(page)).toHaveCount(0);
  expect(await saved(page)).toMatchObject({
    v: 2,
    analytics: false,
    ads: false,
  });
  await expect(page.getByLabel("Votre nom")).toHaveValue("Camille Dupont");

  // evoly.me connaît ce choix : pas de bandeau ; « Gérer les cookies » le change, en deux gestes
  await page.goto(`${SITE}/start/`);
  await expect(page.locator("h1").first()).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Gérer les cookies" }).click();
  await expect(detail(page)).toBeVisible();
  await expect(detail(page).getByRole("switch", { checked: true })).toHaveCount(
    0,
  );
  await settled(page);
  await detail(page).getByRole("button", { name: "Tout accepter" }).click();
  await expect(card(page)).toHaveCount(0);
  expect(await saved(page)).toMatchObject({ analytics: true, ads: true });

  // et l'application le connaît à son tour
  await page.goto("/login");
  await expect(page.getByLabel("Adresse e-mail")).toBeVisible();
  await expect(card(page)).toHaveCount(0);
});

test("sans répondre, tout reste possible jusqu'à l'espace organisateur ; « Gérer les cookies » y est ; jamais de bandeau pour les acheteurs ni au contrôle des entrées", async ({
  page,
  browser,
}, testInfo) => {
  // compte, adresse confirmée, organisation : la carte est là tout du long et ne cache aucun bouton
  const { id, slug } = await organizer(page);
  await expect(question(page)).toBeVisible();
  if (testInfo.project.name === "mobile") {
    // au-dessus de la barre d'onglets, qui reste à portée
    const bar = page.getByRole("navigation", {
      name: "Navigation de l’organisation",
    });
    await settled(page); // elle est montée du bord
    const tabs = (await bar.boundingBox())!;
    const box = (await question(page).boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(tabs.y);
    await bar.getByRole("link", { name: "Événements" }).click();
    await page.waitForURL(/\/events$/);
    await expect(question(page)).toBeVisible();
    await bar.getByRole("button", { name: "Plus" }).click();
  } else
    await page.getByRole("button", { name: new RegExp(`Orga ${id}`) }).click();
  await page
    .getByRole("button", { name: "Gérer les cookies" })
    .filter({ visible: true })
    .click();
  await expect(detail(page).getByText("Vos cookies")).toBeFocused();
  await settled(page);
  await detail(page).getByRole("switch", { name: "Mesure d’audience" }).click();
  await detail(page)
    .getByRole("button", { name: "Enregistrer mes choix" })
    .click();
  await expect(card(page)).toHaveCount(0);
  expect(await saved(page)).toMatchObject({ analytics: true, ads: false });

  const buyer = await browser.newContext();
  const visit = await buyer.newPage();
  for (const url of [siteUrl(slug), appUrl("/scanner")]) {
    await visit.goto(url);
    await expect(visit.locator("body")).not.toBeEmpty();
    await visit.waitForLoadState("networkidle");
    await expect(card(visit)).toHaveCount(0);
  }
  expect(await saved(visit)).toBeNull();
  await buyer.close();
});
