import { DEFAULT_SECTIONS } from "@evoly/core";
import { contrastRatio } from "@evoly/ui";
import { describe, expect, it } from "vitest";
import {
  headTint,
  backgroundVars,
  inkFor,
  publicTheme,
} from "@/components/public/publicTheme";

/** Valeur d'une variable posée à la racine de la page. */
const v = (css: string, name: string) =>
  new RegExp(`[{;]${name}:([^;}]+)`).exec(css)?.[1] ?? null;

describe("thème de la billetterie publique (RG-BRD-04, RG-BRD-07)", () => {
  it("teinte de l'en-tête : la couleur de l'en-tête, sinon celle du style prêt, sinon celle d'Evoly", () => {
    const own = headTint({ primaryColor: "#0F766E", colorStyle: "yellow" });
    expect(own).toEqual(headTint({ primaryColor: "#0F766E" }));
    expect(headTint({ colorStyle: "yellow" }).from).not.toBe(own.from);
    expect(headTint({}).from).toMatch(/^#[0-9a-fA-F]{6}$/);
    expect(headTint({ primaryColor: "bleu" })).toEqual(headTint({}));
  });

  it("sans réglage : la charte d'Evoly, seule la teinte de l'en-tête est posée ; en-tête de couleur, sections par défaut", () => {
    const t = publicTheme(null);
    expect(t.css.startsWith(":root:root:root{")).toBe(true);
    // la lueur bleue et la tuile bleue de la maquette (base.py : --org, --org-from, --org-to, marque en #1E6BFF)
    expect([
      v(t.css, "--head-glow"),
      v(t.css, "--head-from"),
      v(t.css, "--head-to"),
    ]).toEqual(["#3b6dff", "#1a2a66", "#0b1230"]);
    expect(v(t.css, "--mark")).toBe("#1e6bff");
    expect(v(t.css, "--mark-ink")).toBe("#ffffff");
    // les couleurs suivent le thème de l'appareil (« Automatique »)
    expect(v(t.css, "--surface")).toBeNull();
    expect(v(t.css, "--btn-primary-bg")).toBeNull();
    // l'aperçu dans l'espace organisateur : posé sur la page de vente seule
    expect(publicTheme(null, null, ".pub-preview").css).toMatch(
      /^\.pub-preview\{--head-glow:/,
    );
    expect(t).toMatchObject({
      layout: "color",
      sections: DEFAULT_SECTIONS,
      backdrop: null,
      attrs: { "data-layout": "color" },
    });
  });

  it("réglages d'avant les styles prêts : boutons à la couleur des boutons, sinon de l'en-tête ; texte lisible dessus", () => {
    const header = publicTheme({ primaryColor: "#1E6BFF" });
    expect(v(header.css, "--btn-primary-bg")).toBe("#1E6BFF");
    expect(v(header.css, "--btn-primary-ink")).toBe("#ffffff");
    expect(v(header.css, "--mark")).toBe("#1E6BFF");
    expect(v(header.css, "--mark-ink")).toBe("#ffffff");
    // la teinte cobalt de la maquette
    expect([
      v(header.css, "--head-glow"),
      v(header.css, "--head-from"),
      v(header.css, "--head-to"),
    ]).toEqual(["#3b6dff", "#1a2a66", "#0b1230"]);
    const both = publicTheme({
      primaryColor: "#1E6BFF",
      accentColor: "#FFD43B",
    });
    expect(v(both.css, "--btn-primary-bg")).toBe("#FFD43B");
    expect(v(both.css, "--btn-primary-ink")).toBe("#121216");
    expect(v(both.css, "--btn-primary-hover")).toBe(
      "color-mix(in oklab, #FFD43B, #121216 12%)",
    );
    // une valeur qui n'est pas une couleur est ignorée
    expect(
      v(publicTheme({ primaryColor: "red;x:y" }).css, "--btn-primary-bg"),
    ).toBeNull();
  });

  it("couleur de fond : surfaces et textes tirés d'elle, texte secondaire à 4,5:1 ; un fond foncé passe la page en sombre", () => {
    const light = backgroundVars("#FFF8E7");
    expect(light["--surface"]).toBe("#fff8e7");
    expect(light["--ink"]).toBe("#121216");
    expect(light["color-scheme"]).toBe("light");
    expect(
      contrastRatio(light["--ink-muted"]!, "#fff8e7"),
    ).toBeGreaterThanOrEqual(4.5);
    const dark = backgroundVars("#101820");
    expect(dark["--ink"]).toBe("#f4f4f6");
    expect(dark["color-scheme"]).toBe("dark");
    expect(
      contrastRatio(dark["--ink-muted"]!, "#101820"),
    ).toBeGreaterThanOrEqual(4.5);
    // sans couleur des boutons, ceux d'un fond sont à l'encre de la page
    const page = publicTheme({ backgroundColor: "#101820" });
    expect(v(page.css, "--btn-primary-bg")).toBe("#f4f4f6");
    // les jetons d'état (anneau du focus, messages) suivent le thème de la page, par son attribut (public.css)
    expect(page.attrs["data-scheme"]).toBe("dark");
    expect(
      publicTheme({ backgroundColor: "#FFF8E7" }).attrs["data-scheme"],
    ).toBe("light");
    expect(publicTheme({}).attrs["data-scheme"]).toBeUndefined();
    expect(inkFor("#101820")).toBe("#ffffff");
    expect(inkFor("#fce260")).toBe("#121216");
  });

  it("style prêt : ses couleurs en bloc, puis le fond et les boutons choisis par-dessus ; teinte et pastille du style", () => {
    const cobalt = publicTheme({ colorStyle: "cobalt" });
    expect(v(cobalt.css, "--btn-primary-bg")).toBe("#0056bc");
    expect(v(cobalt.css, "--mark")).toBe("#0056bc");
    expect(v(cobalt.css, "--head-from")).toBe("#1a2a66");
    expect(v(cobalt.css, "--btn-glint")).toBe("none");
    const mixed = publicTheme({
      colorStyle: "cobalt",
      backgroundColor: "#101820",
      accentColor: "#FF3D8B",
      primaryColor: "#7A1F35",
    });
    expect(v(mixed.css, "--surface")).toBe("#101820");
    expect(v(mixed.css, "--btn-primary-bg")).toBe("#FF3D8B");
    // l'en-tête choisi l'emporte sur la teinte du style
    expect(v(mixed.css, "--head-from")).not.toBe("#1a2a66");
    // « Evoly » : aucune couleur fixée
    expect(v(publicTheme({ colorStyle: "evoly" }).css, "--surface")).toBeNull();
  });

  it("formes : carré, léger et moyen fixent boutons et images ; les anciens réglages arrondis gardent leur rendu", () => {
    const square = publicTheme({ radius: "square" });
    expect(v(square.css, "--btn-r-md")).toBe("0px");
    expect(v(square.css, "--r-image")).toBe("0px");
    const soft = publicTheme({ radius: "soft" });
    expect(v(soft.css, "--control-radius")).toBe("0.375rem");
    expect(v(soft.css, "--r-card")).toBe("0.25rem");
    const legacy = publicTheme({ radius: "extra" });
    expect(v(legacy.css, "--btn-r-md")).toBe(v(legacy.css, "--control-radius"));
    expect(v(legacy.css, "--r-image")).toBe(v(legacy.css, "--r-lg"));
    expect(v(publicTheme({ radius: "rond" }).css, "--btn-r-md")).toBeNull();
    // « Arrondi » écrit pour un événement : la forme d'Evoly, rien n'est posé
    expect(v(publicTheme({ radius: "evoly" }).css, "--btn-r-md")).toBeNull();
  });

  it("polices : prête (fichier d'Evoly, graisse et approche), avec son texte associé ; importée par son identifiant", () => {
    const gloock = publicTheme({ headingFont: "gloock" });
    expect(gloock.css).toContain(
      '@font-face{font-family:Gloock;src:url(/fonts/brand/Gloock-Regular.woff) format("woff")',
    );
    expect(v(gloock.css, "--head-weight")).toBe("400");
    expect(gloock.attrs).toMatchObject({
      "data-head": "gloock",
      "data-body": "crimson-pro",
    });
    // le texte en Crimson Pro, régulier et gras
    expect(gloock.css.match(/CrimsonPro-(Regular|Bold)\.woff/g)).toEqual([
      "CrimsonPro-Regular.woff",
      "CrimsonPro-Bold.woff",
    ]);
    const shoulders = publicTheme({ headingFont: "big-shoulders" });
    expect(v(shoulders.css, "--head-weight")).toBe("700");
    expect(shoulders.attrs["data-body"]).toBeUndefined();
    const custom = publicTheme({
      headingFont: "custom:abcdef1234",
      bodyFont: "custom:abcdef1234",
    });
    expect(v(custom.css, "--type-headline")).toBe('"Evoly abcdef1234"');
    expect(custom.css.match(/\/api\/public\/fonts\/abcdef1234/g)).toHaveLength(
      1,
    );
    expect(custom.attrs).toMatchObject({
      "data-head": "custom",
      "data-body": "custom",
    });
    // un identifiant qui n'en est pas un : rien n'est posé
    const bad = publicTheme({ headingFont: "custom:../../x" });
    expect(v(bad.css, "--type-headline")).toBeNull();
    // Stack Sans : la police d'Evoly, rien à charger
    expect(publicTheme({ headingFont: "stack-sans" }).css).not.toContain(
      "@font-face",
    );
    // le texte « Stack Sans (Evoly) » écrit pour un événement vaut le choix par défaut : Gloock garde Crimson Pro
    expect(
      publicTheme({ headingFont: "gloock", bodyFont: "stack-sans" }).attrs[
        "data-body"
      ],
    ).toBe("crimson-pro");
    // anciennes polices de la marque : gardées
    const old = publicTheme({ headingFont: "bebas-neue", bodyFont: "inter" });
    expect(v(old.css, "--type-headline")).toContain("Bebas Neue");
    expect(v(old.css, "--type-text")).toContain("Inter");
    expect(
      v(publicTheme({ bodyFont: "bebas-neue" }).css, "--type-text"),
    ).toBeNull();
  });

  it("haut de page : la disposition choisie si l'image existe, sinon l'en-tête de couleur ; photo floutée derrière", () => {
    expect(publicTheme({ layout: "banner" }).layout).toBe("color");
    const banner = publicTheme(
      { layout: "banner" },
      { coverImageUrl: "/files/bal.jpg" },
    );
    expect(banner.layout).toBe("banner");
    expect(banner.attrs["data-layout"]).toBe("banner");
    expect(
      publicTheme({ layout: "poster" }, { coverImageUrl: "/files/bal.jpg" })
        .layout,
    ).toBe("color");
    expect(
      publicTheme(
        { layout: "poster" },
        { posterImageUrl: "/files/affiche.jpg" },
      ).layout,
    ).toBe("poster");
    expect(
      publicTheme(null, {
        coverImageUrl: "/files/bal.jpg",
        pageBackground: "photo",
      }).backdrop,
    ).toBe("/files/bal.jpg");
    expect(publicTheme(null, { pageBackground: "photo" }).backdrop).toBeNull();
  });
});
