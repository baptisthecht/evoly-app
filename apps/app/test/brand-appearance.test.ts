import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { PDFDict, PDFDocument, PDFName } from "pdf-lib";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { customFontKey, type PlanFeature } from "@evoly/core";
import { db } from "@/lib/db";
import { GET as fontRoute } from "@/app/api/public/fonts/[id]/route";
import {
  customFontFile,
  deleteBrandFont,
  saveBrand,
  saveEventImages,
  saveEventTheme,
  themeForEvent,
  uploadFont,
  uploadImage,
} from "@/server/brand";
import type { OrgContext } from "@/server/context";
import { duplicateEvent } from "@/server/events";
import { buildTicketsPdf } from "@/server/ticketsPdf";
import { publicFileUrl } from "@/server/storage";

/** Personnalisation de la billetterie, côté serveur (RG-BRD-04 à RG-BRD-07). */

const rid = () => Math.random().toString(36).slice(2, 10);
const FEATURES: PlanFeature[] = ["BRANDING", "REMOVE_EVOLY_BRANDING"];
const font = (file: string) =>
  readFile(join(process.cwd(), file)).then((b) => new Uint8Array(b));
const image = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#1B4D8C" } })
    .png()
    .toBuffer()
    .then((b) => new Uint8Array(b));

async function setup(features: PlanFeature[] = FEATURES) {
  const id = rid();
  const user = await db.user.create({
    data: {
      name: "Camille Dupont",
      email: `perso.${id}@exemple.be`,
      emailVerified: true,
    },
  });
  const org = await db.organization.create({
    data: {
      name: `Asso ${id}`,
      slug: `asso-${id}`,
      subdomain: `asso-${id}`,
      country: "BE",
      currency: "EUR",
    },
  });
  const event = await db.event.create({
    data: {
      organizationId: org.id,
      slug: `bal-${id}`,
      publicCode: id.toUpperCase().slice(0, 8),
      title: "Bal des Lumières",
      currency: "EUR",
      timezone: "Europe/Brussels",
      startsAt: new Date(Date.now() + 86_400_000),
    },
  });
  const ctx = {
    organization: { id: org.id },
    user: { id: user.id },
    features,
  } as unknown as OrgContext;
  return { org, event, ctx };
}

