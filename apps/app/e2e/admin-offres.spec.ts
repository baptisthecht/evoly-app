import { expect, test } from "./fixtures";
import * as OTPAuth from "otpauth";
import { appUrl, organizer, sql } from "./helpers";

const code = (secret: string, label: string) =>
  new OTPAuth.TOTP({
    issuer: "Evoly",
    label,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secret),
  }).generate();

test("back-office : offre Partenaire d'une organisation abonnée par Mollie (message, pas de plantage), puis attribuée et toujours là après rechargement (RG-ADM-02)", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  const orgId = sql(`select id from "Organization" where slug = '${slug}'`);
  sql(
    `update "User" set "platformRole" = 'ADMIN' where email = 'orga${id}@exemple.be'`,
  );
  await page.goto(appUrl("/admin"));
  await page.waitForURL(/\/compte\/securite$/);
  const secret = (await page.getByTestId("totp-secret").textContent())!.trim();
  await page.getByLabel("Code").fill(code(secret, `orga${id}@exemple.be`));
  await page
    .getByRole("button", { name: "Activer la double authentification" })
    .click();
  await expect(page.getByTestId("recovery-codes").locator("li")).toHaveCount(8);

  // abonnement payé par Mollie en cours : l'attribution d'une offre est refusée avec un message, sans plantage
  sql(
    `update "Subscription" set "planId" = 'pro', status = 'ACTIVE', interval = 'MONTH', "billingProvider" = 'MOLLIE', "mollieCustomerId" = 'cst_e2e_${id}', "mollieMandateId" = 'mdt_e2e_${id}', "currentPeriodEnd" = now() + interval '20 days' where "organizationId" = '${orgId}'`,
  );
  await page.goto(appUrl(`/admin/organisations/${orgId}`));
  await page.getByLabel("Offre attribuée").selectOption("partner");
  await page.getByRole("button", { name: "Attribuer l’offre" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "abonnement Mollie en cours" }),
  ).toBeVisible(); // et non la page d'erreur
  await expect(
    page.getByLabel("Résilier l’abonnement Mollie en cours"),
  ).toBeVisible();
  expect(
    sql(
      `select "planId" from "Subscription" where "organizationId" = '${orgId}'`,
    ),
  ).toBe("pro");

  // sans abonnement payé : l'offre Partenaire (sans frais de service pour ses acheteurs) reste après rechargement ;
  // nouveau modèle : plus d'essai Pro ni d'offre Pro à attribuer
  sql(
    `update "Subscription" set "planId" = 'free', status = 'NONE', interval = null, "billingProvider" = null, "mollieCustomerId" = null, "mollieMandateId" = null, "trialEndsAt" = null, "currentPeriodEnd" = null where "organizationId" = '${orgId}'`,
  );
  await page.goto(appUrl(`/admin/organisations/${orgId}`));
  const volumes = page.getByRole("region", { name: "Volumes" });
  await expect(
    volumes.getByText("Formule gratuite", { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Offre attribuée").locator("option")).toHaveText(
    [
      "Partenaire (sans frais de service pour ses acheteurs)",
      "Formule gratuite",
    ],
  );
  await page.getByLabel("Offre attribuée").selectOption("partner");
  await page.getByRole("button", { name: "Attribuer l’offre" }).click();
  const offer = volumes.getByText(
    "Partenaire (sans frais de service pour ses acheteurs)",
    { exact: true },
  );
  await expect(offer).toBeVisible();
  await page.reload();
  await expect(offer).toBeVisible();
  expect(
    sql(
      `select "planId" from "Subscription" where "organizationId" = '${orgId}'`,
    ),
  ).toBe("partner");
});
