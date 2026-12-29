import { expect, test, type Locator, type Page } from "./fixtures";
import { organizer, sql, uid } from "./helpers";

// le lieu choisi au téléphone (RG-EVT-18), sur la création rapide d'evoly.me/start puis dans les réglages d'un événement ;
// l'écran de Safari sur un iPhone, barres comprises. Le clavier ne se simule pas : la partie visible de l'écran
// (visualViewport) prend la hauteur qu'il lui laisse. La page ne raccourcit pas pour autant, comme sur Android
const SITE = "http://localhost:3000";
const ECRAN = 664;
test.use({ viewport: { width: 390, height: ECRAN } });
test.beforeEach(({ isMobile }) =>
  test.skip(!isMobile, "le clavier du téléphone"),
);

const LIEUX = [
  "La Madeleine",
  "Église de la Madeleine",
  "Théâtre de la Madeleine",
  "Salle Madeleine",
  "Halle de la Madeleine",
].map((name, i) => ({
  id: `parcours-${i}`,
  kind: "venue",
  name,
  addressLine1: `${i + 1} rue Royale`,
  postalCode: "75008",
  city: "Paris",
  country: "FR",
  detail: `${i + 1} rue Royale, 75008 Paris`,
  lat: 48.87,
  lon: 2.32,
}));

/** Le clavier s'ouvre et laisse voir `visible` pixels de la page ; sans hauteur, il se ferme. */
const clavier = (page: Page, visible = ECRAN) =>
  page.evaluate((h) => {
    Object.defineProperty(visualViewport, "height", {
      configurable: true,
      value: h,
    });
    visualViewport!.dispatchEvent(new Event("resize"));
  }, visible);
/** Le champ et chaque lieu de la liste se voient : dans la partie visible, et rien ne passe devant. */
const toutSeVoit = (champ: Locator, lieux: Locator) =>
  expect
    .poll(async () => {
      const cache = (el: Element) => {
        const r = el.getBoundingClientRect();
        const devant = document.elementFromPoint(
          r.left + r.width / 2,
          r.top + r.height / 2,
        );
        return r.top < 0 ||
          r.bottom > visualViewport!.height ||
          !(devant && (el.contains(devant) || devant.contains(el)))
          ? [el.textContent || el.id]
          : [];
      };
      return [
        ...(await champ.evaluate(cache)),
        ...(await Promise.all(
          (await lieux.all()).map((l) => l.evaluate(cache)),
        )),
      ].flat();
    })
    .toEqual([]);
/** Le doigt fait défiler la page. */
const defiler = async (page: Page, x: number, y: number) =>
  (await page.context().newCDPSession(page)).send(
    "Input.synthesizeScrollGesture",
    { x, y, yDistance: -40, gestureSourceType: "touch", speed: 400 },
  );

async function auTelephone(
  page: Page,
  champ: Locator,
  vide: Locator,
  visible: number,
) {
  const lieux = page.getByRole("option");
  await champ.tap();
  await clavier(page, visible);
  await champ.pressSequentially("Madeleine");
  await expect(lieux).toHaveCount(LIEUX.length);
  await toutSeVoit(champ, lieux);

  // le clavier se ferme : la liste reste ; la page qu'on fait défiler ne la ferme pas non plus
  await champ.blur();
  await clavier(page);
  await page.waitForTimeout(500);
  await toutSeVoit(champ, lieux);
  const b = (await lieux.last().boundingBox())!;
  await defiler(page, b.x + 40, b.y + b.height / 2);
  await expect(lieux).toHaveCount(LIEUX.length);

  // un toucher à côté la ferme ; retoucher le champ la ramène, au-dessus du clavier
  await vide.tap();
  await expect(lieux).toHaveCount(0);
  await champ.tap();
  await expect(lieux).toHaveCount(LIEUX.length);
  await clavier(page, visible);
  await page.waitForTimeout(500);
  await toutSeVoit(champ, lieux);
}

