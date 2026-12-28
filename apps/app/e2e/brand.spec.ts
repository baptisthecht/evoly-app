import { expect, test } from "./fixtures";
import { ticketColors } from "../src/server/ticketDesign/colors";
import { appUrl, organizer, publishedFreeEvent, siteUrl, sql } from "./helpers";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR42mP8z8DwnwEIGBmgAhgYAAAAAP//AwBfDQX/AAAAAElFTkSuQmCC",
  "base64",
);

test("marque, sous-domaine d'événement, changement d'adresse et domaine personnalisé (section 9.19)", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  const eventUrl = await publishedFreeEvent(page, slug, `Soirée ${id}`, 20);
  const orgId = sql(`select id from "Organization" where slug = '${slug}'`);
  // formule unique (docs/FRAIS_DE_SERVICE.md) : marque et domaines sont ouverts à toute organisation, sans offre Pro

  // US-BRD-01 : logo et couleurs
  await page.goto(appUrl(`/o/${slug}/brand`));
  await page
    .getByTestId("logo-input")
    .setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG });
  await expect(
    page.getByRole("img", { name: "Logo de l’organisation" }),
  ).toBeVisible();
  // Apparence de la marque (maquette, « La personnalisation ») : la couleur de l'en-tête et celle des boutons
  // le champ de la valeur (« En-tête ») ; la pastille à côté s'appelle « Choisir la couleur : En-tête »
  await page
    .getByRole("textbox", { name: "En-tête", exact: true })
    .fill("#1B4D8C");
  await page
    .getByRole("textbox", { name: "Boutons", exact: true })
    .fill("#1B4D8C");
  // la barre « Enregistrer » suit l'écran : au téléphone, au-dessus des onglets, jamais dessous
  const save = page.getByRole("button", { name: "Enregistrer" });
  await expect
    .poll(() =>
      save.evaluate((button) => {
        window.scrollTo(0, 0);
        const { x, y, width, height } = button.getBoundingClientRect();
        return button.contains(
          document.elementFromPoint(x + width / 2, y + height / 2),
        );
      }),
    )
    .toBe(true);
  await save.click();
  await expect(page.getByText("Modifications enregistrées.")).toBeVisible();
  await page.goto(siteUrl(slug, `/soiree-${id}`));
  // le logo : dans la barre du haut sur ordinateur, sous le titre au téléphone
  await expect(
    page.locator("header img").filter({ visible: true }).first(),
  ).toBeVisible();
  // régler sa marque ne retire pas la mention Evoly (RG-BRD-03)
  await expect(page.getByText("Billetterie propulsée par Evoly")).toBeVisible();
  // la couleur de la marque teinte l'en-tête de la page de vente : un dégradé tiré d'elle, comme le billet (maquette,
  // « La personnalisation »), et elle colore les boutons
  const tint = ticketColors("#1B4D8C", null);
  expect(
    await page.locator("article > header").evaluate((el) => {
      const cs = getComputedStyle(el);
      return [
        cs.getPropertyValue("--head-from").trim(),
        cs.getPropertyValue("--head-to").trim(),
        cs.backgroundImage.includes("linear-gradient"),
      ];
    }),
  ).toEqual([tint.from, tint.to, true]);
  // (le bouton reste grisé tant que rien n'est choisi : on lit sa couleur réglée)
  expect(
    await page
      .getByRole("button", { name: "Continuer" })
      .evaluate((el) =>
        getComputedStyle(el)
          .getPropertyValue("--btn-primary-bg")
          .trim()
          .toLowerCase(),
      ),
  ).toBe("#1b4d8c");

  // US-BRD-02 : l'organisation retire elle-même la mention Evoly, dans « Page de l'organisation »
  await page.goto(appUrl(`/o/${slug}/brand?tab=page`));
  const mention = page.getByRole("switch", { name: /^Retirer la mention/ });
  await mention.check();
  // l'onglet a deux formulaires (l'événement mis en avant et la page) : celui de l'interrupteur
  const pageForm = page.locator("form").filter({ has: mention });
  await pageForm.getByRole("button", { name: "Enregistrer" }).click();
  await expect(pageForm.getByText("Modifications enregistrées.")).toBeVisible();
  await page.goto(siteUrl(slug, `/soiree-${id}`));
  await expect(page.getByRole("button", { name: "Continuer" })).toBeVisible();
  await expect(page.getByText("Billetterie propulsée par Evoly")).toHaveCount(
    0,
  );

  // US-BRD-05 : sous-domaine dédié à l'événement
  await page.goto(`${eventUrl}/diffusion`); // le sous-domaine de l'événement : Vente, Diffusion
  // refonte A3 : la rangée porte le même nom que son champ ; on vise le champ
  await page
    .getByRole("textbox", { name: "Sous-domaine de l’événement" })
    .fill(`soir-${id}`);
  await expect(page.getByText("Cette adresse est disponible.")).toBeVisible();
  await page
    .getByRole("button", { name: "Enregistrer le sous-domaine" })
    .click();
  await expect(
    page.getByText("Adresse active", { exact: false }),
  ).toBeVisible();
  await page.goto(siteUrl(`soir-${id}`));
  await expect(
    page.getByRole("heading", { name: `Soirée ${id}` }),
  ).toBeVisible();

  // RG-SDM-03 : l'ancienne adresse de l'organisation redirige vers la nouvelle
  await page.goto(appUrl(`/o/${slug}/brand?tab=domains`)); // adresse et domaines : onglet « Domaines »
  await page.getByLabel("Sous-domaine", { exact: true }).fill(`neuf-${id}`);
  await expect(
    page.getByText(`L’ancienne adresse orga-${id}.localhost:3001 redirigera`, {
      exact: false,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Changer d’adresse" }).click();
  await expect(page.getByText("Adresse modifiée.")).toBeVisible();
  await page.goto(siteUrl(slug, `/soiree-${id}`));
  await expect(page).toHaveURL(siteUrl(`neuf-${id}`, `/soiree-${id}`));

  // US-BRD-04 : domaine personnalisé (DNS vérifié ici directement en base)
  await page.goto(appUrl(`/o/${slug}/brand?tab=domains`)); // adresse et domaines : onglet « Domaines »
  await page
    .getByLabel("Domaine", { exact: true })
    .fill(`billetterie-${id}.test`);
  await page.getByRole("button", { name: "Ajouter le domaine" }).click();
  await expect(page.getByText("En attente du DNS")).toBeVisible();
  await expect(page.getByText("domains.localhost").first()).toBeVisible();
  sql(
    `update "CustomDomain" set status = 'ACTIVE', "verifiedAt" = now() where domain = 'billetterie-${id}.test'`,
  );
  await page.goto(`http://billetterie-${id}.test:3001/`);
  await expect(
    page.getByRole("heading", { name: `Soirée ${id}` }),
  ).toBeVisible(); // titre de la carte (l'affiche dessinée le répète en décor)
  await page.goto(`http://billetterie-${id}.test:3001/soiree-${id}`);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    `http://billetterie-${id}.test:3001/soiree-${id}`,
  );
  // la mention remise : sur le domaine de l'organisateur, son lien ne vaut pas recommandation (docs/SEO.md)
  sql(
    `update "OrganizationBrand" set "hideEvolyBranding" = false where "organizationId" = '${orgId}'`,
  );
  await page.reload();
  await expect(
    page.getByRole("link", { name: "Billetterie propulsée par Evoly" }),
  ).toHaveAttribute("rel", "nofollow");

  // RG-CDM-04 et RG-DOM-05 : avant le 13 décembre 2026, un retour en Free désactivait le domaine et le sous-domaine
  // de l'événement. Formule unique : un ancien abonnement Pro terminé ne retire plus rien
  sql(
    `insert into "Subscription" (id, "organizationId", "planId", status, "currentPeriodEnd", "updatedAt") values ('s_${orgId}', '${orgId}', 'pro', 'CANCELED', now() - interval '1 day', now()) on conflict ("organizationId") do update set "planId" = 'pro', status = 'CANCELED', "currentPeriodEnd" = now() - interval '1 day'`,
  );
  await page.goto(`http://billetterie-${id}.test:3001/`);
  await expect(
    page.getByRole("heading", { name: "Cette adresse n’est pas active" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: `Soirée ${id}` }),
  ).toBeVisible();
  await page.goto(siteUrl(`soir-${id}`));
  await expect(page).toHaveURL(new RegExp(`^http://soir-${id}\\.`));
  await expect(
    page.getByRole("heading", { name: `Soirée ${id}` }),
  ).toBeVisible();
});
