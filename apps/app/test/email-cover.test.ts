import { contrastRatio } from "@evoly/ui";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { GET as coverImage } from "@/app/api/email/cover/[file]/route";
import { db } from "@/lib/db";
import { COVER_MAX, darken, eventImage } from "@/server/email/cover";
import { DAY } from "@/server/email/render";
import { putPublicFile } from "@/server/storage";
import { imageVersion } from "@/server/wallet/images";

const rid = () => Math.random().toString(36).slice(2, 10);

/** Une image pleine de la couleur voulue. */
const plain = (w: number, h: number, color: string) =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${color}"/></svg>`,
    ),
  )
    .png()
    .toBuffer()
    .then((b) => new Uint8Array(b));

/** Le canal le plus clair d'une image et sa taille. */
async function brightest(bytes: Uint8Array) {
  const img = sharp(Buffer.from(bytes));
  const { width, height, format } = await img.metadata();
  const { channels } = await img.stats();
  return {
    width,
    height,
    format,
    max: Math.max(...channels.slice(0, 3).map((c) => c.max)),
  };
}

/** Le fond de l'en-tête sur un pixel gris de l'image : le voile de la couleur sombre à 45 % (gabarit `render.ts`). */
function veiled(pixel: number, base: string) {
  const b = [1, 3, 5].map((i) => parseInt(base.slice(i, i + 2), 16));
  const c = b.map((x) => Math.round(pixel * 0.55 + x * 0.45));
  return `#${c.map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

describe("image de l'événement dans l'en-tête des e-mails (RG-BRD-02)", () => {
  it("l'adresse suit l'image importée ; rien sans image", () => {
    expect(eventImage(null)).toBeNull();
    expect(eventImage({ id: "ev1", coverImageUrl: null })).toBeNull();
    const url = "https://exemple.be/affiche.jpg";
    const img = eventImage({ id: "abcdefghij12", coverImageUrl: url });
    expect(img?.dark).toMatch(
      new RegExp(`/api/email/cover/abcdefghij12-${imageVersion(url)}\\.jpg$`),
    );
    expect(img?.dark).not.toContain("?");
  });

  it("une image toute blanche est assombrie jusqu'au plafond : le blanc et le gris des lignes restent lisibles", async () => {
    const out = await brightest(
      await darken(await plain(1600, 900, "#ffffff")),
    );
    expect(out.format).toBe("jpeg");
    expect(out.width).toBe(1040);
    expect(out.height).toBe(585);
    expect(out.max).toBeLessThanOrEqual(COVER_MAX + 3); // la compression JPEG peut ajouter un peu
    /* L'encre d'Evoly et des teintes sombres d'organisateurs (lie-de-vin, jaune, bleu). */
    for (const base of [DAY.ink, "#2a0b16", "#1f1a06", "#0b1a3a"]) {
      const bg = veiled(COVER_MAX + 3, base);
      expect(contrastRatio("#ffffff", bg)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(DAY.strong, bg)).toBeGreaterThanOrEqual(4.75);
    }
  });

  it("une image sombre n'est pas assombrie davantage ; une petite image n'est pas agrandie", async () => {
    const out = await brightest(await darken(await plain(400, 300, "#203050")));
    expect(out.width).toBe(400);
    expect(out.max).toBeLessThan(COVER_MAX - 40);
    expect(out.max).toBeGreaterThan(20);
  });

  it("la route sert l'image assombrie, en cache long ; une version périmée, un nom inconnu ou un événement sans image : 404", async () => {
    const id = rid();
    const org = await db.organization.create({
      data: {
        name: `Cercle ${id}`,
        slug: `cercle-${id}`,
        subdomain: `cercle-${id}`,
        country: "BE",
        currency: "EUR",
        timezone: "Europe/Brussels",
        locale: "fr",
      },
    });
    const cover = await putPublicFile(
      `orgs/${org.id}/cover-${rid()}.png`,
      await plain(1200, 630, "#ffd43b"),
      "image/png",
    );
    const event = await db.event.create({
      data: {
        organizationId: org.id,
        slug: `bal-${id}`,
        publicCode: id.toUpperCase().slice(0, 8),
        title: `Bal ${id}`,
        currency: "EUR",
        timezone: "Europe/Brussels",
        startsAt: new Date(Date.now() + 9 * 86_400_000),
        status: "PUBLISHED",
        coverImageUrl: cover,
      },
    });
    const get = (file: string) =>
      coverImage(new Request(`http://localhost/api/email/cover/${file}`), {
        params: Promise.resolve({ file }),
      });
    const file = eventImage(event)!.dark.split("/").pop()!;
    const res = await get(file);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/jpeg");
    expect(res.headers.get("cache-control")).toContain("immutable");
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect((await brightest(bytes)).max).toBeLessThanOrEqual(COVER_MAX + 3);
    expect((await get(file)).status).toBe(200); // depuis le cache

    expect((await get(`${event.id}-000000000000.jpg`)).status).toBe(404);
    expect((await get(`${event.id}.jpg`)).status).toBe(404);
    expect((await get(`../${file}`)).status).toBe(404);
    expect((await get(`zzzzzzzzzzzz-${file.split("-")[1]}`)).status).toBe(404);
    await db.event.update({
      where: { id: event.id },
      data: { coverImageUrl: null },
    });
    expect((await get(file)).status).toBe(404);
  });
});
