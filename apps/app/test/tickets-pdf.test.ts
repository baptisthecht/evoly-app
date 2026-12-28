import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LOCALES } from "@evoly/i18n";
import { PDFDocument, PDFName } from "pdf-lib";
import { describe, expect, it } from "vitest";
import {
  ticketCopy,
  voidLabel,
  type VoidReason,
} from "@/server/ticketDesign/copy";
import {
  bandLayers,
  colorAt,
  legibleUntil,
  paint,
} from "@/server/ticketDesign/art";
import {
  contrast,
  hexOf,
  mix,
  oklch,
  rgbOf,
  ticketColors,
} from "@/server/ticketDesign/colors";
import { ticketWhen } from "@/server/ticketDesign/format";
import { voidReasonOf } from "@/server/ticketDesign/model";
import {
  buildTicketsPdf,
  buildTicketSvg,
  qrPath,
  type TicketsPdfInput,
  type TicketsPdfPage,
} from "@/server/ticketsPdf";

const nb = "\u00a0";
const page = (over: Partial<TicketsPdfPage> = {}): TicketsPdfPage => ({
  kind: "ticket",
  code: "C0wwRLnayzWCVQVxc7GpwYEn2Ii448tG",
  shortCode: "4UF6ENWQ",
  type: `Normal · 22,00${nb}€`,
  holder: "Léa Martin",
  index: [1, 2],
  ...over,
});
const input = (
  over: Partial<TicketsPdfInput> = {},
  pages: TicketsPdfPage[] = [page()],
): TicketsPdfInput => ({
  locale: "fr",
  brand: {
    name: "Cercle des étudiants en droit",
    color: "#1e6bff",
    accent: null,
    logo: null,
    initial: "C",
    evoly: false,
    poweredBy: true,
    contact: "contact@cercle-droit.example",
  },
  event: {
    title: "Bal des Lumières",
    startsAt: new Date("2027-01-09T19:00:00Z"),
    timezone: "Europe/Brussels",
    doorsOpenAt: new Date("2027-01-09T18:30:00Z"),
    venue: "Salle des fêtes, Namur",
    address: "Salle des fêtes, Rue de Fer 25, 5000 Namur",
    refund: `Remboursable jusqu’au 2${nb}janvier 2027.`,
  },
  reference: "EVO-KAE9-U8DS",
  pages,
  ...over,
});

const dir = mkdtempSync(join(tmpdir(), "billets-pdf-"));
async function pdf(i: TicketsPdfInput) {
  const bytes = await buildTicketsPdf(i);
  const file = join(dir, `${Math.random().toString(36).slice(2)}.pdf`);
  writeFileSync(file, bytes);
  return { bytes, file };
}
/** Texte d'une page, espaces et retours à la ligne réduits à une espace. */
const flat = (s: string) => s.replace(/[\s\u00a0\u202f]+/g, " ").trim();
function textOf(file: string, n = 1) {
  return flat(
    execFileSync("pdftotext", ["-f", `${n}`, "-l", `${n}`, file, "-"], {
      encoding: "utf8",
    }),
  );
}
/** Mots de la page avec leur boîte, en pixels de la maquette (794 × 1123). */
function wordsOf(file: string) {
  const K = 595.28 / 794;
  const xml = execFileSync("pdftotext", ["-bbox", file, "-"], {
    encoding: "utf8",
  });
  return [
    ...xml.matchAll(
      /<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/g,
    ),
  ].map((m) => ({
    x0: +m[1]! / K,
    y0: +m[2]! / K,
    x1: +m[3]! / K,
    y1: +m[4]! / K,
    w: m[5]!,
  }));
}

