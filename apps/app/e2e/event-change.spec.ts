import type { Locator } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  appUrl,
  buyFree,
  cronSecret,
  organizer,
  publishedFreeEvent,
  siteUrl,
  sql,
} from "./helpers";
import { lastEmail } from "./outbox";

/** À l'écran sans défiler, et rien ne la recouvre : ni la barre du bas du téléphone, ni l'en-tête. */
const readable = (note: Locator) =>
  expect
    .poll(() =>
      note.evaluate((el) => {
        const place = el.closest("[role=status]")!;
        const box = place.getBoundingClientRect();
        return [box.top + 2, box.bottom - 2].every((y) =>
          place.contains(
            document.elementFromPoint(box.left + box.width / 2, y),
          ),
        );
      }),
    )
    .toBe(true);

test("date ou lieu changé après une vente : l'écran dit qui sera prévenu et quand, l'ancienne valeur remise n'envoie rien, puis l'e-mail part (RG-EVT-05)", async ({
  page,
  context,
}) => {
  const { id, slug } = await organizer(page);
  const eventUrl = await publishedFreeEvent(page, slug, `Concert ${id}`, 20);
  const eventId = eventUrl.split("/").pop()!;
  const email = `lea${id}@exemple.fr`;
  const buyer = await context.newPage();
  await buyFree(buyer, siteUrl(slug, `/concert-${id}`), "Fosse", 2, email);
  await buyer.close();

  const note = page.getByText("Votre acheteur sera prévenu par e-mail vers");
  await page.goto(`${eventUrl}/settings`);
  const start = page.locator("#startsAtLocal");
  const before = await start.inputValue();
  await start.fill(before.replace(/T.*/, "T18:15"));
  await expect(note).toBeVisible();
  await readable(note);
  const undo = page.getByText("Pour ne rien envoyer");
  await expect(undo).toContainText(before.slice(11));
  await start.fill(before);
  await expect(note).toHaveCount(0);

  await page.goto(`${eventUrl}/settings/venue`);
  await expect(note).toHaveCount(0);
  await page.locator("#locationName").fill("Le Hangar");
  await expect(note).toBeVisible();
  await expect(undo).toContainText("La Madeleine, Bruxelles");
  // un seul e-mail pour la date et le lieu : l'autre onglet le dit aussi
  await page.goto(`${eventUrl}/settings`);
  await expect(note).toBeVisible();
  await expect(undo).toContainText("La Madeleine, Bruxelles (onglet Lieu)");

  // dix minutes plus tard
  sql(
    `update "Order" set "createdAt" = now() - interval '1 hour' where "eventId" = '${eventId}'`,
  );
  sql(
    `update "EventChangeNotice" set "changedAt" = now() - interval '11 minutes' where "eventId" = '${eventId}'`,
  );
  const cron = await page.request.get(appUrl("/api/cron/publications"), {
    headers: { authorization: `Bearer ${cronSecret()}` },
  });
  expect(cron.status()).toBe(200);
  const mail = await lastEmail(email, "event.changed");
  expect(mail.subject).toContain(`Concert ${id}`);
  expect(mail.text).toContain(
    "Nouveau lieu : Le Hangar, Bruxelles (au lieu de La Madeleine, Bruxelles)",
  );
  await page.reload();
  await expect(note).toHaveCount(0);
  const told = page.getByText("Votre acheteur a été prévenu par e-mail le");
  await expect(told).toHaveCount(0); // sous ce qui a changé : le lieu
  await page.goto(`${eventUrl}/settings/venue`);
  await expect(told).toBeVisible();
});
