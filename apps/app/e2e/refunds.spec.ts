import { expect, test } from "./fixtures";
import { firstLink, lastEmail } from "./outbox";
import {
  appUrl,
  buyFree,
  organizer,
  publishedFreeEvent,
  siteUrl,
} from "./helpers";

test("commandes : recherche, détail, renvoi des billets, correction de l'e-mail (RG-ORD-01, RG-ORD-02)", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  await publishedFreeEvent(page, slug, `Concert ${id}`, 10);
  await buyFree(
    page,
    siteUrl(slug, `/concert-${id}`),
    "Fosse",
    2,
    `lea.${id}@exemple.be`,
  );
  const oldLink = page.url();

  await page.goto(appUrl(`/o/${slug}/orders`));
  // refonte A3 (maquette « Commandes ») : pas de bouton, la recherche part avec Entrée
  await page.getByLabel("Rechercher une commande").fill("Léa Martin");
  await page.getByLabel("Rechercher une commande").press("Enter");
  // nouvelle charte (maquette « Commandes ») : « 1 à 1 sur 1 » sous la liste ; le nombre de toutes les commandes reste sous le titre
  await expect(page.getByText("1 à 1 sur 1", { exact: true })).toBeVisible();
  // refonte A3 (maquette « Commandes ») : l'acheteur par son nom, sans l'adresse ; le nom ouvre la commande
  await page.getByRole("link", { name: "Léa Martin" }).click();
  await expect(page.getByRole("heading", { name: "Léa Martin" })).toBeVisible();
  await expect(page.getByText("2 billets", { exact: true })).toBeVisible();
  await page
    .getByRole("navigation", { name: "Sections de la commande" })
    .getByRole("link", { name: /^E-mails/ })
    .click(); // e-mails envoyés : onglet « E-mails »
  await expect(page.getByText(`Vos billets pour Concert ${id}`)).toHaveCount(1);

  await page.getByRole("button", { name: "Renvoyer les billets" }).click();
  await expect(page.getByText("Billets renvoyés.")).toBeVisible();
  await page.reload();
  await expect(page.getByText(`Vos billets pour Concert ${id}`)).toHaveCount(2);

  const newEmail = `lea.martin.${id}@exemple.be`;
  await page
    .getByRole("navigation", { name: "Sections de la commande" })
    .getByRole("link", { name: "Acheteur" })
    .click(); // coordonnées : onglet « Acheteur »
  await page.getByRole("button", { name: "Corriger l’e-mail" }).click();
  await page.getByLabel("Nouvelle adresse e-mail").fill(newEmail);
  await page.getByRole("button", { name: "Enregistrer et envoyer" }).click();
  await expect(
    page.getByText("Adresse corrigée, billets envoyés."),
  ).toBeVisible();
  expect((await page.goto(oldLink))?.status()).toBe(404);
  // section 10 : à la nouvelle adresse, l'e-mail « adresse corrigée » (order.email_changed) porte les billets
  const link = firstLink(
    (await lastEmail(newEmail, "order.email_changed")).text,
  );
  await page.goto(link);
  await expect(
    page.getByRole("heading", { name: "C’est réservé" }),
  ).toBeVisible();
});

