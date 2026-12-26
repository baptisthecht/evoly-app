import { describe, expect, it } from "vitest";
import {
  appearanceFor,
  COLOR_STYLE_TICKET,
  COLOR_STYLES,
  customFontId,
  customFontKey,
  DEFAULT_SECTIONS,
  effectiveLayout,
  FONT_FILE_TYPES,
  isColorStyle,
  isCustomized,
  isFontFormat,
  isPageBackground,
  isPageFont,
  isPageLayout,
  normalizeSections,
  PAGE_FONTS,
  sniffFont,
  stylePalette,
  ticketLook,
} from "../src/appearance";

describe("personnalisation de la billetterie (RG-BRD-04 à RG-BRD-07)", () => {
  it("valeurs permises : dispositions, styles prêts, fond, polices prêtes, formats de police (RG-BRD-04)", () => {
    expect(["color", "banner", "poster", "full"].every(isPageLayout)).toBe(
      true,
    );
    expect(isPageLayout("sans")).toBe(false);
    expect(isPageLayout(null)).toBe(false);
    expect(COLOR_STYLES.every(isColorStyle)).toBe(true);
    expect(isColorStyle("automne")).toBe(false); // « Automne » et « Élégante » retirés
    expect(isPageBackground("photo")).toBe(true);
    expect(isPageBackground("video")).toBe(false);
    expect(isPageFont("young-serif")).toBe(true);
    expect(isPageFont("poppins")).toBe(false); // une police d'avant reste valable par @evoly/ui, pas ici
    expect(isPageFont("toString")).toBe(false);
    expect(isPageFont(3)).toBe(false);
    expect(isFontFormat("woff2")).toBe(true);
    expect(isFontFormat("woff")).toBe(false);
    // Gloock s'accompagne de Crimson Pro pour le texte ; les titres d'Evoly gardent leur interlettrage
    expect(PAGE_FONTS.gloock.pairBody).toBe("crimson-pro");
    expect(PAGE_FONTS["crimson-pro"].body).toBe(true);
    expect(PAGE_FONTS["stack-sans"].tracking).toBe(-0.02);
    expect(PAGE_FONTS["big-shoulders"].web).toBe("BigShoulders-Bold.woff");
  });

  it("police importée : clé `custom:` et format lu dans le fichier (RG-BRD-06)", () => {
    expect(customFontKey("abc")).toBe("custom:abc");
    expect(customFontId("custom:abc")).toBe("abc");
    expect(customFontId("custom:")).toBeNull();
    expect(customFontId("young-serif")).toBeNull();
    expect(customFontId(null)).toBeNull();
    const head = (s: string | number[]) =>
      new Uint8Array([
        ...(typeof s === "string" ? [...s].map((c) => c.charCodeAt(0)) : s),
        ...new Array<number>(12).fill(0),
      ]);
    expect(sniffFont(head("wOF2"))).toBe("woff2");
    expect(sniffFont(head("OTTO"))).toBe("otf");
    expect(sniffFont(head([0, 1, 0, 0]))).toBe("ttf");
    expect(sniffFont(head("true"))).toBe("ttf");
    expect(sniffFont(head("wOFF"))).toBeNull(); // WOFF 1 : refusé
    expect(sniffFont(head("<svg"))).toBeNull();
    expect(sniffFont(new Uint8Array([0, 1, 0, 0]))).toBeNull(); // trop court
    expect(FONT_FILE_TYPES.otf).toEqual({ mime: "font/otf", css: "opentype" });
  });

  it("sections : chaque section une fois, dans l'ordre choisi, les oubliées à la fin (RG-BRD-04)", () => {
    expect(normalizeSections("about")).toBeNull();
    expect(normalizeSections(null)).toBeNull();
    expect(
      normalizeSections([
        { key: "faq", visible: false },
        { key: "inconnue", visible: true },
        { key: "faq", visible: true },
        null,
        { key: "about" },
      ]),
    ).toEqual([
      { key: "faq", visible: false },
      { key: "about", visible: true },
      { key: "photos", visible: true },
      { key: "venue", visible: true },
      { key: "organizer", visible: false },
    ]);
    expect(normalizeSections([])).toEqual(DEFAULT_SECTIONS);
    // l'organisateur est caché par défaut : son nom est déjà sous le titre
    expect(DEFAULT_SECTIONS.filter((s) => s.visible)).toHaveLength(4);
  });

  it("réglage effectif : celui de l'événement, sinon de la marque, sinon Evoly (RG-BRD-04, RG-BRD-07)", () => {
    expect(appearanceFor(null)).toEqual({
      layout: "color",
      colorStyle: null,
      sections: DEFAULT_SECTIONS,
    });
    const brand = {
      layout: "poster",
      colorStyle: "cobalt",
      pageSections: [{ key: "venue", visible: false }],
    };
    expect(appearanceFor(brand, null).layout).toBe("poster");
    expect(appearanceFor(brand, { layout: "full" }).layout).toBe("full");
    // une valeur inconnue de l'événement laisse celle de la marque
    expect(appearanceFor(brand, { colorStyle: "automne" }).colorStyle).toBe(
      "cobalt",
    );
    expect(appearanceFor(brand, { colorStyle: "night" }).colorStyle).toBe(
      "night",
    );
    expect(appearanceFor(brand).sections[0]).toEqual({
      key: "venue",
      visible: false,
    });
    expect(
      appearanceFor(brand, { pageSections: [{ key: "faq", visible: false }] })
        .sections[0],
    ).toEqual({ key: "faq", visible: false });
  });

  it("billets et pass : la couleur réglée, sinon celle du style, la photo en bannière ou en plein écran (RG-BRD-05)", () => {
    const photo = "https://exemple.be/photo.jpg";
    expect(
      ticketLook({ layout: "color", colorStyle: null, color: null, photo }),
    ).toEqual({ color: null, photo: null });
    expect(
      ticketLook({
        layout: "banner",
        colorStyle: "yellow",
        color: null,
        photo,
      }),
    ).toEqual({ color: COLOR_STYLE_TICKET.yellow, photo });
    expect(
      ticketLook({
        layout: "full",
        colorStyle: "yellow",
        color: "#123456",
        photo: null,
      }),
    ).toEqual({ color: "#123456", photo: null });
    expect(
      ticketLook({ layout: "poster", colorStyle: "evoly", color: null, photo })
        .photo,
    ).toBeNull(); // l'affiche n'entre pas dans le billet : sa couleur seule
    expect(COLOR_STYLE_TICKET.evoly).toBeNull();
  });

  it("haut de page effectif : sans affiche ni photo, l'en-tête de couleur (RG-BRD-04)", () => {
    const both = { photo: "p.jpg", poster: "a.jpg" };
    const none = { photo: null, poster: null };
    expect(effectiveLayout("poster", both)).toBe("poster");
    expect(effectiveLayout("poster", { photo: "p.jpg", poster: null })).toBe(
      "color",
    );
    expect(effectiveLayout("banner", both)).toBe("banner");
    expect(effectiveLayout("full", both)).toBe("full");
    expect(effectiveLayout("full", none)).toBe("color");
    expect(effectiveLayout("color", both)).toBe("color");
  });

  it("page personnalisée : un seul réglage ou une seule image suffit, sur l'événement ou sur la marque (RG-EVT-15)", () => {
    // rien d'enregistré, des valeurs vides ou aucune marque : l'apparence d'Evoly
    expect(isCustomized()).toBe(false);
    expect(isCustomized(null, undefined)).toBe(false);
    expect(
      isCustomized(
        { layout: null, colorStyle: "", galleryImageUrls: [] },
        { logoUrl: null, primaryColor: null },
      ),
    ).toBe(false);
    // l'événement : une image, une photo en plus, une couleur, l'ordre des sections
    expect(isCustomized({ coverImageUrl: "photo.jpg" })).toBe(true);
    expect(isCustomized({ posterImageUrl: "affiche.jpg" }, null)).toBe(true);
    expect(isCustomized({ galleryImageUrls: ["1.jpg"] })).toBe(true);
    expect(isCustomized({ pageSections: [{ key: "place" }] })).toBe(true);
    // la marque seule : chaque événement la prend
    expect(isCustomized({}, { logoUrl: "logo.svg" })).toBe(true);
    expect(isCustomized(null, { colorStyle: "cobalt" })).toBe(true);
  });

  it("couleurs des styles prêts : Evoly garde la charte ; chaque style, son bouton et sa pastille (RG-BRD-04)", () => {
    expect(stylePalette("evoly")).toBeNull();
    expect(stylePalette(null)).toBeNull();
    expect(stylePalette("cobalt")!.button).toBe("#0056bc");
    expect(stylePalette("night")!.scheme).toBe("dark");
    expect(stylePalette("yellow")!.buttonInk).toBe("#fce260");
  });
});
