import { expect, test } from "./fixtures";
import { appUrl, organizer, publishedFreeEvent, siteUrl, sql } from "./helpers";

test("vente sur place : onglet Vente du scanner en espèces, rapport de caisse, puis paiement par QR code sur le téléphone du client (section 9.27)", async ({
  page,
  browser,
}) => {
  const { id, slug } = await organizer(page);
  const eventUrl = await publishedFreeEvent(page, slug, `Bal ${id}`, 10);

  // l'organisateur crée un lien de caisse avec la vente sur place autorisée
  await page.goto(`${eventUrl}/entries`);
  await page.getByRole("button", { name: "Nouveau lien bénévole" }).click();
  await page.getByLabel("Libellé").fill("Caisse 1");
  await page
    .getByLabel("Autoriser la vente sur place (espèces ou QR code)")
    .check();
  await page.getByRole("button", { name: "Créer le lien" }).click();
  await expect(page.getByText("Caisse 1")).toBeVisible();
  const url = (await page.getByTestId("scanner-url").textContent())!;
  const token = url.split("/s/")[1]!;

  // le téléphone de l'équipe, sans compte : onglet Vente, 2 billets en espèces, e-mail du client
  const staff = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: "fr-BE",
  });
  const scan = await staff.newPage();
  await scan.goto(url);
  await scan.getByRole("button", { name: "Vente" }).click();
  await scan.getByRole("button", { name: "+ Fosse" }).click();
  await scan.getByRole("button", { name: "+ Fosse" }).click();
  await scan.getByLabel(/E-mail du client/).fill(`client${id}@exemple.be`);
  await scan.getByRole("button", { name: /^Encaisser .* en espèces$/ }).click();
  await expect(
    scan.getByText("Vente enregistrée : 2 billets, entrée validée."),
  ).toBeVisible();

  // rapport de caisse de l'organisateur
  await page.goto(`${eventUrl}/cash`); // la caisse a sa page (refonte de la navigation)
  await expect(page.getByText("Rapport de caisse")).toBeVisible();
  await expect(page.getByText("Caisse 1 · espèces")).toBeVisible();
  // par appareil, avec les espèces à remettre, et l'appareil dans l'export (RG-POS-07)
  await expect(
    page.getByText(/^Caisse 1 · espèces · appareil [A-Z0-9?]{1,4}$/),
  ).toBeVisible();
  await expect(page.getByText("Espèces à remettre")).toBeVisible();
  const caisseCsv = await (
    await page.request.get(`${eventUrl}/caisse.csv`)
  ).text();
  expect(caisseCsv).toContain('"Caisse";"Appareil";"Mode"');
  expect(caisseCsv).toMatch(/"Caisse 1";"[A-Z0-9?]{1,4}";"Espèces"/);

  // paiement par QR code : l'adresse du QR code, demandée comme le fait l'écran du scanner, ouverte sur le téléphone du client
  const eventId = eventUrl.split("/").pop()!;
  const ticketTypeId = sql(
    `select id from "TicketType" where "eventId" = '${eventId}'`,
  );
  // interface du scanner appelée sur l'hôte de l'app : Node ne résout pas scanner.localhost comme un navigateur
  const api = appUrl(`/api/scanner/${token}/sell`);
  const sale = await (
    await scan.request.post(api, {
      data: { action: "qr", lines: [{ ticketTypeId, quantity: 1 }] },
    })
  ).json();
  expect(sale.url).toMatch(/\/payer\/[A-Za-z0-9_-]{43}$/);
  expect(new URL(sale.url).pathname.startsWith("/payer/")).toBe(true); // page de paiement sur place du site de l'organisateur
  expect(
    (await (await scan.request.get(`${api}?order=${sale.orderId}`)).json())
      .status,
  ).toBe("PENDING");
  const client = await (
    await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      locale: "fr-BE",
    })
  ).newPage();
  await client.goto(sale.url);
  await expect(client.getByText("Paiement sur place")).toBeVisible();
  await expect(
    client.getByRole("heading", { name: `Bal ${id}` }),
  ).toBeVisible();
  await client.getByLabel("Prénom").first().fill("Noah");
  await client.getByLabel("Nom", { exact: true }).fill("Lambert");
  await client.getByLabel("Adresse e-mail").fill(`noah${id}@exemple.be`);
  await client
    .getByRole("button", { name: "Confirmer ma réservation" })
    .click();
  await client.waitForURL(/\/billets\/[A-Za-z0-9_-]{43}$/);
  // l'écran de l'équipe voit le paiement, et le billet est marqué entré
  expect(
    await (await scan.request.get(`${api}?order=${sale.orderId}`)).json(),
  ).toEqual({ status: "PAID", tickets: 1 });
  expect(
    sql(`select status from "Ticket" where "orderId" = '${sale.orderId}'`),
  ).toBe("CHECKED_IN");
});

