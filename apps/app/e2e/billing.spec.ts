import { expect, test } from "./fixtures";
import { appUrl, organizer, sql } from "./helpers";

test("abonnement : formule unique sans offre à choisir, abonné par Mollie d'avant, impayé (section 9.21, docs/MOLLIE.md lot 6, docs/FRAIS_DE_SERVICE.md)", async ({
  page,
}) => {
  const { slug } = await organizer(page);
  // formule unique : la page Abonnement est retirée du menu, mais reste ouverte à son adresse
  await expect(page.locator(`a[href="/o/${slug}/billing"]`)).toHaveCount(0);
  await expect(page.getByText("Offre Free", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Offre Pro", { exact: true })).toHaveCount(0);
  const res = await page.goto(appUrl(`/o/${slug}/billing`));
  expect(res?.status()).toBe(200);
  // deux onglets : l'offre et le lieu partenaire (plus de parrainage)
  await expect(
    page.getByRole("link", { name: "Lieu partenaire", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Parrainage", exact: true }),
  ).toHaveCount(0);
  // ni carte d'offre, ni choix d'offre, ni comparatif, ni essai
  await expect(
    page.getByRole("heading", { name: "Free", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Pro", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Comparer les offres" }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Essayer Pro/ })).toHaveCount(
    0,
  );
  await expect(page.getByRole("button", { name: "S’abonner" })).toHaveCount(0);
  await expect(page.getByText(/Commission de 0,29/)).toHaveCount(0);

  const orgId = sql(`select id from "Organization" where slug = '${slug}'`);
  // abonnement d'avant la formule unique, payé par Mollie et encore en cours (simulé en base) : la carte de l'offre
  // reste, avec sa facture
  sql(
    `update "Subscription" set "planId" = 'pro', status = 'ACTIVE', interval = 'MONTH', "billingProvider" = 'MOLLIE', "mollieCustomerId" = 'cst_${orgId}', "mollieMandateId" = 'mdt_${orgId}', "paymentMethodLabel" = 'BE68 •••• 7034', "currentPeriodStart" = now(), "currentPeriodEnd" = now() + interval '20 days' where "organizationId" = '${orgId}'`,
  );
  sql(
    `insert into "SubscriptionPayment" (id, "organizationId", "subscriptionId", "molliePaymentId", kind, status, interval, "amountMinor", currency, "periodStart", "periodEnd", "paidAt", method, "updatedAt") select 'sp_${orgId}', '${orgId}', s.id, 'tr_e2e${orgId}', 'FIRST', 'PAID', 'MONTH', 2900, 'EUR', now(), now() + interval '20 days', now(), 'bancontact', now() from "Subscription" s where s."organizationId" = '${orgId}'`,
  );
  sql(
    `insert into "ProInvoice" (id, "organizationId", "paymentId", number, "issuedAt", interval, "periodStart", "periodEnd", currency, "totalMinor", "vatRateBps", "vatMinor", "vatMention", method, customer) values ('pi_${orgId}', '${orgId}', 'sp_${orgId}', 'E2E-${orgId}', now(), 'MONTH', now(), now() + interval '20 days', 'EUR', 2900, 2100, 503, 'BE_VAT', 'bancontact', '{"name":"Orga","address":null,"country":"BE","vatNumber":null}')`,
  );
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Pro", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Actif", { exact: true })).toBeVisible();
  await expect(
    page.getByText(/Prochain renouvellement le .*\s:\s29\s€ par mois\./),
  ).toBeVisible();
  await expect(
    page.getByText("Moyen de paiement : BE68 •••• 7034."),
  ).toBeVisible();
  // plus de rappel des fonctions perdues en Free : toutes les fonctions sont ouvertes à tous
  await expect(
    page.getByText("Si vous résiliez, à la fin de la période payée :"),
  ).toHaveCount(0);
  const invoice = page.getByRole("link", {
    name: `Télécharger la facture E2E-${orgId}`,
  });
  await expect(invoice).toBeVisible();
  const pdf = await page.request.get(
    appUrl((await invoice.getAttribute("href"))!),
  );
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");

  // RG-SUB-05 : l'annuel au prochain renouvellement, sans prorata
  await page.getByRole("button", { name: /Passer à l’annuel/ }).click();
  await expect(
    page.getByText(
      /C’est noté : le changement s’appliquera au prochain renouvellement/,
    ),
  ).toBeVisible();
  await expect(
    page.getByText(
      /Passage à l’annuel au prochain renouvellement : 295,80\s€ par an\./,
    ),
  ).toBeVisible();

  // résilier, puis reprendre avant l'échéance
  await page.getByRole("button", { name: "Résilier l’abonnement" }).click();
  const dialog = page.getByRole("dialog", {
    name: "Résilier l’abonnement Pro ?",
  });
  await dialog.getByRole("button", { name: "Résilier", exact: true }).click();
  await expect(page.getByText("Résilié", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Reprendre l’abonnement" }).click();
  await expect(
    page.getByRole("button", { name: "Résilier l’abonnement" }),
  ).toBeVisible();

  // RG-SUB-06 : impayé, à régler sur la page de Mollie, et bandeau dans tout le tableau de bord
  sql(
    `update "Subscription" set status = 'PAST_DUE', "pastDueSince" = now() - interval '2 days' where "organizationId" = '${orgId}'`,
  );
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Régler maintenant : 29 €" }),
  ).toBeVisible();
  await page.goto(appUrl(`/o/${slug}`));
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Le paiement de votre abonnement Pro a échoué." }),
  ).toContainText("retour en Free dans 5 jours");
});

test("offre Partenaire : sans frais de service pour ses acheteurs, nommée dans le menu, sans bouton d'abonnement", async ({
  page,
}) => {
  const { slug } = await organizer(page);
  const orgId = sql(`select id from "Organization" where slug = '${slug}'`);
  sql(
    `insert into "Subscription" (id, "organizationId", "planId", status, "updatedAt") values ('s_${orgId}', '${orgId}', 'partner', 'ACTIVE', now()) on conflict ("organizationId") do update set "planId" = 'partner', status = 'ACTIVE', "currentPeriodEnd" = null`,
  );
  await page.goto(appUrl(`/o/${slug}/billing`));
  await expect(
    page.getByRole("heading", { name: "Partenaire", exact: true }),
  ).toBeVisible();
  // carte de l'organisation, en haut de la barre latérale (dans la feuille « Plus » sur téléphone) : seule l'offre
  // Partenaire y est encore nommée
  await expect(
    page.getByText("Offre Partenaire", { exact: true }).first(),
  ).toBeAttached();
  await expect(page.getByText("Offre Free", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Offre Pro", { exact: true })).toHaveCount(0);
  await expect(
    page.getByText("Offerte par Evoly", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /Essayer Pro/ })).toHaveCount(
    0,
  );
  await expect(page.getByRole("button", { name: "S’abonner" })).toHaveCount(0);
  // réglages des paiements : la rubrique « Vos frais » est retirée (RG-FEE-21)
  await page.goto(appUrl(`/o/${slug}/settings/payments`));
  await expect(
    page.getByRole("combobox", { name: "Remboursements" }),
  ).toBeVisible();
  await expect(page.getByText("Vos frais", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/aucune commission/)).toHaveCount(0);
});