describe("billet PDF : maquette du 22 décembre 2026 (section 9.12)", () => {
  it("les 7 langues : le mot du bandeau, les libellés, la date, les consignes et le pied dans la langue de l'acheteur", async () => {
    for (const locale of LOCALES) {
      const c = ticketCopy(locale);
      const { file } = await pdf(input({ locale }));
      const text = textOf(file);
      for (const s of [
        c.ticketOf(1, 2),
        c.date,
        c.venue,
        c.type,
        c.holder,
        c.entrance,
        c.entranceText,
        c.address,
        c.refund,
        c.organizer,
        `${c.order} EVO-KAE9-U8DS`,
        c.poweredByLong,
        ticketWhen(new Date("2027-01-09T19:00:00Z"), "Europe/Brussels", locale),
      ])
        expect(text, `${locale} : ${s}`).toContain(flat(s));
      expect(text).toContain("4UF6 ENWQ");
      expect(text).toContain(
        "Cercle des étudiants en droit · contact@cercle-droit.example",
      );
    }
  });

  it("un champ n'est écrit que s'il a une valeur ; place et table quand le billet en a", async () => {
    const empty = textOf(
      (
        await pdf(
          input(
            {
              event: {
                title: "Scène ouverte",
                startsAt: new Date("2027-09-16T17:00:00Z"),
                timezone: "Europe/Brussels",
                venue: null,
                address: null,
                refund: null,
              },
              brand: { ...input().brand, contact: null },
            },
            [page({ holder: null, index: [1, 1] })],
          ),
        )
      ).file,
    );
    for (const s of [
      "Lieu",
      "Titulaire",
      "Place",
      "Table",
      "Adresse",
      "Remboursement",
      "Portes",
      "sur 1",
    ])
      expect(empty).not.toContain(s);
    expect(empty).toMatch(/^C Cercle des étudiants en droit 16 Billet /);
    expect(empty).toContain("Organisé par Cercle des étudiants en droit");
    const seated = textOf(
      (
        await pdf(
          input({}, [
            page({ seat: { row: "F", label: "14" }, table: "Table 4" }),
          ]),
        )
      ).file,
    );
    expect(seated).toMatch(
      /Place Table Rang F · Place 14 Table 4|Place Rang F · Place 14 Table Table 4/,
    );
    expect(seated).toContain("Portes à 19 h 30");
  });

  it("conditions de remboursement : sur un billet payant qui vaut, jamais sur un billet gratuit, désactivé ni sur la page des options", async () => {
    const paid = textOf((await pdf(input())).file);
    expect(paid).toContain(
      "Remboursement Remboursable jusqu’au 2 janvier 2027.",
    );
    for (const p of [
      page({ free: true, type: "Entrée libre · Gratuit" }),
      page({ void: "RESOLD" }),
      page({ kind: "options", options: `2${nb}× Boisson`, index: null }),
    ])
      expect(textOf((await pdf(input({}, [p]))).file)).not.toContain(
        "Remboursement",
      );
  });

  it("billet qui ne vaut plus : le nom du scanner pour chaque raison, la case à la place du QR code, ni consignes ni remboursement", async () => {
    const c = ticketCopy("fr");
    const reasons: VoidReason[] = [
      "RESOLD",
      "REFUNDED",
      "EVENT_CANCELLED",
      "ORDER_CANCELLED",
      "MANUAL",
      "OTHER",
    ];
    for (const reason of reasons) {
      const text = textOf(
        (await pdf(input({}, [page({ void: reason })]))).file,
      );
      expect(text).toContain(flat(voidLabel(reason, "fr")));
      expect(text).toContain(flat(c.notValid));
      if (c.voidWhy[reason]) expect(text).toContain(flat(c.voidWhy[reason]!));
      expect(text).not.toContain(c.entrance);
      expect(text).not.toContain("Billet 1 sur 2");
      expect(text).toContain("4UF6 ENWQ"); // le code reste lisible, barré
    }
    expect(voidLabel("RESOLD", "fr")).toBe("Billet désactivé · Revendu");
    expect(voidLabel("MANUAL", "fr")).toBe("Billet désactivé");
  });

  it("RG-OPT-03 : page de retrait des options achetées sans billet, au nom de l'acheteur", async () => {
    const text = textOf(
      (
        await pdf(
          input({}, [
            page({
              kind: "options",
              options: `2${nb}× Boisson, 1${nb}× Vestiaire`,
              shortCode: "K7P2QW9D",
              index: null,
            }),
          ]),
        )
      ).file,
    );
    const c = ticketCopy("fr");
    expect(text).toContain(`${c.optionsPickup} Bal des Lumières`);
    expect(text).toContain("Options 2 × Boisson, 1 × Vestiaire");
    expect(text).toContain("Au nom de");
    expect(text).toContain(flat(`${c.pickup} ${c.pickupText}`));
    expect(text).toContain("K7P2 QW9D");
    expect(text).not.toContain("Titulaire");
  });

  it("RG-BRD-03 : la mention d'Evoly au pied quand la page des billets l'affiche, retirée sinon", async () => {
    expect(textOf((await pdf(input())).file)).toContain(
      "Billetterie propulsée par Evoly",
    );
    expect(
      textOf(
        (await pdf(input({ brand: { ...input().brand, poweredBy: false } })))
          .file,
      ),
    ).not.toContain("Evoly");
  });

  it("RG-BRD-02 : le logo de la marque est une image de la page, en plus du bandeau ; sans logo, l'initiale", async () => {
    const sharp = (await import("sharp")).default;
    const png = new Uint8Array(
      await sharp({
        create: { width: 336, height: 96, channels: 4, background: "#1b2a4a" },
      })
        .png()
        .toBuffer(),
    );
    const images = async (bytes: Uint8Array) => {
      const doc = await PDFDocument.load(bytes);
      return doc.getPages()[0]!.node.Resources()!.toString().match(/\/Im/g)
        ?.length;
    };
    const withLogo = await pdf(
      input({
        brand: {
          ...input().brand,
          logo: { png, width: 336, height: 96, chip: true },
        },
      }),
    );
    const without = await pdf(input());
    expect(await images(withLogo.bytes)).toBe(2);
    expect(await images(without.bytes)).toBe(1);
    expect(textOf(withLogo.file)).not.toMatch(/^C /);
    expect(textOf(without.file)).toMatch(/^C Cercle des étudiants en droit/);
  });

  it("RG-BRD-02 : un logo opaque (un JPEG) devient lui-même la pastille : son fond prolongé jusqu'aux coins arrondis, sans cadre blanc", async () => {
    const sharp = (await import("sharp")).default;
    // fond noir, contenu jaune au milieu, sans transparence
    const png = new Uint8Array(
      await sharp({
        create: { width: 336, height: 96, channels: 3, background: "#000000" },
      })
        .composite([
          {
            input: Buffer.from(
              '<svg xmlns="http://www.w3.org/2000/svg" width="236" height="36"><rect width="236" height="36" fill="#FFD43B"/></svg>',
            ),
            left: 50,
            top: 30,
          },
        ])
        .png()
        .toBuffer(),
    );
    const { file } = await pdf(
      input({
        brand: {
          ...input().brand,
          logo: { png, width: 336, height: 96, chip: true, opaque: true },
        },
      }),
    );
    // la page à 96 dpi : un pixel par px de la maquette ; pastille de 143 × 48 px en (56, 44)
    const out = join(dir, `logo-${Math.random().toString(36).slice(2)}`);
    execFileSync("pdftoppm", ["-r", "96", "-png", "-singlefile", file, out]);
    const { data, info } = await sharp(`${out}.png`)
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const at = (x: number, y: number) => [
      ...data.subarray((y * info.width + x) * 3, (y * info.width + x) * 3 + 3),
    ];
    for (const [x, y] of [
      [60, 68], // marge de gauche : le noir prolongé
      [127, 47], // marge du haut
      [195, 68], // marge de droite
    ] as const)
      expect(Math.max(...at(x, y)), `${x}, ${y}`).toBeLessThan(24);
    expect(at(127, 68)[2]).toBeLessThan(100); // le contenu, jaune
    expect(at(127, 68)[0]).toBeGreaterThan(200);
    expect(at(57, 45)[2]).toBeGreaterThan(60); // coin arrondi : le bleu du bandeau
  });

  it("le PDF dit sa langue (lecteurs d'écran) et son titre sépare l'événement et la commande par « · »", async () => {
    for (const locale of ["fr", "nl"] as const) {
      const { bytes } = await pdf(input({ locale }));
      const doc = await PDFDocument.load(bytes);
      expect(doc.catalog.get(PDFName.of("Lang"))?.toString()).toBe(
        `(${locale})`,
      );
      expect(doc.getTitle()).toBe("Bal des Lumières · EVO-KAE9-U8DS");
    }
  });

  it("RG-BRD-01 : un nom de marque très long s'arrête avant la lueur, là où il passerait sous 4,5:1 ; il est en entier au pied", async () => {
    const name =
      "Association royale des anciens étudiants de la faculté de philosophie et lettres de Namur";
    for (const color of ["#ffd43b", "#fff6b0", "#ff5a1f", "#12b76a"]) {
      const { file } = await pdf(
        input({ brand: { ...input().brand, name, color, initial: "A" } }),
      );
      const row = wordsOf(file).filter((w) => w.y1 < 100);
      expect(row.at(-1)!.w, color).toMatch(/…$/);
      expect(row.at(-1)!.x1, color).toBeLessThan(794 - 56 - 60);
      expect(textOf(file)).toContain(`Organisé par ${name}`);
    }
    // thème d'Evoly : la lueur reste sombre, le nom va jusqu'à la marge
    const { file } = await pdf(
      input({ brand: { ...input().brand, name, color: null } }),
    );
    expect(textOf(file)).toContain("de philosophie et lettres…");
  });

  it("RG-BRD-01 : limite de lisibilité du bandeau : avant elle, le blanc reste à 4,5:1 ; la lueur claire est au-delà", () => {
    const white = rgbOf("#ffffff");
    const layers = bandLayers(ticketColors("#ffd43b", null));
    const x = legibleUntil(794, 300, layers, "#ffffff", 104, 738, 44, 70);
    expect(x).toBeGreaterThan(300);
    expect(x).toBeLessThan(738);
    for (let i = 104; i < x; i += 3)
      for (const y of [44, 57, 70])
        expect(
          contrast(white, colorAt(794, 300, layers, i + 0.5, y)),
        ).toBeGreaterThanOrEqual(4.5);
    expect(contrast(white, colorAt(794, 300, layers, 715, 57))).toBeLessThan(
      4.5,
    );
    expect(
      legibleUntil(
        794,
        300,
        bandLayers(ticketColors(null, null)),
        "#ffffff",
        104,
        738,
        44,
        70,
      ),
    ).toBe(738);
    // en gris (billet qui ne vaut plus), la même mesure sur le fond gris
    expect(
      legibleUntil(794, 300, layers, "#ffffff", 104, 738, 44, 70, true),
    ).toBeGreaterThan(300);
    // l'image du fond reprend les mêmes couleurs, arrondies
    const img = paint(10, 6, 1, layers);
    expect([...img.data.slice(0, 3)]).toEqual(
      colorAt(10, 6, layers, 0.5, 0.5).map(Math.round),
    );
  });

  it("RG-BRD-01 : une couleur très pâle garde une lueur de sa teinte, à 3:1 au moins avec le blanc ; le blanc donne du gris", () => {
    const pale = oklch(rgbOf("#fff6b0"));
    const glow = oklch(rgbOf(ticketColors("#fff6b0", null).glow));
    expect(glow[1]).toBeGreaterThan(0.04);
    expect(Math.abs(glow[2] - pale[2])).toBeLessThan(15);
    for (const c of ["#fff6b0", "#ffffff", "#ff0000", "#39ff14", "#0d0d0f"])
      expect(
        contrast(rgbOf("#ffffff"), rgbOf(ticketColors(c, null).glow)),
        c,
      ).toBeGreaterThanOrEqual(3);
    expect(oklch(rgbOf(ticketColors("#ffffff", null).glow))[1]).toBeLessThan(
      0.01,
    );
  });

  it("RG-BRD-05 : la photo de l'événement en haut du billet, sous la teinte profonde à 82 %, 72 % puis 86 % ; le nom de la marque y reste en entier", async () => {
    const sharp = (await import("sharp")).default;
    const photo = async (background: string) =>
      new Uint8Array(
        await sharp({
          create: { width: 1600, height: 900, channels: 3, background },
        })
          .png()
          .toBuffer(),
      );
    /** La page à 96 dpi (un pixel par px de la maquette) ; sa couleur en un point, en #RRVVBB. */
    const render = async (
      bytes: Uint8Array | null,
      name = "Cercle des étudiants en droit",
    ) => {
      const { file } = await pdf(
        input({ brand: { ...input().brand, name, photo: bytes } }),
      );
      const out = join(dir, `photo-${Math.random().toString(36).slice(2)}`);
      execFileSync("pdftoppm", ["-r", "96", "-png", "-singlefile", file, out]);
      const { data, info } = await sharp(`${out}.png`)
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const at = (x: number, y: number) =>
        hexOf([
          ...data.subarray(
            (y * info.width + x) * 3,
            (y * info.width + x) * 3 + 3,
          ),
        ] as [number, number, number]);
      return { file, at };
    };
    const gap = (a: string, b: string) =>
      Math.max(...rgbOf(a).map((v, i) => Math.abs(v - rgbOf(b)[i]!)));
    const to = rgbOf(ticketColors("#1e6bff", null).to);
    const white = await render(await photo("#ffffff"));
    // hauteur du bandeau : jusqu'au blanc de la page, au bord droit
    let h = 0;
    while (h < 600 && white.at(790, h) !== "#ffffff") h++;
    expect(h).toBeGreaterThan(150);
    for (const [y, veil] of [
      [1, 0.82],
      [Math.round(h / 2), 0.72],
      [h - 2, 0.86],
    ] as const) {
      expect(
        gap(white.at(790, y), hexOf(mix(to, [255, 255, 255], veil))),
        `${y}`,
      ).toBeLessThanOrEqual(8);
    }
    const black = await render(await photo("#000000"));
    expect(
      gap(black.at(790, Math.round(h / 2)), hexOf(mix(to, [0, 0, 0], 0.72))),
    ).toBeLessThanOrEqual(8);
    // sans photo : le dégradé et sa lueur, comme avant
    const plain = await render(null);
    expect(gap(plain.at(790, 1), white.at(790, 1))).toBeGreaterThan(20);
    // une photo abîmée : le billet sans photo
    const broken = await render(
      new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8]),
    );
    expect(broken.at(790, 1)).toBe(plain.at(790, 1));
    // sur la photo, aucune lueur claire : un nom long va jusqu'à la marge, sans points de suspension
    const name =
      "Association royale des anciens étudiants de la faculté de philosophie et lettres de Namur";
    const long = await render(await photo("#ffffff"), name);
    const row = wordsOf(long.file).filter((w) => w.y1 < 100);
    expect(row.at(-1)!.w).toMatch(/…$/);
    expect(row.at(-1)!.x1).toBeGreaterThan(794 - 56 - 40);
  });

  describe("numéro de licence de spectacle (RG-ORG-09, RG-EVT-17)", () => {
    const avec = (numbers: string): Partial<TicketsPdfInput> => ({
      brand: {
        ...input().brand,
        licence: {
          numbers,
          organizer: "Les Soirées du Tilleul (SAS Tilleul Production)",
        },
      },
    });
    /** Côté du QR code dessiné, marge blanche comprise, en pixels de la maquette. */
    const qrSize = async (i: TicketsPdfInput) => {
      const scale = (await buildTicketSvg(i)).match(
        /translate\([\d.]+ [\d.]+\) scale\(([\d.]+)\)" d="M0 0h7/,
      )![1]!;
      return Math.round(+scale * (qrPath(page().code).n + 8));
    };

    it("sous l'organisateur et sa raison sociale, dans les 7 langues ; sans numéro, rien n'est écrit", async () => {
      for (const locale of LOCALES) {
        const c = ticketCopy(locale);
        const { file } = await pdf(
          input({ locale, ...avec("2-123456, 2-654321") }),
        );
        const text = textOf(file);
        expect(text).toContain(
          "Les Soirées du Tilleul (SAS Tilleul Production) · contact@cercle-droit.example",
        );
        // le libellé tient sur une ligne : le premier numéro est à sa hauteur
        const words = wordsOf(file);
        const number = words.find((w) => w.w === "2-123456,")!;
        const label = words.filter(
          (w) => w.x0 < 56 + 132 && Math.abs(w.y0 - number.y0) < 3,
        );
        expect(label.map((w) => w.w).join(" ")).toBe(flat(c.licence));
        expect(text).toContain("2-123456, 2-654321");
        expect(textOf((await pdf(input({ locale }))).file)).not.toContain(
          flat(c.licence),
        );
      }
    });

    it("la ligne se prend dans les espaces : le QR code garde sa taille, même avec une place numérotée", async () => {
      const assis = [page({ seat: { row: "C", label: "12" } })];
      expect(await qrSize(input())).toBe(252);
      expect(await qrSize(input(avec("2-123456")))).toBe(252);
      expect(await qrSize(input(avec("2-123456"), assis))).toBe(252);
    });

    it("douze numéros à l'ancienne forme, le plus possible : tous écrits, au-dessus du pied", async () => {
      const numbers = Array.from(
        { length: 12 },
        (_, i) => `PLATESV-R-2023-0123${10 + i}`,
      );
      const { file } = await pdf(
        input(avec(numbers.join(", ")), [
          page({ seat: { row: "C", label: "12" } }),
        ]),
      );
      const words = wordsOf(file);
      const foot = words.find((w) => w.w === "Commande")!;
      for (const n of numbers) {
        const w = words.find((x) => x.w.replace(",", "") === n)!;
        expect(w.y1).toBeLessThan(foot.y0);
        expect(w.x1).toBeLessThanOrEqual(794 - 56 + 5);
      }
    });
  });

  it("contenu très long : tout tient sur la page, sans déborder ni toucher le pied ; un billet par page", async () => {
    const long =
      "Association des étudiants en sciences économiques et de gestion";
    const { bytes, file } = await pdf(
      input(
        {
          brand: { ...input().brand, name: `${long} de Louvain-la-Neuve` },
          event: {
            ...input().event,
            title:
              "Tournoi inter-cercles de mini-foot, barbecue de fin d’année et grande soirée de clôture des activités",
            venue:
              "Complexe sportif de la Haute École, salle omnisports 2, Louvain-la-Neuve",
            address:
              "Complexe sportif de la Haute École, salle omnisports 2, Place des Sports 1, bâtiment B, 1348 Louvain-la-Neuve",
            refund:
              "Remboursement sur demande, étudiée par l’organisateur, jusqu’à la veille de l’événement à minuit.",
          },
        },
        [
          page({
            type: `Prévente étudiant avec boisson et accès au barbecue · 8,50${nb}€`,
            holder: "Anne-Sophie Vandenbroucke-Delacroix de la Haute-Molignée",
            seat: { row: "AB", label: "128" },
            table: "Table des anciens présidents",
            index: [3, 4],
          }),
          page({ index: [4, 4] }),
        ],
      ),
    );
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
    const words = wordsOf(file);
    const footTop = Math.min(
      ...words
        .filter((w) => w.w === "Commande" || w.w === "Billetterie")
        .map((w) => w.y0),
    );
    expect(footTop).toBeGreaterThan(1060);
    for (const w of words) {
      // le jour en grand finit par son espacement négatif, au-delà de la marge comme dans le navigateur
      expect(w.x1, w.w).toBeLessThanOrEqual(794 - 56 + 5);
      expect(w.x0, w.w).toBeGreaterThanOrEqual(56 - 1);
      if (
        ![
          "Commande",
          "EVO-KAE9-U8DS",
          "Billetterie",
          "propulsée",
          "par",
          "Evoly",
        ].includes(w.w)
      )
        expect(w.y1, w.w).toBeLessThan(footTop);
    }
  });
});

describe("raison d'un billet qui ne vaut plus (PDF et Wallet)", () => {
  it("RG-REF-12 : un billet gratuit annulé ne vaut plus, sans être dit « remboursé »", () => {
    expect(voidReasonOf("REFUNDED", null)).toBe("REFUNDED");
    expect(voidReasonOf("REFUNDED", null, true)).toBe("OTHER");
    expect(voidReasonOf("VOID", "EVENT_CANCELLED", true)).toBe(
      "EVENT_CANCELLED",
    );
    expect(voidReasonOf("VALID", null, true)).toBeNull();
    expect(voidLabel("OTHER", "fr")).not.toMatch(/rembours/i);
  });
});