test("vente à l'entrée pendant la soirée : la page publique ne vend plus, la caisse vend en espèces et par QR code (RG-POS-09)", async ({
  page,
  browser,
}) => {
  const { id, slug } = await organizer(page);
  const eventUrl = await publishedFreeEvent(page, slug, `Bal ${id}`, 4);
  const eventId = eventUrl.split("/").pop()!;
  // la page de la caisse, encore vide, mène au lien qui l'ouvre : libellé donné, vente sur place déjà cochée
  await page.goto(`${eventUrl}/cash`);
  await page.getByRole("link", { name: "Créer un lien de caisse" }).click();
  await expect(page.getByLabel("Libellé")).toHaveValue("Caisse");
  await expect(
    page.getByLabel("Autoriser la vente sur place (espèces ou QR code)"),
  ).toBeChecked();
  await page.getByRole("button", { name: "Créer le lien" }).click();
  await expect(page.getByText(/· vente sur place$/)).toBeVisible();
  await expect(page.getByLabel("Libellé")).toHaveCount(0); // lien créé : le formulaire est refermé
  const url = (await page.getByTestId("scanner-url").textContent())!;

  await page.goto(`${eventUrl}/cash`);
  await expect(
    page.getByRole("link", { name: "Voir mes liens" }),
  ).toBeVisible();

  // aucune date de fermeture n'est réglée, et la soirée a commencé il y a une heure
  sql(
    `update "Event" set "startsAt" = now() - interval '1 hour' where id = '${eventId}'`,
  );
  const phone = {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: "fr-BE",
  };
  const guest = await (await browser.newContext(phone)).newPage();
  await guest.goto(siteUrl(slug, `/bal-${id}`));
  await expect(guest.getByText("La vente est terminée.").first()).toBeVisible();

  const scan = await (await browser.newContext(phone)).newPage();
  await scan.goto(url);
  await scan.getByRole("button", { name: "Vente" }).click();
  await scan.getByRole("button", { name: "+ Fosse" }).click();
  await scan.getByRole("button", { name: "+ Fosse" }).click();
  await scan.getByRole("button", { name: /^Encaisser .* en espèces$/ }).click();
  await expect(
    scan.getByText("Vente enregistrée : 2 billets, entrée validée."),
  ).toBeVisible();

  // le client paie sur son téléphone : l'adresse du QR code affiché par la caisse
  await scan.getByRole("button", { name: "+ Fosse" }).click();
  const started = scan.waitForResponse(
    (r) => r.url().includes("/sell") && r.request().method() === "POST",
  );
  await scan.getByRole("button", { name: /^Paiement par QR code/ }).click();
  const sale = (await (await started).json()) as { url: string };
  await expect(
    scan.getByText("Le client scanne ce code et paie sur son téléphone."),
  ).toBeVisible();
  await guest.goto(sale.url);
  await guest.getByLabel("Prénom").first().fill("Noah");
  await guest.getByLabel("Nom", { exact: true }).fill("Lambert");
  await guest.getByLabel("Adresse e-mail").fill(`noah${id}@exemple.be`);
  await guest.getByRole("button", { name: "Confirmer ma réservation" }).click();
  await guest.waitForURL(/\/billets\/[A-Za-z0-9_-]{43}$/);
  await expect(
    scan.getByText("Payé : 1 billet, entrée validée."),
  ).toBeVisible();
  expect(
    sql(
      `select count(*) from "Ticket" where "eventId" = '${eventId}' and status = 'CHECKED_IN'`,
    ),
  ).toBe("3");

  // ventes mises en pause : la caisse s'arrête aussi, et le dit au vendeur
  await scan.getByRole("button", { name: "Nouvelle vente" }).click();
  await scan.getByRole("button", { name: "+ Fosse" }).click();
  sql(`update "Event" set status = 'SALES_PAUSED' where id = '${eventId}'`);
  await scan.getByRole("button", { name: /^Encaisser .* en espèces$/ }).click();
  await expect(
    scan.getByText("Cet événement n’est pas en vente."),
  ).toBeVisible();
});
