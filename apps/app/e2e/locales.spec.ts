import { expect, test } from "./fixtures";
import { organizer, publishedFreeEvent, siteUrl } from "./helpers";

test("acheteur espagnol : page d'événement, commande et confirmation en espagnol, d'après la langue du navigateur", async ({
  page,
  browser,
}) => {
  const { id, slug } = await organizer(page);
  await publishedFreeEvent(page, slug, `Fiesta ${id}`, 20);
  const ctx = await browser.newContext({ locale: "es-ES" });
  const guest = await ctx.newPage();
  await guest.goto(siteUrl(slug, `/fiesta-${id}`));
  await expect(guest.locator("html")).toHaveAttribute("lang", "es");
  const tickets = guest.locator("#billets");
  await expect(
    tickets.getByRole("heading", { name: "Entradas" }),
  ).toBeVisible();
  await tickets
    .getByRole("button", { name: /^Una entrada .+ más$/ })
    .first()
    .click();
  await tickets.getByRole("button", { name: "Continuar" }).click();
  await expect(tickets.getByLabel("Dirección de e-mail")).toBeVisible({
    timeout: 20_000,
  }); // réservation côté serveur : plus lente sous charge
  await tickets.getByLabel("Nombre", { exact: true }).fill("Ana");
  await tickets.getByLabel("Apellidos").fill("García");
  await tickets.getByLabel("Dirección de e-mail").fill(`ana.${id}@ejemplo.es`);
  await tickets.getByRole("button", { name: "Confirmar mi reserva" }).click();
  // page des billets, juste après l'achat : elle aussi en espagnol
  await guest.waitForURL(/\/billets\/[A-Za-z0-9_-]{43}$/);
  // le titre de la page des billets (maquette : « C’est réservé »)
  await expect(
    guest.getByRole("heading", { level: 1, name: "Reservado" }),
  ).toBeVisible();
  await expect(
    guest.getByRole("img", { name: /^Código QR de la entrada / }),
  ).toHaveCount(1);
  await ctx.close();
});

test("organisateur allemand : inscription en allemand, d'après la langue du navigateur", async ({
  browser,
}) => {
  const ctx = await browser.newContext({ locale: "de-DE" });
  const page = await ctx.newPage();
  await page.goto("/register");
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect(
    page.getByRole("heading", { name: "Konto erstellen" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Mein Konto erstellen" }),
  ).toBeVisible();
  await ctx.close();
});
