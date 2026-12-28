import { expect, test } from "./fixtures";
import {
  appUrl,
  buyFree,
  organizer,
  publishedFreeEvent,
  siteUrl,
} from "./helpers";

test("paramètres de l'organisation, puis suppression avec double confirmation (section 9.3)", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  await page.goto(appUrl(`/o/${slug}/settings`));
  await page.getByLabel("Raison sociale").fill(`Orga ${id} SARL`);
  await page.getByLabel("E-mail de contact").fill(`contact.${id}@exemple.be`);
  await page.getByLabel("Numéro de TVA").fill("12 345 678 901");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByText("Paramètres enregistrés.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Numéro de TVA")).toHaveValue("FR12345678901");
  await expect(page.getByLabel("Raison sociale")).toHaveValue(
    `Orga ${id} SARL`,
  );

  // RG-ORG-06 : double confirmation
  await page.goto(page.url().split("?")[0] + "?tab=advanced"); // supprimer l'organisation : Paramètres, Avancé
  await page
    .getByLabel("Je comprends que la suppression est définitive", {
      exact: false,
    })
    .check();
  await page.getByLabel(/Pour confirmer, saisissez le nom/).fill("mauvais nom");
  await page.getByRole("button", { name: "Supprimer définitivement" }).click();
  await expect(
    page.getByText("Le nom saisi ne correspond pas à celui de l’organisation."),
  ).toBeVisible();
  await page.getByLabel(/Pour confirmer, saisissez le nom/).fill(`Orga ${id}`);
  await page.getByRole("button", { name: "Supprimer définitivement" }).click();
  await page.waitForURL(/\/onboarding/);
  expect((await page.goto(siteUrl(slug)))?.status()).toBe(404);
  expect((await page.goto(appUrl(`/o/${slug}`)))?.status()).toBe(404);
});

test("numéro de licence de spectacle : refusé s'il n'en a pas la forme, puis écrit en bas des pages, avec celui du producteur invité (RG-ORG-09, RG-EVT-17)", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  await page.goto(appUrl(`/o/${slug}/settings`));
  const licence = page.getByLabel("Numéro de licence de spectacle");
  const save = page.getByRole("button", { name: "Enregistrer", exact: true });
  await licence.fill("0001234567"); // le numéro du dossier
  await save.click();
  await expect(page.getByText(/^Numéro de licence invalide/)).toBeVisible();
  await licence.fill("n° 2 - 123456");
  await save.click();
  await expect(page.getByText("Paramètres enregistrés.")).toBeVisible();
  await expect(licence).toHaveValue("2-123456"); // mis au propre, sans recharger la page
  const foot = page.getByRole("contentinfo");
  await page.goto(siteUrl(slug));
  await expect(foot).toContainText("N° de licence 2-123456");

  const eventUrl = await publishedFreeEvent(page, slug, `Valise ${id}`, 20);
  await page.goto(`${eventUrl}/settings`);
  await page.getByLabel("Numéro de licence du producteur").fill("2-654321");
  await expect(
    page.getByRole("status").filter({ hasText: "Enregistré" }),
  ).toBeVisible();
  await buyFree(
    page,
    siteUrl(slug, `/valise-${id}`),
    "Fosse",
    1,
    `licence.${id}@exemple.be`,
  );
  await expect(foot).toContainText("N° de licence 2-123456, 2-654321");
  await page.goto(siteUrl(slug, `/valise-${id}`));
  await expect(foot).toContainText("N° de licence 2-123456, 2-654321");
});
