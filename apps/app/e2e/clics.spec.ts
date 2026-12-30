import type { Page, Request } from "@playwright/test";
import {
  appUrl,
  buyFree,
  organizer,
  publishedFreeEvent,
  siteUrl,
  sql,
} from "./helpers";
import { expect, test } from "./fixtures";

// PreparePages : la page d'un lien survolé, ou touché du doigt, est préparée avant le clic et s'affiche sans attendre le
// serveur ; elle ne compte une visite qu'une fois ouverte, et ne montre jamais longtemps ce qui a changé depuis.

/** Le visiteur s'approche du lien : la souris s'y pose, ou le doigt le touche sans se lever. */
async function approach(page: Page, name: string, isMobile: boolean) {
  const link = page.getByRole("link", { name, exact: true }).first();
  if (isMobile)
    await link.dispatchEvent("pointerdown", {
      bubbles: true,
      button: 0,
      pointerType: "touch",
    });
  else await link.hover();
  return link;
}

test("la page préparée au survol ou au toucher s'ouvre sans rien redemander", async ({
  page,
  browser,
  isMobile,
}) => {
  const { id, slug } = await organizer(page);
  await publishedFreeEvent(page, slug, `Festival ${id}`, 30);
  const eventId = sql(`select id from "Event" where title = 'Festival ${id}'`);
  const views = () =>
    Number(
      sql(
        `select coalesce(sum("pageViews"), 0) from "EventDailyStat" where "eventId" = '${eventId}'`,
      ),
    );
  // un navigateur ordinaire : ceux « sans fenêtre » de nos parcours ne sont jamais comptés (api/v)
  const agent = await page.evaluate(() => navigator.userAgent);
  const context = await browser.newContext({
    userAgent: agent.replace("Headless", ""),
  });
  const visitor = await context.newPage();
  // la page entière, pas l'annonce que Next.js demande pour chaque lien visible (deux petites réponses, sans son contenu)
  const whole = (r: Request) =>
    r.url().includes(`/festival-${id}`) && !r.headers()["next-router-prefetch"];
  const asked: string[] = [];
  visitor.on("request", (r) => {
    if (whole(r)) asked.push(r.url());
  });
  // arrivée en entier : Next.js ferme la connexion dès qu'il a lu la réponse, que le navigateur note alors « annulée »
  const arrived = () =>
    Promise.race([
      visitor.waitForEvent("requestfinished", whole),
      visitor.waitForEvent("requestfailed", whole),
    ]);
  await visitor.goto(siteUrl(slug, "/"), { waitUntil: "networkidle" });
  expect(asked, "rien avant qu'on s'approche").toEqual([]);

  const ready = arrived();
  const link = await approach(visitor, `Festival ${id}`, isMobile);
  await ready;
  expect(views(), "une page préparée n'est pas une visite").toBe(0);
  const before = asked.length;
  await link.click();
  await expect(visitor).toHaveURL(new RegExp(`/festival-${id}$`));
  await expect(
    visitor.getByRole("heading", { level: 1, name: `Festival ${id}` }),
  ).toBeVisible();
  await expect(visitor.getByText("Fosse").first()).toBeVisible();
  expect(asked.slice(before), "au clic, plus rien à attendre").toEqual([]);
  await expect.poll(views, { message: "ouverte, elle compte" }).toBe(1);

  // une page préparée depuis un moment s'affiche, puis se relit aussitôt : un prix, un titre changé entre-temps se voit
  await visitor.goto(siteUrl(slug, "/"), { waitUntil: "networkidle" });
  const again = arrived();
  const late = await approach(visitor, `Festival ${id}`, isMobile);
  await again;
  sql(
    `update "Event" set title = 'Festival ${id} bis' where id = '${eventId}'`,
  );
  await visitor.waitForTimeout(2_200);
  // la relecture prend trois secondes : la page préparée ne l'attend pas pour s'afficher
  await visitor.route(
    (url) => url.pathname === `/festival-${id}`,
    async (route) => {
      await new Promise((r) => setTimeout(r, 3_000));
      await route.continue();
    },
  );
  await late.click();
  await expect(
    visitor.getByRole("heading", {
      level: 1,
      name: `Festival ${id}`,
      exact: true,
    }),
  ).toBeVisible({ timeout: 2_000 });
  await expect(
    visitor.getByRole("heading", { level: 1, name: `Festival ${id} bis` }),
  ).toBeVisible({ timeout: 6_000 });
});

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
