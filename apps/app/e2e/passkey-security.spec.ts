import { expect, test } from "./fixtures";
import { appUrl, organizer } from "./helpers";
import { lastEmail } from "./outbox";
import { appareil, enregistrerCle } from "./webauthn";

// RG-AUTH-13, de bout en bout, sur ordinateur et au téléphone : la clé d'accès ajoutée se voit dans Compte > Sécurité
// (l'appareil de son ajout, sa date) et se retire après confirmation ; un e-mail à l'ajout, un autre au retrait

const DEVICE = /(Mac|Linux|Windows) · Chrome/;

test("une clé d'accès : vue dans Compte > Sécurité, retirée après confirmation, un e-mail à l'ajout et au retrait", async ({
  page,
}) => {
  const { id } = await organizer(page);
  const email = `orga${id}@exemple.be`;
  await appareil(page);
  expect(await enregistrerCle(page, email)).toBe(200);
  expect((await lastEmail(email, "account.passkey_added")).text).toMatch(
    DEVICE,
  );

  await page.goto(appUrl("/compte/securite"));
  const keys = page.getByRole("region", { name: "Clés d’accès" });
  const row = keys.getByRole("listitem");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(DEVICE);
  await expect(row).toContainText(/Ajoutée le \d{1,2} \S+ \d{4}/);
  const remove = row.getByRole("button", { name: /^Retirer la clé d’accès / });
  const dialog = page.getByRole("dialog", {
    name: "Retirer cette clé d’accès\u202f?",
  });

  // annuler ne retire rien
  await remove.click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Annuler" }).click();
  await expect(dialog).toBeHidden();
  await expect(row).toHaveCount(1);

  await remove.click();
  await dialog.getByRole("button", { name: "Retirer la clé" }).click();
  await expect(dialog).toBeHidden();
  const status = keys.getByRole("status");
  await expect(status).toHaveText("Clé d’accès retirée.");
  await expect(status).toBeFocused();
  await expect(row).toHaveCount(0);
  await expect(
    keys.getByText("Aucune clé d’accès pour ce compte."),
  ).toBeVisible();
  expect((await lastEmail(email, "account.passkey_removed")).text).toMatch(
    DEVICE,
  );
});
