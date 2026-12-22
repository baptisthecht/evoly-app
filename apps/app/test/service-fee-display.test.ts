import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { orderConfirmationEmail } from "@/server/email/templates";
import { serviceFeeReceipt } from "@/server/orders";
import { serviceFeeFor } from "@/server/plans";

const rid = () => Math.random().toString(36).slice(2, 10);

async function organisation(planId?: "partner") {
  const id = rid();
  return db.organization.create({
    data: {
      name: `Club ${id}`,
      slug: `club-${id}`,
      subdomain: `club-${id}`,
      country: "BE",
      currency: "EUR",
      timezone: "Europe/Brussels",
      locale: "fr",
      ...(planId
        ? { subscription: { create: { planId, status: "ACTIVE" } } }
        : {}),
    },
  });
}

describe("frais de service montrés à l'acheteur (RG-FEE-22, RG-FEE-23)", () => {
  it("grille publique de l'organisation : celle de son offre, nulle en Partenaire, absente pour une devise ou une organisation inconnue", async () => {
    const club = await organisation();
    expect(await serviceFeeFor(club.id, "EUR")).toEqual({
      fixedMinor: 49,
      rateBps: 300,
      capMinor: 149,
    });
    expect(await serviceFeeFor(club.id, "XXX")).toBeNull();
    expect(await serviceFeeFor("inconnue", "EUR")).toBeNull();
    const partenaire = await organisation("partner");
    expect(await serviceFeeFor(partenaire.id, "EUR")).toEqual({
      fixedMinor: 0,
      rateBps: 0,
      capMinor: 0,
    });
  });

  it("détail remis à l'acheteur : billets, frais, vendeur Evoly et TVA comprise ; rien sans frais ; pas de TVA hors Union", () => {
    const order = {
      totalMinor: 1000,
      serviceFeeMinor: 79,
      serviceFeeVatBps: 2100,
      currency: "EUR",
    };
    const fr = serviceFeeReceipt(order, "fr")!;
    expect(fr.tickets).toBe("10,00 €");
    expect(fr.fee).toBe("0,79 €");
    expect(fr.vat).toBe("0,14 €");
    expect(fr.rate).toBe("21 %");
    expect(fr.seller).toContain("Evoly");
    expect(
      serviceFeeReceipt({ ...order, serviceFeeMinor: 0 }, "fr"),
    ).toBeNull();
    expect(
      serviceFeeReceipt({ ...order, serviceFeeVatBps: 0 }, "fr"),
    ).toMatchObject({ vat: null, rate: null });
  });

  it("e-mail de confirmation, dans les 7 langues : billets, frais de service et total ; Evoly nommé comme vendeur des frais, avec la TVA", () => {
    const base = {
      organizationName: "Club des Arts",
      eventTitle: "Gala",
      when: "samedi 20 décembre",
      where: "Bruxelles",
      online: null,
      lines: [{ name: "Entrée", quantity: 1 }],
      total: "10,79 €",
      reference: "EVO-ABC",
      url: "https://club.evoly.me/billets/jeton",
      firstName: "Léa",
    };
    const fee = {
      tickets: "10,00 €",
      fee: "0,79 €",
      seller: "Evoly Solutions, Rue Exemple 1, BE0123456789",
      vat: "0,14 €",
      rate: "21 %",
    };
    /* Le gabarit pose les espaces insécables du français (avant « : », entre un nombre et « € ») : comparées en espaces. */
    const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");
    for (const locale of ["fr", "en", "es", "de", "it", "pt", "nl"] as const) {
      const mail = orderConfirmationEmail({ ...base, locale, serviceFee: fee });
      for (const part of [mail.text, mail.html].map(plain)) {
        expect(part).toContain("10,00 €");
        expect(part).toContain("0,79 €");
        expect(part).toContain("10,79 €");
        expect(part).toContain("BE0123456789");
        expect(part).toContain("0,14 €");
      }
      // hors Union : pas de TVA citée
      const horsUnion = orderConfirmationEmail({
        ...base,
        locale,
        serviceFee: { ...fee, vat: null, rate: null },
      });
      expect(plain(horsUnion.text)).not.toContain("0,14 €");
      expect(horsUnion.text).toContain("Evoly Solutions");
      // sans frais (billet gratuit, offre Partenaire) : ni ligne ni note
      const sans = orderConfirmationEmail({ ...base, locale });
      expect(plain(sans.text)).not.toContain(": 0,79 €"); // « 10,79 € », le total, reste
      expect(sans.text).not.toContain("BE0123456789");
    }
    const fr = orderConfirmationEmail({
      ...base,
      locale: "fr",
      serviceFee: fee,
    });
    // la ligne des billets garde son libellé ; son montant suit entre parenthèses dans la version texte
    expect(plain(fr.text)).toContain("Billets : 1 × Entrée (10,00 €)");
    expect(plain(fr.text)).toContain("Frais de service : 0,79 €");
  });
});