test("places gratuites annulées sur demande : l'acheteur demande, l'organisateur accepte, sans un mot de remboursement (US-REF-01, US-REF-02, RG-REF-12)", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  await publishedFreeEvent(page, slug, `Atelier ${id}`, 10);
  await buyFree(
    page,
    siteUrl(slug, `/atelier-${id}`),
    "Fosse",
    2,
    `lea.${id}@exemple.be`,
  );
  const tickets = page.url();

  await expect(page.getByText("Total : gratuit")).toBeVisible();
  await page.getByRole("button", { name: "Annuler des places" }).click();
  await expect(
    page.getByText(
      "L’organisateur étudiera votre demande et vous répondra par e-mail.",
    ),
  ).toBeVisible();
  await page.getByRole("checkbox").first().check();
  await page
    .getByLabel("Message à l’organisateur (facultatif)")
    .fill("Je ne pourrai pas venir.");
  await page.getByRole("button", { name: "Envoyer la demande" }).click();
  await expect(
    page.getByText("Demande d’annulation en attente pour 1 billet"),
  ).toBeVisible();
  await expect(page.locator("main")).not.toContainText(/rembours/i);

  await page.goto(appUrl(`/o/${slug}/orders`));
  await page
    .getByRole("link", { name: /1 demande d’annulation en attente/ })
    .click();
  // nouvelle charte (maquette « Commandes ») : « 1 à 1 sur 1 » sous la liste ; le nombre de toutes les commandes reste sous le titre
  await expect(page.getByText("1 à 1 sur 1", { exact: true })).toBeVisible();
  await expect(page.getByText("Annulation demandée").first()).toBeVisible();
  // refonte A3 (maquette « Commandes ») : l'acheteur par son nom, sans l'adresse ; le nom ouvre la commande
  await page.getByRole("link", { name: "Léa Martin" }).click();
  await page
    .getByRole("navigation", { name: "Sections de la commande" })
    .getByRole("link", { name: /^Paiement/ })
    .click(); // remboursements : onglet « Paiement »
  await expect(page.getByText("« Je ne pourrai pas venir. »")).toBeVisible();
  await page
    .getByLabel("Réponse à l’acheteur")
    .fill("Bien reçu, à une prochaine fois.");
  await page.getByRole("button", { name: "Accepter l’annulation" }).click();
  await expect(page.getByText("Annulé", { exact: true }).first()).toBeVisible();

  await page.goto(tickets);
  await expect(page.getByText("1 billet annulé")).toBeVisible();
  await expect(page.getByText("Billet annulé", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("img", { name: /QR code du billet/ }),
  ).toHaveCount(1);
  // un billet gratuit : rien à rembourser, l'e-mail dit qu'il est annulé
  expect(
    (await lastEmail(`lea.${id}@exemple.be`, "refund.processed")).subject,
  ).toBe(`Votre billet pour Atelier ${id} est annulé`);
});

test("annulation d'un événement : double confirmation, page publique, acheteurs prévenus (RG-REF-07)", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  const eventUrl = await publishedFreeEvent(
    page,
    slug,
    `Pique-nique ${id}`,
    10,
  );
  await buyFree(
    page,
    siteUrl(slug, `/pique-nique-${id}`),
    "Fosse",
    1,
    `lea.${id}@exemple.be`,
  );
  const tickets = page.url();

  await page.goto(`${eventUrl}/settings/advanced`); // annuler l'événement : Réglages, Avancé
  await page
    .getByRole("button", { name: "Annuler l’événement", exact: true })
    .click();
  await expect(
    page.getByText("Aucune commande payée à rembourser.", { exact: false }),
  ).toBeVisible();
  await page
    .getByLabel("Motif de l’annulation")
    .fill("Alerte météo : orages violents annoncés.");
  await page
    .getByLabel(/Pour confirmer, saisissez le titre/)
    .fill("Pique-nique");
  await page
    .getByRole("button", { name: "Annuler l’événement", exact: true })
    .click();
  await expect(
    page.getByText("Le titre saisi ne correspond pas à celui de l’événement."),
  ).toBeVisible();
  await page
    .getByLabel(/Pour confirmer, saisissez le titre/)
    .fill(`Pique-nique ${id}`);
  await page
    .getByRole("button", { name: "Annuler l’événement", exact: true })
    .click();
  await expect(
    page.getByText("Événement annulé. Motif : Alerte météo", { exact: false }),
  ).toBeVisible();

  await page.goto(siteUrl(slug, `/pique-nique-${id}`));
  await expect(
    page.getByText("Cet événement est annulé.", { exact: false }),
  ).toBeVisible();
  expect(
    (await lastEmail(`lea.${id}@exemple.be`, "refund.cancelled")).subject,
  ).toBe(`Événement annulé\u00a0: Pique-nique ${id}`);
  await page.goto(tickets);
  await expect(
    page.getByRole("heading", { name: "Événement annulé" }),
  ).toBeVisible();
});
