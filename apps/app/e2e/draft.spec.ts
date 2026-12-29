import { expect, test } from "./fixtures";
import { organizer, sql } from "./helpers";

test.describe.configure({ mode: "serial" });
// la question des cookies attend sa réponse pendant tout le parcours : sa carte ne cache ni « Aperçu », ni « Publier », ni
// « Enregistrer » (RG-RGPD-04)
test.use({ consentChosen: false });

test("un brouillon ne se perd pas de vue : de l'accueil à la page en ligne, puis sa personnalisation (RG-EVT-13, RG-EVT-15)", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  const title = `Loto des Rois ${id}`;
  await page.goto(`/o/${slug}/events/new`);
  await page.getByLabel("Titre").fill(title);
  await page.getByLabel("Nom du lieu").fill("La Madeleine");
  await page.getByLabel("Ville").fill("Bruxelles");
  await page.getByLabel("Nom du tarif").fill("Entrée");
  await page.getByLabel(/^Prix/).fill("0");
  await page.getByRole("button", { name: "Créer le brouillon" }).click();
  await page.waitForURL(/\/events\/c[a-z0-9]{20,}$/);
  const eventUrl = page.url();
  // le seul « Publier » à l'écran : dans l'en-tête ou la page sur ordinateur, au-dessus des onglets au téléphone
  const publish = page
    .getByRole("button", { name: "Publier" })
    .filter({ visible: true });
  const preview = page
    .getByRole("link", { name: "Aperçu" })
    .filter({ visible: true });

  // l'accueil commence par le brouillon : jamais « Aucun événement pour l'instant »
  await page.goto(`/o/${slug}`);
  await expect(
    page.getByText("Personne ne peut encore voir sa page."),
  ).toBeVisible();
  await expect(page.getByText(/^Aucun événement/)).toHaveCount(0);
  await expect(publish).toHaveCount(1);

  // « Aperçu » et « Publier » restent sous les yeux sur chacune de ses pages, sans défiler ; une date de mise en ligne
  // déjà passée n'y change rien
  sql(
    `update "Event" set "publishAt" = (now() at time zone 'UTC') - interval '1 day' where title = '${title}'`,
  );
  for (const part of ["", "/tickets", "/appearance", "/launch", "/settings"]) {
    await page.goto(`${eventUrl}${part}`);
    await expect(publish, part).toHaveCount(1);
    await expect(publish, part).toBeInViewport();
    await expect(preview, part).toHaveCount(1);
    await expect(preview, part).toBeInViewport();
  }

  // dans les réglages : « Publier » juste après avoir tapé enregistre d'abord la saisie
  await page.getByLabel("Description courte").fill("Un lot par table.");
  await publish.click();
  await expect(
    page.getByRole("heading", { name: "Prochaines étapes" }),
  ).toBeVisible();
  await expect(page).toHaveURL(eventUrl);
  await expect(publish).toHaveCount(0);
  // rien de vendu : l'encart du rythme ne le nomme qu'une fois, au téléphone aussi
  await expect(
    page
      .getByText("Rythme des ventes", { exact: true })
      .filter({ visible: true }),
  ).toHaveCount(1);
  expect(
    sql(
      `select status || '|' || summary from "Event" where title = '${title}'`,
    ),
  ).toBe("PUBLISHED|Un lot par table.");

  // en ligne, l'étape suivante est la personnalisation ; une couleur choisie, puis le lien à partager prend sa place
  await page.getByRole("link", { name: "Personnaliser" }).click();
  await page.waitForURL(`${eventUrl}/appearance`);
  sql(`update "Event" set "primaryColor" = '#1f4bff' where title = '${title}'`);
  await page.goto(eventUrl);
  await expect(
    page.getByRole("heading", { name: "Prochaines étapes" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Personnaliser" })).toHaveCount(
    0,
  );
  await expect(
    page
      .getByRole("button", { name: "Copier le lien" })
      .filter({ visible: true }),
  ).toHaveCount(1);
});

test("« Publier » refusé : tout ce qui manque se lit d'un coup, et chaque lien mène au bon champ (RG-EVT-13, RG-EVT-14, RG-ONB-06)", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  const title = `Souper du cercle ${id}`;
  await page.goto(`/o/${slug}/events/new`);
  await page.getByLabel("Titre").fill(title);
  await page.getByLabel("Nom du lieu").fill("La Madeleine");
  await page.getByLabel("Nom du tarif").fill("Entrée");
  await page.getByLabel(/^Prix/).fill("0");
  await page.getByRole("button", { name: "Créer le brouillon" }).click();
  await page.waitForURL(/\/events\/c[a-z0-9]{20,}$/);
  const eventUrl = page.url();
  // ce que la création rapide laisse à plus tard : le nom de l'organisation, l'heure (minuit en attendant) et le lieu
  sql(`update "Organization" set "namePending" = true where slug = '${slug}'`);
  sql(
    `update "Event" set "placePending" = true, "locationName" = null, "startTimePending" = true, "startsAt" = date_trunc('day', "startsAt" at time zone 'UTC' at time zone "timezone") at time zone "timezone" at time zone 'UTC' where title = '${title}'`,
  );
  const publish = page
    .getByRole("button", { name: "Publier" })
    .filter({ visible: true });
  const refused = page
    .getByRole("alert")
    .filter({ hasText: "avant de publier", visible: true });
  const missing = refused.getByRole("link");
  for (const part of ["", "/tickets", "/launch"]) {
    await page.goto(`${eventUrl}${part}`);
    await publish.click();
    await expect(missing, part).toHaveText([
      "Donner le nom",
      "Choisir l’heure",
      "Choisir le lieu",
    ]);
    await expect(refused, part).toBeInViewport();
  }
  expect(sql(`select status from "Event" where title = '${title}'`)).toBe(
    "DRAFT",
  );

  // l'heure, puis « Lieu » ouvert aussitôt : l'heure s'enregistre, et le lieu tapé ensuite ne la remet pas à minuit
  await missing.filter({ hasText: "Choisir l’heure" }).click();
  await page.waitForURL(`${eventUrl}/settings#startsAtLocal`);
  const start = page.locator("#startsAtLocal");
  await expect(start).toBeInViewport();
  await start.fill(`${(await start.inputValue()).slice(0, 10)}T20:00`);
  await page.getByRole("link", { name: "Lieu", exact: true }).click();
  await page.waitForURL(`${eventUrl}/settings/venue`);
  await page.getByLabel("Nom du lieu").fill("Halle aux draps");
  await publish.click();
  await expect(missing).toHaveText(["Donner le nom"]);
  await expect(page.getByText(/^Un autre membre/)).toHaveCount(0);

  // le nom provisoire ne passe pas pour déjà donné ; tapé, « Enregistrer » est sous les yeux
  await missing.click();
  await page.waitForURL(`**/o/${slug}/settings`);
  const name = page.getByLabel("Nom", { exact: true });
  await expect(name).toHaveValue("");
  await name.fill(`Cercle ${id}`);
  const save = page
    .getByRole("button", { name: "Enregistrer" })
    .filter({ visible: true });
  await expect(save).toBeInViewport();
  await save.click();
  await expect(page.getByText("Paramètres enregistrés.")).toBeInViewport();

  await page.goto(eventUrl);
  await publish.click();
  await expect(
    page.getByRole("heading", { name: "Prochaines étapes" }),
  ).toBeVisible();
  expect(
    sql(
      `select e.status || '|' || to_char(e."startsAt" at time zone 'UTC' at time zone e."timezone", 'HH24:MI') || '|' || e."locationName" || '|' || o.name from "Event" e join "Organization" o on o.id = e."organizationId" where e.title = '${title}'`,
    ),
  ).toBe(`PUBLISHED|20:00|Halle aux draps|Cercle ${id}`);
});

