import { expect, test } from "./fixtures";
import { lastEmail } from "./outbox";
import {
  appUrl,
  buyFree,
  organizer,
  publishedFreeEvent,
  siteUrl,
  sql,
} from "./helpers";

test("espace participant : lien de connexion, billets, préférences (section 9.23)", async ({
  page,
  browser,
}) => {
  const { id, slug } = await organizer(page);
  await publishedFreeEvent(page, slug, `Récital ${id}`, 20);
  const email = `lea.${id}@exemple.be`;
  await buyFree(page, siteUrl(slug, `/recital-${id}`), "Fosse", 1, email);
  const ctx = await browser.newContext({
    locale: "fr-BE",
    extraHTTPHeaders: {
      "x-forwarded-for": `10.63.${Math.floor(Math.random() * 250)}.2`,
    },
  });
  const p = await ctx.newPage();
  await p.goto(appUrl("/mon-espace"));
  await p.getByLabel("Adresse e-mail").fill(email);
  await p.getByRole("button", { name: "Recevoir mon lien" }).click();
  await expect(
    p.getByText("un lien de connexion vient d’être envoyé", { exact: false }),
  ).toBeVisible();
  const link = /(http:\/\/\S+\/mon-espace\/connexion\/\S+)/.exec(
    (await lastEmail(email, "participant.magic_link")).text,
  )![1]!;
  await p.goto(link);
  await p.waitForURL(/\/mon-espace$/);
  await expect(p.getByText(`Connecté avec ${email}`)).toBeVisible();
  await expect(
    p.getByRole("region", { name: "À venir" }).getByText(`Récital ${id}`),
  ).toBeVisible();
  const prefs = p.getByRole("region", { name: "Mes e-mails" });
  await prefs.getByRole("button", { name: "Recevoir ses actualités" }).click();
  await expect(prefs.getByText("Vous recevez ses actualités.")).toBeVisible();
  await ctx.close();
});

// avant le 13 décembre 2026 : le lien de parrainage se copiait dans l'onglet « Parrainage » de la page Abonnement. Le
// parrainage est en sommeil (docs/FRAIS_DE_SERVICE.md) : l'onglet n'existe plus, son adresse montre l'onglet de l'offre ;
// un lien déjà distribué (posé ici en base) rattache toujours l'organisation inscrite à son parrain
test("parrainage : plus d'onglet sur la page Abonnement ; un lien déjà distribué rattache toujours l'organisation au parrain (section 9.22)", async ({
  page,
  browser,
}) => {
  const { id, slug } = await organizer(page);
  const res = await page.goto(appUrl(`/o/${slug}/billing?tab=referral`));
  expect(res?.status()).toBe(200);
  await expect(
    page.getByRole("link", { name: "Lieu partenaire", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Parrainage", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByTestId("referral-link")).toHaveCount(0);

  const code = `p${id}`; // 8 chiffres après la lettre : un code de lien valide
  sql(
    `insert into "Referral" (id, code, "referrerOrgId", "updatedAt") select 'ref_${id}', '${code}', id, now() from "Organization" where slug = '${slug}'`,
  );
  const ctx = await browser.newContext({
    locale: "fr-BE",
    extraHTTPHeaders: {
      "x-forwarded-for": `10.62.${Math.floor(Math.random() * 250)}.4`,
    },
  });
  const guest = await ctx.newPage();
  await guest.goto(appUrl(`/register?ref=${code}`)); // le code est mémorisé à l'arrivée
  const { slug: child } = await organizer(guest);
  expect(
    sql(
      `select r.status from "Referral" r join "Organization" o on o.id = r."referredOrgId" where o.slug = '${child}'`,
    ),
  ).toBe("SIGNED_UP");
  await ctx.close();
});
