import { describe, expect, it } from "vitest";
import { orderConfirmationEmail } from "@/server/email/templates";
import {
  brandOf,
  CONTACT,
  EV,
  expectSame,
  maquette,
  ORG,
  type Setting,
  WHEN,
  WHERE,
} from "./helpers/maquette";

/* « Vos billets » suit la maquette validée (`UIUX/emails.html`), au caractère près. */

const PAID = {
  locale: "fr" as const,
  organizationName: ORG,
  eventTitle: EV,
  when: WHEN,
  where: WHERE,
  online: null,
  lines: [{ name: "Normal", quantity: 2 }],
  total: "46,30 €",
  reference: "EV-1048",
  url: "https://cercle.evoly.me/billets/jeton",
  firstName: "Léa",
  refund: {
    policy: "UNTIL_DEADLINE" as const,
    deadline: "2 janvier 2027",
    feeMode: "MINUS_FEES" as const,
  },
  serviceFee: {
    tickets: "44,00 €",
    fee: "2,30 €",
    seller: "Evoly Solutions, Mouscron (Belgique), TVA BE1043315766",
    vat: "0,40 €",
    rate: "21 %",
  },
};

describe("e-mails conformes à la maquette validée (UIUX/emails.html)", () => {
  const settings: Setting[] = [
    { brand: "logo", create: "on" },
    { brand: "color", color: "#FFD43B", create: "on" },
    { brand: "none", create: "on" },
    { brand: "color", color: "#7a1f3d", mention: "off" },
  ];
  it.each(settings)("« Vos billets » payés, $brand $color", (s) => {
    const mail = orderConfirmationEmail({ ...PAID, brand: brandOf(s) });
    expectSame(mail.html, maquette("commande", 0, s));
  });
  it("« Vos billets » avec l'image de l'événement dans l'en-tête", () => {
    const image = "https://app.evoly.me/api/email/cover/ev1-0123456789ab.jpg";
    const s: Setting = {
      brand: "logo",
      color: "#7a1f3d",
      create: "on",
      image,
    };
    const mail = orderConfirmationEmail({
      ...PAID,
      brand: brandOf(s),
      image: { dark: image },
    });
    expectSame(mail.html, maquette("commande", 0, s));
  });
  it("« Vos billets » avec le texte de l'organisateur (éditeur visuel)", () => {
    const s: Setting = { brand: "logo", create: "on" };
    const custom = {
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: "Infos pratiques" }],
        },
        {
          type: "bulletList",
          content: [
            "Vestiaire gratuit à l’entrée.",
            "Tenue de soirée conseillée.",
            "Navette depuis la gare de Namur à 19 h 30.",
          ].map((text) => ({
            type: "listItem",
            content: [{ type: "paragraph", content: [{ type: "text", text }] }],
          })),
        },
      ],
    };
    const mail = orderConfirmationEmail({
      ...PAID,
      brand: brandOf(s),
      custom,
    });
    expectSame(mail.html, maquette("commande", 1, s));
  });
  it("« Vos billets » : les noms des tarifs et de l'événement sont échappés", () => {
    const mail = orderConfirmationEmail({
      ...PAID,
      brand: brandOf({ brand: "logo" }),
      eventTitle: "Bal <i>des</i> Lumières",
      lines: [{ name: '<b onclick="x">VIP</b> & Co', quantity: 1 }],
    });
    expect(mail.html).toContain(
      "&lt;b onclick=&quot;x&quot;&gt;VIP&lt;/b&gt; &amp; Co",
    );
    expect(mail.html).not.toContain("<b onclick");
    expect(mail.html).not.toContain("<i>des</i>");
    expect(mail.text).toContain('<b onclick="x">VIP</b> & Co');
  });
  it("« Vos billets » gratuits, en ligne", () => {
    const s: Setting = { brand: "color", create: "on" };
    const mail = orderConfirmationEmail({
      ...PAID,
      brand: brandOf(s),
      where: null,
      online: "https://meet.exemple.be/bal-des-lumieres",
      lines: [{ name: "Invitation", quantity: 1 }],
      total: null,
      reference: "EV-1049",
      refund: null,
      serviceFee: null,
    });
    expectSame(mail.html, maquette("commande", 2, s));
  });
});
