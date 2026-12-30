import type { Page } from "@playwright/test";
import { appUrl, organizer, publishedFreeEvent, siteUrl } from "./helpers";
import { expect, test } from "./fixtures";

// CDC 7.5 : une page de vente s'affiche en moins de 2,5 s sur un réseau mobile moyen. Le 30 décembre 2026, elle
// envoyait les textes des 7 langues : 480 Ko de code et 60 Ko de page pour rien, et ses boutons se faisaient attendre.
/** Ko reçus par le navigateur, compressés comme en production : la page elle-même et le code d'Evoly. */
async function weigh(page: Page, url: string) {
  const sizes: Promise<{ code: boolean; ko: number }>[] = [];
  page.on("requestfinished", (request) => {
    const code = /\/_next\/static\/.+\.js$/.test(request.url());
    if (code || request.url() === url)
      sizes.push(
        request.sizes().then((s) => ({ code, ko: s.responseBodySize / 1000 })),
      );
  });
  await page.goto(url, { waitUntil: "networkidle" });
  const received = await Promise.all(sizes);
  const sum = (code: boolean) =>
    received.filter((r) => r.code === code).reduce((n, r) => n + r.ko, 0);
  return { page: sum(false), code: sum(true) };
}

test("poids d'une page de vente et de la connexion", async ({
  page,
  browser,
  isMobile,
}) => {
  test.skip(!isMobile, "le même poids sur ordinateur");
  const { id, slug } = await organizer(page);
  await publishedFreeEvent(page, slug, `Festival ${id}`, 30);
  const visitor = await (await browser.newContext()).newPage();
  const sale = await weigh(visitor, siteUrl(slug, `/festival-${id}`));
  expect(sale.page, "page de vente").toBeLessThan(45);
  expect(sale.code, "code de la page de vente").toBeLessThan(300);
  const login = await weigh(
    await (await browser.newContext()).newPage(),
    appUrl("/login"),
  );
  expect(login.page, "page de connexion").toBeLessThan(45);
  expect(login.code, "code de la page de connexion").toBeLessThan(300);
});
