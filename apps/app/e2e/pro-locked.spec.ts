import { expect, test } from "./fixtures";
import { appUrl, organizer, publishedFreeEvent } from "./helpers";

// avant le 13 décembre 2026 : les fonctions Pro restaient visibles, grisées, avec l'accès à l'abonnement. Formule
// unique (docs/FRAIS_DE_SERVICE.md) : elles s'ouvrent pour toute organisation, sans offre à prendre
test("formule unique : les fonctions autrefois réservées au Pro s'ouvrent sans abonnement, sans écran grisé", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  const eventUrl = await publishedFreeEvent(page, slug, `Concert ${id}`, 20);
  const noUpsell = async () => {
    await expect(page.getByRole("link", { name: "Passer en Pro" })).toHaveCount(
      0,
    );
    await expect(page.locator(`a[href="/o/${slug}/billing"]`)).toHaveCount(0);
    await expect(page.locator('section[aria-labelledby^="pro-"]')).toHaveCount(
      0,
    ); // l'ancien encart grisé
  };

  // plan de salle : l'éditeur, avec ses modèles
  await page.goto(`${eventUrl}/seating`);
  await expect(page.getByText("Choisissez un modèle")).toBeVisible();
  await noUpsell();

  // e-mails de l'événement : les e-mails marketing automatiques se règlent
  await page.goto(`${eventUrl}/emails`);
  await expect(
    page
      .getByRole("region", { name: "Remerciement après l’événement" })
      .getByLabel("Activer : Remerciement après l’événement"),
  ).toBeEnabled();
  await noUpsell();

  // options, tables, ambassadeurs, apparence, boutique : la page, pas l'encart
  for (const url of [
    `${eventUrl}/options`,
    `${eventUrl}/tables`,
    `${eventUrl}/ambassadors`,
    `${eventUrl}/appearance`,
    appUrl(`/o/${slug}/shop`),
  ]) {
    const res = await page.goto(url);
    expect(res?.status()).toBe(200);
    await noUpsell();
  }
});
