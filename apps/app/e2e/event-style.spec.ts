import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  buyFree,
  organizer,
  publishedFreeEvent,
  siteUrl,
  sql,
} from "./helpers";

/** Couleur des boutons et police des titres réellement appliquées à la page. */
const look = (page: Page) =>
  page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    return {
      button: root.getPropertyValue("--btn-primary-bg").trim().toUpperCase(),
      headline: root
        .getPropertyValue("--type-headline")
        .split(",")[0]!
        .replace(/"/g, "")
        .trim(),
    };
  });
const STYLE = { button: "#FF6A00", headline: "Young Serif" };

// Constaté le 17 novembre 2026 sur une organisation Partenaire qui n'avait jamais enregistré sa marque : le style propre à
// un événement (Apparence, « Personnaliser cet événement ») était ignoré, la billetterie restait aux couleurs d'Evoly.
// Il l'était aussi toujours sur l'adresse propre à l'événement et sur la page des billets.
test("style propre à un événement, sans marque enregistrée : sa page, son adresse propre et ses billets à ses couleurs et dans ses polices", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  const orgId = sql(`select id from "Organization" where slug = '${slug}'`);
  sql(
    `insert into "Subscription" (id, "organizationId", "planId", status, "updatedAt") values ('s_${orgId}', '${orgId}', 'partner', 'ACTIVE', now()) on conflict ("organizationId") do update set "planId" = 'partner', status = 'ACTIVE', "currentPeriodEnd" = null`,
  );
  const eventUrl = await publishedFreeEvent(page, slug, `Restaurant ${id}`, 10);
  const eventSlug = `restaurant-${id}`;
  expect(
    sql(
      `select count(*) from "OrganizationBrand" where "organizationId" = '${orgId}'`,
    ),
  ).toBe("0"); // marque jamais enregistrée

  // Apparence de l'événement : ses couleurs et sa police changées pour lui (le reste suit la marque)
  await page.goto(`${eventUrl}/appearance`);
  await page
    .getByRole("textbox", { name: "En-tête", exact: true })
    .fill("#000000");
  await page
    .getByRole("textbox", { name: "Boutons", exact: true })
    .fill("#FF6A00");
  await page.getByRole("combobox", { name: "Titres" }).click();
  await page.getByRole("option", { name: "Young Serif", exact: true }).click();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Modifications enregistrées.")).toBeVisible();
  expect(
    sql(
      `select concat_ws(' ', "colorStyle", "primaryColor", "accentColor", "headingFont", "bodyFont") from "Event" where slug = '${eventSlug}'`,
    ),
  ).toBe("evoly #000000 #FF6A00 young-serif stack-sans");

  // page de l'événement, à l'adresse de l'organisation
  await page.goto(siteUrl(slug, `/${eventSlug}`));
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    `Restaurant ${id}`,
  );
  expect(await look(page)).toEqual(STYLE);

  // adresse propre à l'événement (sous-domaine d'événement)
  sql(
    `update "Event" set subdomain = 'resto-${id}' where slug = '${eventSlug}'`,
  );
  await page.goto(siteUrl(`resto-${id}`));
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    `Restaurant ${id}`,
  );
  expect(await look(page)).toEqual(STYLE);

  // page des billets après la réservation
  await buyFree(
    page,
    siteUrl(slug, `/${eventSlug}`),
    "Fosse",
    1,
    `lea.${id}@exemple.be`,
  );
  expect(await look(page)).toEqual(STYLE);
});
