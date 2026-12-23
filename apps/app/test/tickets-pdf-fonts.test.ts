import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PDFDict, PDFDocument, PDFName } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { buildTicketsPdf, type TicketsPdfInput } from "@/server/ticketsPdf";

const base = (
  over: { title?: string; holder?: string; headingFont?: string | null } = {},
): TicketsPdfInput => ({
  locale: "fr",
  brand: {
    name: "Club des Fêtes",
    color: "#1e6bff",
    accent: null,
    logo: null,
    initial: "C",
    evoly: false,
    headingFont: over.headingFont ?? null,
    poweredBy: true,
    contact: null,
  },
  event: {
    title: over.title ?? "Gala de printemps",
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
      holder: over.holder ?? "Léa Martin",
      index: [1, 1],
    },
  ],
});

/** Polices réellement intégrées dans le PDF (noms PostScript). */
async function fontsOf(bytes: Uint8Array) {
  const doc = await PDFDocument.load(bytes);
  const names: string[] = [];
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (
      obj instanceof PDFDict &&
      obj.get(PDFName.of("Type")) === PDFName.of("Font")
    ) {
      const name = obj.get(PDFName.of("BaseFont"));
      if (name) names.push(name.toString());
    }
  }
  return names.join(" ");
}

const dir = mkdtempSync(join(tmpdir(), "billets-polices-"));
function textOf(bytes: Uint8Array) {
  const file = join(dir, `${Math.random().toString(36).slice(2)}.pdf`);
  writeFileSync(file, bytes);
  return execFileSync("pdftotext", [file, "-"], { encoding: "utf8" });
}

describe("billets PDF : polices de la nouvelle charte", () => {
  it("sans réglage : Stack Sans seulement (Headline, Text, Notch pour le jour), rien de l'ancienne charte", async () => {
    const f = await fontsOf(await buildTicketsPdf(base()));
    expect(f).toMatch(/StackSansHeadline/);
    expect(f).toMatch(/StackSansText/);
    expect(f).toMatch(/StackSansNotch/);
    expect(f).not.toMatch(/ArchivoBlack|Poppins|Helvetica/);
  });

  it("police du style de l'événement : sur le nom de l'événement, tout le reste en Stack Sans", async () => {
    const f = await fontsOf(
      await buildTicketsPdf(base({ headingFont: "playfair-display" })),
    );
    expect(f).toMatch(/PlayfairDisplay/);
    expect(f).toMatch(/StackSansText/);
    expect(f).not.toMatch(/Lora|Helvetica/);
  });

  it("polices prêtes de la personnalisation (RG-BRD-05) : sur le nom de l'événement, avec leur fichier ; Stack Sans : rien de plus", async () => {
    for (const [key, name] of [
      ["young-serif", /YoungSerif/],
      ["big-shoulders", /BigShoulders/],
      ["gloock", /Gloock/],
      ["national-park", /NationalPark/],
      ["crimson-pro", /CrimsonPro/],
    ] as const) {
      const f = await fontsOf(
        await buildTicketsPdf(base({ headingFont: key })),
      );
      expect(f, key).toMatch(name);
      expect(f, key).toMatch(/StackSansText/);
    }
    const stack = await fontsOf(
      await buildTicketsPdf(base({ headingFont: "stack-sans" })),
    );
    expect(stack).toMatch(/StackSansHeadline/);
    expect(stack).not.toMatch(
      /YoungSerif|BigShoulders|Gloock|NationalPark|CrimsonPro|Helvetica/,
    );
  });

  it("lettres absentes de la police de l'événement : Stack Sans prend le relais lettre par lettre, rien n'est retiré", async () => {
    const bytes = await buildTicketsPdf(
      base({ title: "Bal de Łódź", headingFont: "playfair-display" }),
    );
    const f = await fontsOf(bytes);
    expect(f).toMatch(/PlayfairDisplay/);
    expect(f).toMatch(/StackSansHeadline/);
    expect(textOf(bytes)).toContain("Bal de Łódź");
  });

  it("caractère absent de Stack Sans : Helvetica ; absent de toutes les polices : retiré, sans erreur ; police inconnue : Stack Sans", async () => {
    const bytes = await buildTicketsPdf(base({ holder: "Zoë µ 李 Wei" }));
    expect(await fontsOf(bytes)).toMatch(/Helvetica/);
    const text = textOf(bytes);
    expect(text).toContain("Zoë µ");
    expect(text).toContain("Wei");
    expect(text).not.toContain("李");
    expect(
      await fontsOf(await buildTicketsPdf(base({ headingFont: "comic-sans" }))),
    ).not.toMatch(/Helvetica|Poppins|Comic/);
  });
});
