import { expect, test } from "./fixtures";
import { appUrl, organizer, siteUrl } from "./helpers";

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
