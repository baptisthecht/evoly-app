import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LOCALES } from "@evoly/i18n";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import {
  ticketCopy,
  voidLabel,
  type VoidReason,
} from "@/server/ticketDesign/copy";
import { ticketWhen } from "@/server/ticketDesign/format";
import {
  buildTicketsPdf,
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
