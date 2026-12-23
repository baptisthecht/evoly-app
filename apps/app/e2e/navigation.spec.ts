import { expect, test, type Locator } from "./fixtures";
import { appUrl, organizer, publishedFreeEvent } from "./helpers";

/**
 * Une couleur du thème, telle que le navigateur la calcule dans un élément : la barre latérale porte les couleurs de
 * la nuit, ses rôles (--surface-2, --ink) n'y ont pas la valeur de la page.
 */
const colorIn = (scope: Locator, value: string) =>
  scope.evaluate((el, v) => {
    const d = document.createElement("div");
    d.style.color = v;
    el.appendChild(d);
    const c = getComputedStyle(d).color;
    d.remove();
    return c;
  }, value);

test("barre latérale (nouvelle charte) : page active sur le gris de la nuit en graisse 600, autres pages en gris sans fond, texte à l'encre au survol", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "la barre latérale est visible sur ordinateur ; sur téléphone, elle est dans le menu",
  );
  const { slug } = await organizer(page);
  await page.goto(appUrl(`/o/${slug}`));
  const nav = page.getByRole("navigation", { name: "Navigation principale" });
  // maquette UIUX/appli-charte (« .side-g a ») : la page active sur --surface-2, à l'encre, en graisse 600 ; les autres
  // en --ink-soft, sans fond ; au survol, seul le texte passe à l'encre (aucun fond)
  const home = nav.getByRole("link", { name: "Accueil" });
  await expect(home).toHaveAttribute("aria-current", "page");
  await expect(home).toHaveCSS(
    "background-color",
    await colorIn(nav, "var(--surface-2)"),
  );
  await expect(home).toHaveCSS("font-weight", "600");
  const finances = nav.getByRole("link", { name: "Finances" });
  await expect(finances).not.toHaveAttribute("aria-current", "page");
  await expect(finances).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(finances).toHaveCSS(
    "color",
    await colorIn(nav, "var(--ink-soft)"),
  );
  await finances.hover();
  await expect(finances).toHaveCSS("color", await colorIn(nav, "var(--ink)"));
  await expect(finances).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});

test("événement : la barre de l'organisation reste, sept parties en onglets, toutes les pages de la partie ouverte, retour", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "la barre latérale est visible sur ordinateur",
  );
  const { id, slug } = await organizer(page);
  const eventUrl = await publishedFreeEvent(page, slug, `Soirée ${id}`, 10);
  await page.goto(eventUrl);
  const main = page.getByRole("navigation", { name: "Navigation principale" });
  await expect(main.getByRole("link", { name: "Événements" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const tabs = page.getByRole("navigation", {
    name: "Sections de l’événement",
  });
  await expect(tabs.getByRole("link")).toHaveText([
    "Vue d’ensemble",
    "Billetterie",
    "Participants",
    "Apparence",
    "Vente",
    "Jour J",
    "Réglages",
  ]);
  await expect(
    tabs.getByRole("link", { name: "Vue d’ensemble" }),
  ).toHaveAttribute("aria-current", "page");
  await tabs.getByRole("link", { name: "Billetterie" }).click();
  await expect(page).toHaveURL(/\/tickets$/);
  const pages = page.getByRole("navigation", { name: "Pages de la section" });
  await expect(pages.getByRole("link", { name: "Tarifs" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(tabs.getByRole("link", { name: "Billetterie" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  // toutes les fonctionnalités affichées directement, sans menu à déplier
  await expect(pages.getByRole("link")).toHaveText([
    "Tarifs",
    "Billets offerts",
    "Questions",
    "Options",
    "Tables",
    "Plan de salle",
  ]);
  await pages.getByRole("link", { name: "Options", exact: true }).click();
  await expect(page).toHaveURL(/\/options$/);
  await expect(
    pages.getByRole("link", { name: "Options", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await main.getByRole("link", { name: "Événements" }).click();
  await expect(page).toHaveURL(new RegExp(`/o/${slug}/events$`));
  await expect(
    page.getByRole("navigation", { name: "Sections de l’événement" }),
  ).toHaveCount(0);
});

test("téléphone : la barre d'onglets de l'organisation, la même dans un événement, et ses parties en haut", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "mobile",
    "la barre d'onglets remplace la barre latérale sur téléphone",
  );
  const { id, slug } = await organizer(page);
  const eventUrl = await publishedFreeEvent(page, slug, `Soirée ${id}`, 10);
  await page.goto(appUrl(`/o/${slug}`));
  // barre d'onglets du téléphone (maquette « Sur téléphone ») : les onglets de l'organisation, les mêmes dans un
  // événement ; les parties de l'événement sont en haut, dans ses onglets
  const bar = page.getByRole("navigation", {
    name: "Navigation de l’organisation",
  });
  await expect(bar.getByRole("link", { name: "Finances" })).toBeVisible();
  await page.goto(eventUrl);
  await expect(bar.getByRole("link", { name: "Événements" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const tabs = page.getByRole("navigation", {
    name: "Sections de l’événement",
  });
  await tabs.getByRole("link", { name: "Participants" }).click();
  await expect(page).toHaveURL(/\/orders$/);
  await page.goto(eventUrl);
  await tabs.getByRole("link", { name: "Billetterie" }).click();
  await expect(page).toHaveURL(/\/tickets$/);
  await expect(
    page
      .getByRole("navigation", { name: "Pages de la section" })
      .getByRole("link", { name: "Tarifs" }),
  ).toBeVisible();
});

test("l'application partagée sur Facebook : le lien mène au site, et son aperçu montre Evoly (RG-AUTH-14)", async ({
  page,
  request,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "un seul format suffit");
  for (const chemin of ["/", "/login"]) {
    const res = await request.get(appUrl(chemin), {
      headers: { referer: "https://l.facebook.com/" },
      maxRedirects: 0,
    });
    expect(res.status()).toBe(307);
    expect(res.headers().location).toMatch(
      /^http:\/\/localhost:3000\/([a-z]{2}\/)?\?utm_source=facebook/,
    );
  }
  // le robot qui prépare l'aperçu n'a pas de provenance : il lit la page de connexion
  await page.goto(appUrl("/login"));
  await expect(page.getByRole("heading", { name: "Connexion" })).toBeVisible();
  const image = await page
    .locator('meta[property="og:image"]')
    .getAttribute("content");
  // l'empreinte des images dans l'adresse : une image changée est relue par les réseaux
  expect(image).toMatch(/\/partage\/fr\.jpg\?v=[0-9a-f]{10}$/);
  expect((await request.get(image!)).status()).toBe(200);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    /gratuite/,
  );
});