test("le lien d'aperçu d'un brouillon ouvre sa page à qui l'a, sans achat, jusqu'à ce qu'on le désactive (RG-EVT-03)", async ({
  page,
  browser,
}) => {
  const { id, slug } = await organizer(page);
  const title = `Avant-première ${id}`;
  await page.goto(`/o/${slug}/events/new`);
  await page.getByLabel("Titre").fill(title);
  await page.getByLabel("Nom du lieu").fill("La Madeleine");
  await page.getByLabel("Ville").fill("Bruxelles");
  await page.getByLabel("Nom du tarif").fill("Entrée");
  await page.getByLabel(/^Prix/).fill("0");
  await page.getByRole("button", { name: "Créer le brouillon" }).click();
  await page.waitForURL(/\/events\/c[a-z0-9]{20,}$/);
  await page.goto(`${page.url()}/launch`);
  const create = page.getByRole("button", { name: "Créer un lien d’aperçu" });
  await create.click();
  const field = page.getByRole("textbox", { name: "Lien d’aperçu" });
  const link = await field.inputValue();

  // une personne sans compte, avec le lien : la page complète, sous un bandeau qui dit qu'elle n'est pas publiée
  const visitor = await (
    await browser.newContext({ locale: "fr-BE" })
  ).newPage();
  expect((await visitor.goto(link))?.status()).toBe(200);
  await expect(
    visitor
      .getByRole("status")
      .filter({ hasText: "cette page n’est pas encore publiée" }),
  ).toBeVisible();
  await expect(
    visitor.getByRole("heading", { name: title, level: 1 }),
  ).toBeVisible();
  await expect(visitor.getByText("Entrée", { exact: true })).toBeVisible();
  // « Modifier » n'est que dans l'aperçu de l'espace organisateur
  await expect(visitor.getByRole("link", { name: /^Modifier/ })).toHaveCount(0);
  await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );

  // sans le jeton : introuvable
  const bare = (url: string) => url.split("?")[0]!;
  expect((await visitor.goto(bare(link)))?.status()).toBe(404);

  // sur la propre adresse de l'événement (création rapide, RG-ONB-05), de même
  const own = `avant-premiere-${id}`;
  sql(`update "Event" set subdomain = '${own}' where title = '${title}'`);
  await page.reload();
  const ownLink = await field.inputValue();
  expect(ownLink).toContain(`//${own}.`);
  expect((await visitor.goto(ownLink))?.status()).toBe(200);
  await expect(
    visitor.getByRole("heading", { name: title, level: 1 }),
  ).toBeVisible();
  expect((await visitor.goto(bare(ownLink)))?.status()).toBe(404);

  // le lien désactivé n'ouvre plus rien
  await page.getByRole("button", { name: "Désactiver le lien" }).click();
  await expect(create).toBeVisible();
  expect((await visitor.goto(ownLink))?.status()).toBe(404);
});
