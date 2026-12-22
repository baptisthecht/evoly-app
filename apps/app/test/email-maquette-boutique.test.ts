import { EMAIL_MESSAGES, LOCALES } from "@evoly/i18n";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  shopOrderConfirmedEmail,
  shopOrderReadyEmail,
  shopOrderShippedEmail,
  shopRefundEmail,
  shopWithdrawalEmail,
} from "@/server/email/shopTemplates";
import {
  brandOf,
  expectSame,
  maquette,
  ORG,
  type Setting,
} from "./helpers/maquette";

/* Les e-mails de la boutique suivent la maquette validée (`UIUX/emails.html`, « Boutique »), au caractère près, avec
 * ses données fictives : la commande B-204 du Cercle des étudiants en droit, retirée à son local. */

const BASE = {
  locale: "fr" as const,
  organizationName: ORG,
  firstName: "Léa",
  reference: "B-204",
  url: "https://cercle.evoly.me/boutique/commande/jeton",
  address: "Rue des Lumières 12, 5000 Namur",
};
const PICKUP = {
  name: "Local du cercle",
  address: "Rue des Lumières 12, Namur",
  instructions: "Le mardi de 12 h à 14 h.",
};
const RECEIPT = {
  lines: [
    { name: "Sweat du cercle", quantity: 1, total: "35,00 €", vatRate: "21" },
    { name: "Gobelet", quantity: 2, total: "6,00 €", vatRate: "21" },
  ],
  subtotal: "41,00 €",
  shipping: null,
  total: "41,00 €",
  vat: [{ rate: "21", amount: "7,12 €" }],
};
const SHIPPED = {
  carrier: "bpost",
  trackingNumber: "323212345678",
  trackingUrl:
    "https://track.bpost.cloud/btr/web/#/search?itemCode=323212345678",
};

/** Les cinq e-mails de la maquette, dans son ordre (confirmée, prête, expédiée, remboursée, rétractation). */
const VARIANTS = [
  (s: Setting) =>
    shopOrderConfirmedEmail({
      ...BASE,
      brand: brandOf(s),
      receipt: RECEIPT,
      pickup: PICKUP,
    }),
  (s: Setting) =>
    shopOrderReadyEmail({ ...BASE, brand: brandOf(s), pickup: PICKUP }),
  (s: Setting) =>
    shopOrderShippedEmail({ ...BASE, brand: brandOf(s), ...SHIPPED }),
  (s: Setting) =>
    shopRefundEmail({
      ...BASE,
      brand: brandOf(s),
      amount: "41,00 €",
      amountValue: 41,
    }),
  (s: Setting) => shopWithdrawalEmail({ ...BASE, brand: brandOf(s) }),
];
const NAMES = ["confirmée", "prête", "expédiée", "remboursée", "rétractation"];

describe("e-mails de la boutique conformes à la maquette validée (UIUX/emails.html)", () => {
  const settings: Setting[] = [
    { brand: "logo" },
    { brand: "color", color: "#FFD43B" },
    { brand: "none" },
    { brand: "color", color: "#7a1f3d", mention: "off" },
  ];
  for (const s of settings)
    it.each(VARIANTS.map((render, v) => ({ render, v, name: NAMES[v] })))(
      `$name, ${s.brand} ${s.color ?? ""} ${s.mention ?? ""}`,
      ({ render, v }) => {
        expectSame(render(s).html, maquette("boutique", v, s));
      },
    );
});

