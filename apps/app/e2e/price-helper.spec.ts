import { expect, test } from "./fixtures";
import { organizer } from "./helpers";

// avant le 13 décembre 2026 : aide au prix (« Vous percevez », prix ronds, estimation des frais). Evoly est gratuit pour
// l'organisateur : ses pages sont au prix du billet (RG-FEE-21, docs/FRAIS_DE_SERVICE.md)
test("prix d'un tarif : un seul champ, le prix du billet, sans montant perçu ni prix ronds (RG-FEE-21)", async ({
  page,
}) => {
  const { slug } = await organizer(page);
  await page.goto(`/o/${slug}/events/new`);
  const price = page.locator("#ticketPrice");
  await price.fill("20");
  await expect(price).toHaveValue("20");
  // un seul champ de montant dans le bloc du tarif : le prix
  const block = price.locator("xpath=ancestor::fieldset");
  await expect(block.locator('input[inputmode="decimal"]')).toHaveCount(1);
  await expect(page.getByLabel("Vous percevez")).toHaveCount(0);
  await expect(page.getByText(/vous percevez/i)).toHaveCount(0);
  await expect(page.getByText(/commission|frais/i)).toHaveCount(0);
  if (process.env.PRICE_SHOT)
    await block.screenshot({ path: process.env.PRICE_SHOT });

  // même chose dans la fenêtre d'un tarif, « Plus d'options » comprises
  await page.getByLabel("Titre").fill("Concert");
  await page.getByLabel("Nom du lieu").fill("La Madeleine");
  await page.getByLabel("Nom du tarif").fill("Fosse");
  await page.getByRole("button", { name: "Créer le brouillon" }).click();
  await page.waitForURL(/\/events\/c[a-z0-9]{20,}$/);
  await page.goto(`${page.url()}/tickets`);
  await page.getByRole("button", { name: "Nouveau tarif" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nom du tarif").fill("VIP");
  await dialog.getByLabel("Prix").fill("45");
  await dialog.getByRole("button", { name: "Plus d’options" }).click();
  await expect(dialog.getByText(/vous percevez/i)).toHaveCount(0);
  await expect(dialog.getByText(/commission/i)).toHaveCount(0);
});