describe("réglages de la marque et de l'événement (RG-BRD-04)", () => {
  it("disposition, style de couleurs et sections : contrôlés, inchangés quand le formulaire ne les envoie pas", async () => {
    const s = await setup();
    const base = { hideEvolyBranding: false };
    const saved = await saveBrand(s.ctx, {
      ...base,
      layout: "poster",
      colorStyle: "cobalt",
      pageSections: [{ key: "faq", visible: false }],
    });
    expect([saved.layout, saved.colorStyle]).toEqual(["poster", "cobalt"]);
    expect((saved.pageSections as { key: string }[]).map((x) => x.key)).toEqual(
      ["faq", "about", "photos", "venue", "organizer"],
    );
    // le formulaire d'avant n'envoie pas ces réglages : ils restent
    const again = await saveBrand(s.ctx, { ...base, primaryColor: "#7A1F35" });
    expect([again.layout, again.colorStyle, again.primaryColor]).toEqual([
      "poster",
      "cobalt",
      "#7A1F35",
    ]);
    expect(again.pageSections).not.toBeNull();
    const cleared = await saveBrand(s.ctx, {
      ...base,
      layout: null,
      colorStyle: "",
      pageSections: null,
    });
    expect([cleared.layout, cleared.colorStyle, cleared.pageSections]).toEqual([
      null,
      null,
      null,
    ]);
    for (const bad of [
      { layout: "sans" },
      { colorStyle: "automne" }, // « Automne » et « Élégante » ont disparu
      { pageSections: "about" as never },
    ])
      await expect(saveBrand(s.ctx, { ...base, ...bad })).rejects.toMatchObject(
        { code: "BRAND_THEME_INVALID" },
      );
  });

  it("polices : celles d'avant, les polices prêtes (texte seulement pour celles qui s'y prêtent), les siennes seulement (RG-BRD-06)", async () => {
    const s = await setup();
    const other = await setup();
    const base = { hideEvolyBranding: false };
    const mine = await uploadFont(
      s.ctx,
      await font("assets/fonts/Gloock-Regular.ttf"),
    );
    const theirs = await uploadFont(
      other.ctx,
      await font("assets/fonts/Gloock-Regular.ttf"),
    );
    const saved = await saveBrand(s.ctx, {
      ...base,
      headingFont: "gloock",
      bodyFont: "crimson-pro",
    });
    expect([saved.headingFont, saved.bodyFont]).toEqual([
      "gloock",
      "crimson-pro",
    ]);
    expect(
      (await saveBrand(s.ctx, { ...base, headingFont: "poppins" })).headingFont,
    ).toBe("poppins"); // une police d'avant reste valable
    expect(
      (
        await saveBrand(s.ctx, {
          ...base,
          headingFont: mine.key,
          bodyFont: mine.key,
        })
      ).bodyFont,
    ).toBe(mine.key);
    for (const bad of [
      { bodyFont: "gloock" }, // police de titres seulement
      { headingFont: theirs.key }, // police d'une autre organisation
      { headingFont: customFontKey("inconnue") },
      { headingFont: "comic-sans" },
    ])
      await expect(saveBrand(s.ctx, { ...base, ...bad })).rejects.toMatchObject(
        { code: "BRAND_THEME_INVALID" },
      );
    await expect(
      saveEventTheme(s.ctx, s.event.id, {
        useOrganization: false,
        headingFont: theirs.key,
      }),
    ).rejects.toMatchObject({ code: "BRAND_THEME_INVALID" });
  });

  it("texte du bouton : 24 signes au plus ; un texte plus long réglé avant la limite est gardé tel quel", async () => {
    const s = await setup();
    const base = { hideEvolyBranding: false };
    const long = "Je réserve ma place au bal"; // 26 signes
    expect(
      (await saveBrand(s.ctx, { ...base, buttonLabel: long })).buttonLabel,
    ).toBe(long.slice(0, 24));
    await db.organizationBrand.update({
      where: { organizationId: s.org.id },
      data: { buttonLabel: long }, // réglé avant la limite (40 signes alors)
    });
    expect(
      (await saveBrand(s.ctx, { ...base, buttonLabel: long })).buttonLabel,
    ).toBe(long);
    expect(
      (await saveBrand(s.ctx, { ...base, buttonLabel: `${long}s` }))
        .buttonLabel,
    ).toBe(long.slice(0, 24));
  });

  it("événement : ses propres réglages ; « style de l'organisation » les efface, sauf ce qui est derrière la page", async () => {
    const s = await setup();
    await saveEventTheme(s.ctx, s.event.id, {
      useOrganization: false,
      layout: "full",
      colorStyle: "yellow",
      pageSections: [{ key: "venue", visible: true }],
      pageBackground: "photo",
      buttonLabel: "Réserver",
    });
    let e = await db.event.findUniqueOrThrow({ where: { id: s.event.id } });
    expect([e.layout, e.colorStyle, e.pageBackground, e.buttonLabel]).toEqual([
      "full",
      "yellow",
      "photo",
      "Réserver",
    ]);
    await expect(
      saveEventTheme(s.ctx, s.event.id, {
        useOrganization: false,
        pageBackground: "video",
      }),
    ).rejects.toMatchObject({ code: "BRAND_THEME_INVALID" });
    // la forme et la police d'Evoly, écrites pour l'événement (vides, il suivrait la marque)
    await saveEventTheme(s.ctx, s.event.id, {
      useOrganization: false,
      radius: "evoly",
      headingFont: "stack-sans",
      bodyFont: "stack-sans",
    });
    e = await db.event.findUniqueOrThrow({ where: { id: s.event.id } });
    expect([e.radius, e.headingFont, e.bodyFont]).toEqual([
      "evoly",
      "stack-sans",
      "stack-sans",
    ]);
    await saveEventTheme(s.ctx, s.event.id, { useOrganization: true });
    e = await db.event.findUniqueOrThrow({ where: { id: s.event.id } });
    expect([e.layout, e.colorStyle, e.pageSections, e.buttonLabel]).toEqual([
      null,
      null,
      null,
      null,
    ]);
    expect(e.pageBackground).toBe("photo");
  });

  it("couleurs d'un événement : son style prêt et ses trois couleurs ensemble ; sans style prêt, couleur par couleur comme avant (RG-BRD-07)", () => {
    const brand = {
      colorStyle: "wine",
      primaryColor: "#7A1F35",
      accentColor: "#C4405F",
      backgroundColor: "#FFF7F0",
      headingFont: "gloock",
      layout: "poster",
    };
    // l'événement choisit « Cobalt » : les couleurs de la marque ne s'y mêlent pas
    expect(
      themeForEvent(brand, { colorStyle: "cobalt", primaryColor: "#1E6BFF" }),
    ).toMatchObject({
      colorStyle: "cobalt",
      primaryColor: "#1E6BFF",
      accentColor: null,
      backgroundColor: null,
      headingFont: "gloock",
      layout: "poster",
    });
    // un événement réglé avant les styles prêts garde son rendu
    expect(
      themeForEvent(brand, { primaryColor: "#1E6BFF", layout: "" }),
    ).toMatchObject({
      colorStyle: "wine",
      primaryColor: "#1E6BFF",
      accentColor: "#C4405F",
      layout: "poster",
    });
    expect(themeForEvent(null, { layout: "banner" })).toEqual({
      layout: "banner",
    });
    expect(themeForEvent(null, { layout: null })).toBeNull();
  });
});

