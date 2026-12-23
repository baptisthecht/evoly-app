import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { GET as posterRoute } from "@/app/api/email/poster/[file]/route";
import { db } from "@/lib/db";
import { emailBrandFor } from "@/server/email/brand";
import { POSTER, eventPoster } from "@/server/email/cover";
import { mailBrand, renderEmail } from "@/server/email/mail";
import type { Mail } from "@/server/email/render";
import { putPublicFile } from "@/server/storage";
import { imageVersion } from "@/server/wallet/images";

// RG-BRD-05 : les e-mails aux acheteurs prennent de la personnalisation la couleur du bouton, la police des titres, le
// logo, et en haut ce que montre la page de l'événement (la photo en bannière ou en plein écran, l'affiche en
// vignette), dans la limite de la maquette validée des e-mails.

const rid = () => Math.random().toString(36).slice(2, 10);
const png = (w: number, h: number, rgb: [number, number, number]) =>
  sharp({
    create: {
      width: w,
      height: h,
      channels: 3,
      background: { r: rgb[0], g: rgb[1], b: rgb[2] },
    },
  })
    .png()
    .toBuffer()
    .then((b) => new Uint8Array(b));
const stored = async (orgId: string, kind: string, bytes: Uint8Array) =>
  putPublicFile(`orgs/${orgId}/${kind}-${rid()}.png`, bytes, "image/png");

async function organisateur(brand: Record<string, unknown> = {}) {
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
  await db.organizationBrand.create({
    data: { organizationId: org.id, ...brand },
  });
  return org;
}
async function soiree(organizationId: string, data: Record<string, unknown>) {
  const id = rid();
  return db.event.create({
    data: {
      organizationId,
      slug: `soiree-${id}`,
      publicCode: id.toUpperCase().slice(0, 8),
      title: `Soirée ${id}`,
      currency: "EUR",
      timezone: "Europe/Brussels",
      startsAt: new Date(Date.now() + 9 * 86_400_000),
      status: "PUBLISHED",
      ...data,
    },
  });
}
/** Un e-mail avec la place d'une image et le récapitulatif de l'événement, rendu avec la marque donnée. */
const rendered = (
  brand: Awaited<ReturnType<typeof emailBrandFor>>,
  image: { dark: string } | null = {
    dark: "https://exemple.be/couverture.jpg",
  },
) =>
  renderEmail({
    lang: "fr",
    subject: "Vos billets",
    brand: mailBrand(brand, { organizationName: "Cercle" }),
    image,
    blocks: [
      { t: "title", text: "Vos billets sont prêts" },
      {
        t: "sum",
        event: { name: "Bal des Lumières", lines: ["Samedi 9 janvier"] },
        rows: [["Fosse", "12,00 €"]],
      },
    ],
    footer: [],
  } as unknown as Mail).html;

