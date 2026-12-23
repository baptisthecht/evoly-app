import { expect, test } from "./fixtures";
import {
  appUrl,
  buyFree,
  organizer,
  publishedFreeEvent,
  siteUrl,
  sql,
} from "./helpers";

test("finances : ventes, remboursements et total, exports CSV sans commission ni frais, anciens relevés de commissions en PDF (RG-FEE-21)", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  await publishedFreeEvent(page, slug, `Bal ${id}`, 10);
  await buyFree(
    page,
    siteUrl(slug, `/bal-${id}`),
    "Fosse",
    2,
    `lea.${id}@exemple.be`,
  );
  // commande payée simulée : 48 €, payée le mois dernier, avec 0,97 € de frais de paiement réels (jamais affichés)
  const orgId = sql(`select id from "Organization" where slug = '${slug}'`);
  sql(
    `update "Order" set "totalMinor" = 4800, "subtotalMinor" = 4800, "applicationFeeMinor" = 0, "paymentFeeMinor" = 97, "netMinor" = 4703, "paidAt" = date_trunc('month', now()) - interval '3 days' where "organizationId" = '${orgId}'`,
  );
  const reference = sql(
    `select reference from "Order" where "organizationId" = '${orgId}'`,
  );
  // deux jetons boissons vendus sur cette commande, dont un retiré au bar (RG-OPT-08)
  const orderId = sql(
    `select id from "Order" where "organizationId" = '${orgId}'`,
  );
  sql(
    `insert into "EventOption" (id, "eventId", name, "priceMinor", "updatedAt") select 'opt-${id}', "eventId", 'Jeton boisson', 300, now() from "Order" where id = '${orderId}'`,
  );
  sql(
    `insert into "OrderOption" (id, "orderId", "optionId", quantity, "unitPriceMinor", "unitFeeMinor", redeemed) values ('oo-${id}', '${orderId}', 'opt-${id}', 2, 300, 6, 1)`,
  );

  await page.goto(appUrl(`/o/${slug}/finances?period=ALL`));
  await expect(page.getByRole("heading", { name: "Finances" })).toBeVisible();
  const cards = page.getByRole("region", { name: "Totaux de la période" });
  // trois indicateurs au prix des billets : ventes, remboursements, total ; ni commission, ni frais bancaires, ni net.
  // Nouvelle charte : à l'euro près (« 48 € »), suivi du montant exact pour les lecteurs d'écran (« 48,00 € »)
  await expect(cards).toContainText(/Ventes\s*48\s€\s*48,00\s€/);
  await expect(cards).toContainText(/Remboursements\s*0\s€\s*0,00\s€/);
  await expect(cards).toContainText(/Total\s*48\s€\s*48,00\s€/);
  await expect(cards).not.toContainText(/Commission|Frais bancaires|Net/);
  await expect(cards).not.toContainText("47,03");
  const byEvent = page.getByRole("table", { name: "Recettes par événement" });
  await expect(byEvent.locator("thead th")).toHaveText([
    "Événement",
    "Billets",
    "Ventes",
    "Remboursements",
    "Total",
  ]);
  // sans commission passée, pas de section des relevés
  await expect(
    page.getByRole("heading", { name: /relevés de commissions/i }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Télécharger le relevé" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: new RegExp(`Bal ${id}`) }),
  ).toBeVisible();

  const csv = await page.request.get(
    appUrl(`/o/${slug}/finances/export/orders?period=ALL`),
  );
  expect(csv.headers()["content-type"]).toContain("text/csv");
  const commandes = await csv.text();
  expect(commandes).toContain(`${reference};`);
  const colonnes = commandes.split("\r\n")[0]!;
  expect(colonnes).toMatch(/;Options;Montant des options$/); // colonnes ajoutées en fin de ligne
  expect(colonnes).not.toMatch(/Commission|Frais bancaires|Net/);
  expect(commandes).toContain(";48,00;0,00;EUR;");
  expect(commandes).toMatch(/;2 × Jeton boisson;6,00\r\n/);

  // section « Options et consommations » et export des options (RG-OPT-08)
  const section = page.getByRole("rowheader", { name: "Jeton boisson" });
  await expect(section).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Options et consommations" }),
  ).toBeVisible();
  const options = await page.request.get(
    appUrl(`/o/${slug}/finances/export/options?period=ALL`),
  );
  expect(options.status()).toBe(200);
  expect(options.headers()["content-type"]).toContain("text/csv");
  const lignes = (await options.text())
    .replace(/^\uFEFF/, "")
    .trim()
    .split("\r\n");
  expect(lignes).toHaveLength(2);
  expect(lignes[1]).toContain(`${reference};`);
  expect(lignes[0]).not.toMatch(/Commission/);
  expect(lignes[1]).toMatch(/;Jeton boisson;2;3,00;6,00;1;EUR;PAID$/);

  // commande d'avant le 13 décembre 2026, avec 1,02 € de commission : nouvelle charte (maquette, point 1), plus de
  // section « Anciens relevés de commissions » ; le relevé du mois reste téléchargeable à son adresse (celle de l'e-mail)
  sql(
    `update "Order" set "applicationFeeMinor" = 102, "netMinor" = 4601 where id = '${orderId}'`,
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Anciens relevés de commissions" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Télécharger le relevé" }),
  ).toHaveCount(0);
  await expect(
    page.getByText("Evoly ne garde aucun argent", { exact: false }),
  ).toBeVisible(); // la phrase sur Mollie, en petit sous le tableau
  await expect(cards).toContainText(/Total\s*48\s€\s*48,00\s€/); // toujours sans commission dans les totaux

  const period = sql(
    `select to_char((date_trunc('month', now()) - interval '3 days') at time zone 'Europe/Brussels', 'YYYY-MM')`,
  );
  const pdf = await page.request.get(
    appUrl(`/o/${slug}/finances/statements/${period}`),
  );
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  // le relevé émis se télécharge encore à la même adresse (le même PDF), sans liste dans la page
  const again = await page.request.get(
    appUrl(`/o/${slug}/finances/statements/${period}`),
  );
  expect(again.headers()["content-type"]).toBe("application/pdf");
  await page.goto(appUrl(`/o/${slug}/finances?period=ALL`));
  await expect(
    page.getByRole("link", { name: /Télécharger le n° EVO-\d{4}-\d{6}/ }),
  ).toHaveCount(0);

  // remboursement d'une option non retirée depuis la fiche de la commande (RG-OPT-07) : 2 jetons, dont 1 servi au bar
  await page.goto(appUrl(`/o/${slug}/orders/${orderId}?tab=options`)); // options : onglet « Options »
  await expect(
    page.getByRole("heading", { name: "Options", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("1 retirée(s) · 0 remboursée(s) · 1 restante(s)"),
  ).toBeVisible();
  page.once("dialog", (d) => d.accept()); // confirmation du montant
  await page.getByRole("button", { name: "Rembourser des options" }).click();
  await page.getByLabel("Quantité de Jeton boisson à rembourser").fill("1");
  await page.getByRole("button", { name: /^Rembourser 3,00/ }).click();
  await expect
    .poll(() => sql(`select refunded from "OrderOption" where id = 'oo-${id}'`))
    .toBe("1");
  await page.reload();
  await expect(
    page.getByText("1 retirée(s) · 1 remboursée(s) · 0 restante(s)"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Rembourser des options" }),
  ).toBeHidden(); // plus rien à rembourser
});
