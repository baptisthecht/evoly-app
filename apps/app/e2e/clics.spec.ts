import {
  appUrl,
  buyFree,
  organizer,
  publishedFreeEvent,
  siteUrl,
} from "./helpers";
import { expect, test } from "./fixtures";

test("un onglet, une commande, puis un autre onglet : chaque page demandée une seule fois, et toujours affichée", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  await publishedFreeEvent(page, slug, `Gala ${id}`, 10);
  await buyFree(
    page,
    siteUrl(slug, `/gala-${id}`),
    "Fosse",
    1,
    `lea.${id}@exemple.be`,
  );
  await page.goto(appUrl(`/o/${slug}/orders`), { waitUntil: "networkidle" });

  // la page entière d'un clic, pas l'annonce que Next.js demande pour chaque lien visible
  const asked: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.searchParams.has("_rsc") && !r.headers()["next-router-prefetch"]) {
      url.searchParams.delete("_rsc");
      asked.push(url.pathname + url.search);
    }
  });
  const open = async (name: string | RegExp, address: RegExp) => {
    asked.length = 0;
    await page.getByRole("link", { name }).first().click();
    await expect(page).toHaveURL(address);
    await page.waitForLoadState("networkidle");
    expect(asked, `${address} : une seule demande`).toHaveLength(1);
  };
  await open("Personnes bloquées", /\/orders\?tab=blocked$/);
  await page.goBack();
  await open("Léa Martin", /\/orders\/[^/?]+$/);
  await open(/^Paiement/, /\?tab=payment$/);
  await expect(
    page.getByRole("heading", { level: 2, name: "Paiement" }),
  ).toBeVisible();
});