describe("e-mails aux acheteurs : la personnalisation (RG-BRD-05)", () => {
  it("couleur du bouton : la sienne, sinon la teinte du style prêt (celle du billet) ; l'événement remplace la marque ; Evoly garde son thème", async () => {
    const org = await organisateur({ colorStyle: "cobalt" });
    expect((await emailBrandFor(org.id)).accent).toBe("#1e6bff");
    const vin = await soiree(org.id, { colorStyle: "wine" });
    expect((await emailBrandFor(org.id, vin.id)).accent).toBe("#7a1f35");
    const vert = await soiree(org.id, { accentColor: "#0E4D3A" });
    expect((await emailBrandFor(org.id, vert.id)).accent).toBe("#0E4D3A");
    // un événement d'une autre organisation ne change rien
    const autre = await organisateur();
    const ailleurs = await soiree(autre.id, { colorStyle: "yellow" });
    expect((await emailBrandFor(org.id, ailleurs.id)).accent).toBe("#1e6bff");
    const evoly = await organisateur({ colorStyle: "evoly" });
    expect((await emailBrandFor(evoly.id)).accent).toBeNull();
    // la couleur de l'événement passée par l'e-mail ne l'emporte plus sur celle que la marque a lue avec lui
    const b = await emailBrandFor(org.id, vin.id);
    const m = mailBrand(b, { organizationName: "x", eventColor: "#ff0000" });
    expect(m.kind === "org" && m.color).toBe("#7a1f35");
  });

  it("police des titres : une police prête avec son fichier et sa police proche ; une police importée, servie par l'application ; Stack Sans : celle d'Evoly", async () => {
    const young = await emailBrandFor(
      (await organisateur({ headingFont: "young-serif", colorStyle: "cobalt" }))
        .id,
    );
    expect(young.titleFont).toMatchObject({ face: "'Young Serif'", scale: 1 });
    expect(young.titleFont?.near).toMatch(/serif$/);
    const html = rendered(young);
    expect(html).toContain("@font-face{font-family:'Young Serif';src:url(");
    expect(html).toContain(
      "/fonts/brand/YoungSerif-Regular.woff) format('woff')",
    );
    expect(html).toContain("font-family:'Young Serif',");
    const big = await emailBrandFor(
      (await organisateur({ headingFont: "big-shoulders" })).id,
    );
    expect(big.titleFont?.scale).toBe(1.3);
    expect(
      (
        await emailBrandFor(
          (await organisateur({ headingFont: "stack-sans" })).id,
        )
      ).titleFont,
    ).toBeNull();
    const org = await organisateur({ colorStyle: "cobalt" });
    const font = await db.brandFont.create({
      data: {
        organizationId: org.id,
        name: "Maison",
        fileUrl: "https://exemple.be/maison.woff2",
        format: "woff2",
      },
    });
    await db.organizationBrand.update({
      where: { organizationId: org.id },
      data: { headingFont: `custom:${font.id}` },
    });
    const custom = await emailBrandFor(org.id);
    expect(custom.titleFont?.face).toBe(`'Evoly ${font.id}'`);
    expect(custom.titleFont?.css).toContain(
      `/api/public/fonts/${font.id}) format('woff2')`,
    );
    // la police d'une autre organisation n'est jamais lue
    const autre = await organisateur({ headingFont: `custom:${font.id}` });
    expect((await emailBrandFor(autre.id)).titleFont).toBeNull();
  });

  it("haut de l'e-mail : la photo en bannière et en plein écran ; l'affiche en vignette ; en-tête de couleur ou sans l'image demandée : rien", async () => {
    const org = await organisateur({ colorStyle: "cobalt" });
    const photo = await stored(
      org.id,
      "photo",
      await png(1200, 600, [40, 90, 160]),
    );
    const affiche = await stored(
      org.id,
      "affiche",
      await png(600, 900, [200, 40, 80]),
    );
    const look = async (data: Record<string, unknown>) =>
      (await emailBrandFor(org.id, (await soiree(org.id, data)).id)).look;
    for (const layout of ["banner", "full"]) {
      const l = await look({
        layout,
        coverImageUrl: photo,
        posterImageUrl: affiche,
      });
      expect(l?.image?.dark, layout).toMatch(
        /\/api\/email\/cover\/[a-z0-9]+-[0-9a-f]{12}\.jpg$/,
      );
      expect(l?.poster, layout).toBeNull();
    }
    const p = await look({
      layout: "poster",
      coverImageUrl: photo,
      posterImageUrl: affiche,
    });
    expect(p).toMatchObject({ image: null });
    expect(p?.poster).toMatch(
      /\/api\/email\/poster\/[a-z0-9]+-[0-9a-f]{12}\.png$/,
    );
    for (const data of [
      { layout: "color", coverImageUrl: photo, posterImageUrl: affiche },
      { layout: "poster", coverImageUrl: photo },
      { layout: "banner", posterImageUrl: affiche },
      {},
    ])
      expect(await look(data), JSON.stringify(data)).toEqual({
        image: null,
        poster: null,
      });
    // la disposition de la marque vaut pour ses événements qui n'en ont pas
    await db.organizationBrand.update({
      where: { organizationId: org.id },
      data: { layout: "poster" },
    });
    expect((await look({ posterImageUrl: affiche }))?.poster).toBeTruthy();
    // sans événement, rien ne change dans l'e-mail
    expect((await emailBrandFor(org.id)).look).toBeUndefined();
  });

  it("l'affiche en vignette à gauche du nom et de la date de l'événement, dans l'en-tête ; la photo n'y est que si la page l'a en haut", async () => {
    const org = await organisateur({ colorStyle: "cobalt" });
    const affiche = await stored(
      org.id,
      "affiche",
      await png(600, 900, [200, 40, 80]),
    );
    const ev = await soiree(org.id, {
      layout: "poster",
      posterImageUrl: affiche,
    });
    const html = rendered(await emailBrandFor(org.id, ev.id));
    expect(html).toMatch(
      /<img src="[^"]+\/api\/email\/poster\/[a-z0-9]+-[0-9a-f]{12}\.png" width="64" height="80" alt=""/,
    );
    expect(html).toContain("Bal des Lumières");
    expect(html).not.toContain("couverture.jpg");
    // sans événement : l'image que l'e-mail donne reste, sans vignette
    const sans = rendered(await emailBrandFor(org.id));
    expect(sans).toContain("couverture.jpg");
    expect(sans).not.toContain("/api/email/poster/");
  });

  it("la vignette servie : l'affiche entière, coins arrondis, au double de la case ; adresse périmée ou inconnue : 404", async () => {
    const org = await organisateur();
    const affiche = await stored(
      org.id,
      "affiche",
      await png(600, 900, [200, 40, 80]),
    );
    const ev = await soiree(org.id, { posterImageUrl: affiche });
    const url = eventPoster(ev)!;
    const file = url.split("/").pop()!;
    const res = await posterRoute(new Request(url), {
      params: Promise.resolve({ file }),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toContain("immutable");
    const img = sharp(Buffer.from(await res.arrayBuffer()));
    const { data, info } = await img
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect([info.width, info.height]).toEqual([POSTER.w * 2, POSTER.h * 2]);
    const at = (x: number, y: number) =>
      data[(y * info.width + x) * info.channels + 3];
    expect(at(0, 0)).toBe(0); // coin arrondi, transparent
    expect(at(10, 80)).toBe(255); // l'affiche
    expect(at(info.width - 1, 80)).toBe(0); // 2:3 dans une case de 4:5 : calée à gauche
    for (const bad of [
      `${ev.id}-${"0".repeat(12)}.png`,
      `${ev.id}-${imageVersion(affiche)}.jpg`,
      "../secret.png",
    ]) {
      const r = await posterRoute(new Request(url), {
        params: Promise.resolve({ file: bad }),
      });
      expect(r.status, bad).toBe(404);
    }
  });
});