/* Les cas que la maquette ne dessine pas : la livraison, plusieurs taux de TVA, un petit remboursement. */
describe("e-mails de la boutique : cas hors maquette", () => {
  it("livraison : sa ligne au reçu, l'adresse et le mode de livraison, le suivi plutôt que le code de retrait", () => {
    const m = shopOrderConfirmedEmail({
      ...BASE,
      brand: brandOf({ brand: "logo" }),
      receipt: {
        ...RECEIPT,
        lines: [RECEIPT.lines[0]!, { ...RECEIPT.lines[1]!, vatRate: "6" }],
        shipping: "4,90 €",
        total: "45,90 €",
        vat: [
          { rate: "21", amount: "7,97 €" },
          { rate: "6", amount: "0,34 €" },
        ],
      },
      pickup: null,
      shipping: {
        method: "Colis suivi <bpost>",
        address: "Léa Martin\nRue Basse 2\n1000 Bruxelles\nBelgique",
      },
    });
    expect(m.text).toContain(
      "Cercle des étudiants en droit prépare votre commande. Un e-mail vous donnera le lien de suivi à l’expédition.",
    );
    expect(m.text).toContain("Livraison : 4,90\u00a0€");
    // le taux de TVA de chaque produit, sous son nom (RG-SHOP-10) ; la livraison n'est pas une ligne de la commande
    expect(m.text).toContain(
      "1 × Sweat du cercle, TVA 21\u00a0% : 35,00\u00a0€",
    );
    expect(m.text).toContain("2 × Gobelet, TVA 6\u00a0% : 6,00\u00a0€");
    expect(m.html).toContain(">TVA 6\u00a0%</span>");
    expect(m.text).toContain(
      "dont TVA 21\u00a0%\u00a0: 7,97\u00a0€ et TVA 6\u00a0%\u00a0: 0,34\u00a0€",
    );
    expect(m.text).toContain(
      "Livraison à : Léa Martin, Rue Basse 2, 1000 Bruxelles, Belgique (Colis suivi <bpost>)",
    );
    expect(m.html).toContain("Léa Martin<br>Rue Basse 2<br>1000 Bruxelles");
    expect(m.html).toContain("Colis suivi &lt;bpost&gt;");
    expect(m.text).toContain("son reçu et le suivi de sa livraison.");
    expect(m.text).not.toContain("code de retrait");
    expect(m.text).toContain("Droit de rétractation");
  });

  it("vendeur sans adresse ni contact, sans marque : le pied nomme le vendeur, la mention d'Evoly reste", () => {
    const m = shopWithdrawalEmail({ ...BASE, address: null });
    expect(m.text).toContain(
      "Vendu par Cercle des étudiants en droit.\nBilletterie propulsée par Evoly",
    );
  });

  it("prête à retirer : sans instructions, le lieu seul dans l'aperçu ; un sigle garde ses capitales", () => {
    const ready = (instructions: string | null) =>
      shopOrderReadyEmail({ ...BASE, pickup: { ...PICKUP, instructions } })
        .html;
    expect(ready(null)).toContain(">Retrait\u00a0: Local du cercle.&#847;");
    expect(ready("UCL, bâtiment B\nau 2e étage")).toContain(
      ">Retrait\u00a0: Local du cercle, UCL, bâtiment B au 2e étage.&#847;",
    );
    expect(ready("UCL, bâtiment B\nau 2e étage")).toContain(
      "UCL, bâtiment B<br>au 2e étage",
    );
  });

  it("remboursement de moins de 2 € : « remboursé » au singulier", () => {
    const m = shopRefundEmail({ ...BASE, amount: "1,50 €", amountValue: 1.5 });
    expect(m.html).toContain(">1,50\u00a0€ remboursé.&#847;");
  });
});

describe("e-mails de la boutique dans les 7 langues", () => {
  afterEach(() => vi.restoreAllMocks());
  const all = (locale: (typeof LOCALES)[number]) => {
    const base = { ...BASE, locale, brand: brandOf({ brand: "logo" }) };
    return [
      shopOrderConfirmedEmail({ ...base, receipt: RECEIPT, pickup: PICKUP }),
      shopOrderConfirmedEmail({
        ...base,
        receipt: { ...RECEIPT, shipping: "4,90 €", total: "45,90 €" },
        pickup: null,
        shipping: { method: "Colis suivi", address: "Rue Basse 2" },
      }),
      shopOrderReadyEmail({ ...base, pickup: PICKUP }),
      shopOrderShippedEmail({ ...base, ...SHIPPED }),
      shopRefundEmail({ ...base, amount: "41,00 €", amountValue: 41 }),
      shopWithdrawalEmail(base),
    ];
  };
  const titles = (locale: (typeof LOCALES)[number]) => {
    const s = EMAIL_MESSAGES[locale].shop;
    return [
      s.orderConfirmed.title,
      s.orderConfirmed.title,
      s.orderReady.title,
      s.orderShipped.title,
      s.orderRefunded.title,
      s.withdrawal.title,
    ];
  };
  const fr = all("fr");
  it.each(LOCALES)(
    "%s : sans erreur, objet et titre traduits, aucune clé brute",
    (locale) => {
      const errors = vi.spyOn(console, "error").mockImplementation(() => {});
      const mails = all(locale);
      expect(errors).not.toHaveBeenCalled();
      mails.forEach((m, i) => {
        const flat = (h: string) => h.replace(/\u00a0/g, " ");
        expect(flat(m.html)).toContain(flat(titles(locale)[i]!));
        if (locale !== "fr") {
          expect(m.subject).not.toBe(fr[i]!.subject);
          expect(titles(locale)[i]).not.toBe(titles("fr")[i]);
        }
        expect(m.html).not.toMatch(/\b(shop|common)\.[a-zA-Z]/);
        expect(m.text).not.toMatch(/\b(shop|common)\.[a-zA-Z]/);
        expect(m.html).toContain(`lang="${locale}"`);
      });
    },
  );
});