describe("images d'un événement (RG-BRD-04)", () => {
  it("photo, affiche et photos en plus : réduites, pour un événement de l'organisation", async () => {
    const s = await setup();
    const other = await setup();
    await expect(
      uploadImage(s.ctx, "poster", await image(40, 40), other.event.id),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    const sizes = [];
    for (const [kind, w, h] of [
      ["cover", 3000, 100],
      ["poster", 1000, 3000],
      ["gallery", 2500, 2500],
    ] as const) {
      const url = await uploadImage(s.ctx, kind, await image(w, h), s.event.id);
      expect(url).toMatch(
        new RegExp(`/events/${s.event.id}/${kind}-[a-z0-9]+\\.png$`),
      );
      const key = url.slice(publicFileUrl("").length);
      const bytes = await readFile(
        join(process.env.UPLOADS_DIR ?? "/tmp/evoly-uploads", key),
      );
      const meta = await sharp(bytes).metadata();
      sizes.push([meta.width, meta.height]);
    }
    expect(sizes).toEqual([
      [2400, 80],
      [800, 2400],
      [2000, 2000],
    ]);
  });

  it("enregistrement : ses fichiers ou ceux qu'il a déjà ; jamais une adresse extérieure ; 12 photos en plus au plus", async () => {
    const s = await setup();
    const own = (kind: string, n: number) =>
      publicFileUrl(`events/${s.event.id}/${kind}-${n}.jpg`);
    const inherited = publicFileUrl("events/autre-evenement/cover-1.jpg");
    await db.event.update({
      where: { id: s.event.id },
      data: { coverImageUrl: inherited }, // copie d'un autre événement
    });
    const saved = await saveEventImages(s.ctx, s.event.id, {
      coverImageUrl: inherited,
      posterImageUrl: own("poster", 1),
      galleryImageUrls: [
        own("gallery", 1),
        own("gallery", 2),
        own("gallery", 1),
      ],
    });
    expect(saved).toEqual({
      coverImageUrl: inherited,
      posterImageUrl: own("poster", 1),
      galleryImageUrls: [own("gallery", 1), own("gallery", 2)],
    });
    // un champ absent reste inchangé ; vide, il est retiré
    expect(
      await saveEventImages(s.ctx, s.event.id, { posterImageUrl: null }),
    ).toMatchObject({ coverImageUrl: inherited, posterImageUrl: null });
    for (const input of [
      { coverImageUrl: "https://ailleurs.example/photo.jpg" },
      {
        galleryImageUrls: [
          publicFileUrl("events/autre-evenement/gallery-1.jpg"),
        ],
      },
    ])
      await expect(
        saveEventImages(s.ctx, s.event.id, input),
      ).rejects.toMatchObject({ code: "UPLOAD_INVALID" });
    await expect(
      saveEventImages(s.ctx, s.event.id, {
        galleryImageUrls: Array.from({ length: 13 }, (_, i) =>
          own("gallery", i),
        ),
      }),
    ).rejects.toMatchObject({ code: "EVENT_GALLERY_LIMIT" });
    await expect(
      saveEventImages((await setup()).ctx, s.event.id, {
        posterImageUrl: null,
      }),
    ).rejects.toMatchObject({ code: "EVENT_NOT_FOUND" });
  });

  it("la copie d'un événement garde toute son apparence (RG-EVT-07)", async () => {
    const s = await setup();
    const sections = [{ key: "venue", visible: false }];
    await db.event.update({
      where: { id: s.event.id },
      data: {
        layout: "poster",
        colorStyle: "sky",
        pageSections: sections,
        posterImageUrl: "https://cdn.test/affiche.jpg",
        galleryImageUrls: ["https://cdn.test/1.jpg"],
        pageBackground: "photo",
        headingFont: "national-park",
        backgroundColor: "#DDF2FF",
        radius: "soft",
        buttonLabel: "Réserver",
      },
    });
    const copy = await duplicateEvent(s.ctx, s.event.id);
    const e = await db.event.findUniqueOrThrow({ where: { id: copy.id } });
    expect(e).toMatchObject({
      layout: "poster",
      colorStyle: "sky",
      pageSections: sections,
      posterImageUrl: "https://cdn.test/affiche.jpg",
      galleryImageUrls: ["https://cdn.test/1.jpg"],
      pageBackground: "photo",
      headingFont: "national-park",
      backgroundColor: "#DDF2FF",
      radius: "soft",
      buttonLabel: "Réserver",
    });
  });
});

describe("polices importées (RG-BRD-06)", () => {
  it("TTF et WOFF2 reconnus et lus ; leur nom vient de la police ; servies à la même adresse que les pages", async () => {
    const s = await setup();
    const ttf = await uploadFont(
      s.ctx,
      await font("assets/fonts/YoungSerif-Regular.ttf"),
      "ma-police.ttf",
    );
    expect(ttf).toMatchObject({ name: "Young Serif", key: `custom:${ttf.id}` });
    const woff2 = await uploadFont(
      s.ctx,
      await font("public/fonts/stack-sans/stack-sans-text.woff2"),
    );
    const row = await db.brandFont.findUniqueOrThrow({
      where: { id: woff2.id },
    });
    expect(row.format).toBe("woff2");
    expect(row.fileUrl).toMatch(
      new RegExp(`/orgs/${s.org.id}/fonts/[a-z0-9]+\\.woff2$`),
    );
    const served = await fontRoute(new Request("http://localhost/"), {
      params: Promise.resolve({ id: woff2.id }),
    });
    expect(served.status).toBe(200);
    expect(served.headers.get("content-type")).toBe("font/woff2");
    expect(served.headers.get("cache-control")).toContain("immutable");
    expect(new Uint8Array(await served.arrayBuffer())).toEqual(
      await font("public/fonts/stack-sans/stack-sans-text.woff2"),
    );
    for (const id of ["inconnue0000", "../../etc"])
      expect(
        (
          await fontRoute(new Request("http://localhost/"), {
            params: Promise.resolve({ id }),
          })
        ).status,
      ).toBe(404);
    expect(await customFontFile("inconnue0000")).toBeNull();
  });

  it("refusée : autre chose qu'une police, une police abîmée, trop lourde, au-delà de 10, sans l'offre", async () => {
    const s = await setup();
    const garbage = new Uint8Array(400).fill(7);
    garbage.set([0x4f, 0x54, 0x54, 0x4f]); // « OTTO » sans tables
    await expect(uploadFont(s.ctx, garbage)).rejects.toMatchObject({
      code: "UPLOAD_FONT_TYPE",
    });
    await expect(uploadFont(s.ctx, await image(10, 10))).rejects.toMatchObject({
      code: "UPLOAD_FONT_TYPE",
    });
    await expect(
      uploadFont(s.ctx, new Uint8Array(2_000_001)),
    ).rejects.toMatchObject({ code: "UPLOAD_TOO_LARGE" });
    await expect(
      uploadFont(
        (await setup([])).ctx,
        await font("assets/fonts/Gloock-Regular.ttf"),
      ),
    ).rejects.toMatchObject({ code: "PRO_REQUIRED" });
    await db.brandFont.createMany({
      data: Array.from({ length: 10 }, (_, i) => ({
        organizationId: s.org.id,
        name: `Police ${i}`,
        fileUrl: `https://cdn.test/${i}.ttf`,
        format: "ttf",
      })),
    });
    await expect(
      uploadFont(s.ctx, await font("assets/fonts/Gloock-Regular.ttf")),
    ).rejects.toMatchObject({ code: "BRAND_FONTS_LIMIT" });
  });

  it("retirée : la marque et les événements qui l'avaient reprennent leur police par défaut", async () => {
    const s = await setup();
    const f = await uploadFont(
      s.ctx,
      await font("assets/fonts/NationalPark-Bold.ttf"),
    );
    await saveBrand(s.ctx, {
      hideEvolyBranding: false,
      headingFont: f.key,
      bodyFont: "crimson-pro",
    });
    await saveEventTheme(s.ctx, s.event.id, {
      useOrganization: false,
      headingFont: "young-serif",
      bodyFont: f.key,
    });
    await expect(
      deleteBrandFont((await setup()).ctx, f.id),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await deleteBrandFont(s.ctx, f.id);
    const brand = await db.organizationBrand.findUniqueOrThrow({
      where: { organizationId: s.org.id },
    });
    const e = await db.event.findUniqueOrThrow({ where: { id: s.event.id } });
    expect([
      brand.headingFont,
      brand.bodyFont,
      e.headingFont,
      e.bodyFont,
    ]).toEqual([null, "crimson-pro", "young-serif", null]);
    expect(await db.brandFont.findUnique({ where: { id: f.id } })).toBeNull();
    expect(await customFontFile(f.id)).toBeNull();
  });

  it("police importée sur le nom de l'événement du billet PDF (RG-BRD-05) ; retirée : Stack Sans", async () => {
    const s = await setup();
    const f = await uploadFont(
      s.ctx,
      await font("assets/fonts/BigShoulders-Bold.ttf"),
    );
    const pdfFonts = async (headingFont: string) => {
      const bytes = await buildTicketsPdf({
        locale: "fr",
        brand: {
          name: "Cercle",
          color: "#1e6bff",
          accent: null,
          logo: null,
          initial: "C",
          evoly: false,
          headingFont,
          poweredBy: true,
          contact: null,
        },
        event: {
          title: "Gala de printemps",
          startsAt: new Date("2027-02-20T19:00:00Z"),
          timezone: "Europe/Brussels",
          venue: "La Madeleine, Bruxelles",
          address: null,
          refund: null,
        },
        reference: "EVO-AB12-CD34",
        pages: [
          {
            kind: "ticket",
            code: "EVO-TICKET-0001-QRCODE",
            shortCode: "AB12CD34",
            type: "Entrée · Gratuit",
            free: true,
            holder: "Léa Martin",
            index: [1, 1],
          },
        ],
      });
      // noms des polices intégrées
      const doc = await PDFDocument.load(bytes);
      const names: string[] = [];
      for (const [, obj] of doc.context.enumerateIndirectObjects())
        if (
          obj instanceof PDFDict &&
          obj.get(PDFName.of("Type")) === PDFName.of("Font")
        )
          names.push(String(obj.get(PDFName.of("BaseFont"))));
      return names.join(" ");
    };
    expect(await pdfFonts(f.key)).toMatch(/BigShoulders/);
    await deleteBrandFont(s.ctx, f.id);
    const after = await pdfFonts(f.key);
    expect(after).not.toMatch(/BigShoulders/);
    expect(after).toMatch(/StackSansHeadline/);
  });
});