test("création rapide : la liste des lieux reste sous les yeux quand le clavier se ferme, et se rouvre d'un toucher (RG-EVT-18)", async ({
  page,
}) => {
  let attente = 0;
  await page.route(/\/api\/start\/lieux\?/, async (r) => {
    await new Promise((fini) => setTimeout(fini, attente));
    await r.fulfill({
      headers: {
        "access-control-allow-origin": SITE,
        "access-control-allow-credentials": "true",
      },
      json: { lieux: LIEUX },
    });
  });
  const date = new Date(Date.now() + 60 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  await page.goto(
    `${SITE}/start/?${new URLSearchParams({ evenement: `Bal ${uid()}`, date, prix: "0", depuis: "accueil" })}`,
  );
  await page.locator('[data-step="heure"] [data-v="20:00"]').click();
  const champ = page.locator("#l-lieu");
  // ici, l'en-tête reste collé en haut : il lui faut ses 56 px
  await auTelephone(page, champ, page.locator('[data-step="lieu"] .pf-q'), 420);

  // un écran très court : la liste s'arrête au clavier et défile en elle-même
  await clavier(page, 280);
  await expect
    .poll(() =>
      page
        .getByRole("listbox")
        .evaluate((el) => Math.ceil(el.getBoundingClientRect().bottom)),
    )
    .toBeLessThanOrEqual(280);
  await expect(page.getByRole("option").first()).toBeInViewport({ ratio: 1 });
  await clavier(page);

  // une réponse lente, qui arrive après la fermeture du clavier, s'affiche quand même
  attente = 600;
  await champ.fill("Madel");
  await expect(page.getByRole("option")).toHaveCount(LIEUX.length);
  await champ.press("Escape");
  await champ.fill("Madeleine Paris");
  await page.waitForTimeout(300);
  await champ.blur();
  await clavier(page);
  await expect(page.getByRole("option")).toHaveCount(LIEUX.length);

  // le lieu choisi, la question suivante ; revenu, toucher le champ ne rouvre pas la liste
  await page.getByRole("option", { name: /Salle Madeleine/ }).tap();
  await expect(page.locator("#c-mail")).toBeVisible();
  await page.getByRole("button", { name: "Retour" }).tap();
  await expect(champ).toHaveValue(/Salle Madeleine/);
  await champ.tap();
  await page.waitForTimeout(900);
  await expect(page.getByRole("option")).toHaveCount(0);
});

test("réglages d'un événement : la même liste, au-dessus des onglets ; « En ligne » puis « Sur place » rend l'adresse (RG-EVT-18, RG-EVT-01)", async ({
  page,
}) => {
  const { id, slug } = await organizer(page);
  const title = `Concert ${id}`;
  await page.route(/\/api\/places\?/, (r) =>
    r.fulfill({ json: { places: LIEUX } }),
  );
  await page.goto(`/o/${slug}/events/new`);
  await page.getByLabel("Titre").fill(title);
  await page.getByLabel("Nom du lieu").fill("Halle aux draps");
  await page.getByLabel("Ville").fill("Lille");
  await page.getByLabel("Nom du tarif").fill("Entrée");
  await page.getByLabel(/^Prix/).fill("0");
  await page.getByRole("button", { name: "Créer le brouillon" }).click();
  await page.waitForURL(/\/events\/c[a-z0-9]{20,}$/);
  await page.goto(`${page.url()}/settings/venue`);
  const stored = () =>
    sql(
      `select "locationType" || '|' || coalesce("locationName", '') || '|' || coalesce(city, '') || '|' || coalesce("onlineUrl", '') from "Event" where title = '${title}'`,
    );

  // l'adresse enregistrée revient, même après un enregistrement « En ligne », qui l'enlève de l'événement
  await page.getByText("En ligne", { exact: true }).tap();
  await expect(page.getByLabel("Nom du lieu")).toBeHidden();
  await page.locator("#onlineUrl").fill("https://exemple.fr/direct");
  await expect.poll(stored).toBe("ONLINE|||https://exemple.fr/direct");
  await expect(page.locator("#save-status")).toHaveText("Enregistré");
  await page.getByText("Sur place", { exact: true }).tap();
  await expect(page.locator("#onlineUrl")).toBeHidden();
  await expect(page.getByLabel("Nom du lieu")).toHaveValue("Halle aux draps");
  await expect(page.getByLabel("Ville")).toHaveValue("Lille");
  await expect.poll(stored).toBe("PHYSICAL|Halle aux draps|Lille|");

  // toucher un lieu déjà enregistré ne cherche rien ; un autre nom, si
  const name = page.getByLabel("Nom du lieu");
  await name.tap();
  await page.waitForTimeout(500);
  await expect(page.getByRole("option")).toHaveCount(0);
  await name.fill("");
  await auTelephone(
    page,
    name,
    page.locator("h3", { hasText: "Le lieu" }),
    364,
  );
  await page.getByRole("option", { name: /Salle Madeleine/ }).tap();
  await expect(name).toHaveValue("Salle Madeleine");
  await expect.poll(stored).toBe("PHYSICAL|Salle Madeleine|Paris|");
  await expect(page.getByRole("option")).toHaveCount(0);
});
