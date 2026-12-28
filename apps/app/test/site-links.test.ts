import { acquisitionFromVisit } from "@evoly/core";
import { LOCALES } from "@evoly/i18n";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BUYER_SOURCE, buyerSiteLink, type BuyerPlace } from "@/lib/siteLinks";
import { waitlistJoinedEmail } from "@/server/email/eventMails";
import { orderConfirmationEmail } from "@/server/email/templates";
import { brandOf } from "./helpers/maquette";

const PLACES: BuyerPlace[] = [
  "confirmation",
  "email-billets",
  "mention",
  "email-mention",
  "pass",
];

describe("les liens d'Evoly vus par les acheteurs (RG-BRD-08)", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://evoly.me");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("ce qui propose de vendre mène à la création rapide, la mention à l'accueil, dans la langue de l'acheteur", () => {
    const path = (place: BuyerPlace, locale: (typeof LOCALES)[number]) =>
      new URL(buyerSiteLink(place, locale)).pathname;
    expect(path("confirmation", "fr")).toBe("/start/");
    expect(path("email-billets", "fr")).toBe("/start/");
    expect(path("mention", "fr")).toBe("/");
    expect(path("email-mention", "fr")).toBe("/");
    expect(path("pass", "fr")).toBe("/");
    for (const l of LOCALES.filter((x) => x !== "fr")) {
      expect(path("confirmation", l)).toBe(`/${l}/start/`);
      expect(path("mention", l)).toBe(`/${l}/`);
    }
    expect(buyerSiteLink("confirmation", "fr")).toBe(
      "https://evoly.me/start/?utm_source=billets&utm_medium=referral&utm_campaign=confirmation",
    );
  });

  it("l'étiquette dit l'endroit, jamais la personne : trois paramètres, les mêmes pour tout le monde", () => {
    for (const place of PLACES)
      for (const l of LOCALES)
        expect([
          ...new URL(buyerSiteLink(place, l)).searchParams.entries(),
        ]).toEqual([
          ["utm_source", BUYER_SOURCE],
          ["utm_medium", place.startsWith("email-") ? "email" : "referral"],
          ["utm_campaign", place],
        ]);
  });

  it("l'origine d'un compte reconnaît chaque lien, même ouvert depuis une billetterie d'Evoly (RG-RGPD-08)", () => {
    for (const place of PLACES)
      for (const referrer of ["", "https://club.evoly.me/"])
        expect(
          acquisitionFromVisit({
            url: buyerSiteLink(place, "nl"),
            referrer,
            baseDomain: "evoly.me",
            adsAllowed: true,
          }),
        ).toMatchObject({ source: BUYER_SOURCE, campaign: place });
  });

  it("e-mail des billets : les deux liens dans la langue de l'acheteur ; les autres e-mails, la mention seule ; rien sans la mention (RG-BRD-03)", () => {
    const order = (
      locale: (typeof LOCALES)[number],
      mention?: "off",
    ): string => {
      const { html, text } = orderConfirmationEmail({
        locale,
        organizationName: "Trail des Crêtes",
        eventTitle: "Trail des Crêtes",
        when: "9 mai 2027",
        where: "Annecy",
        online: null,
        lines: [{ name: "21 km", quantity: 1 }],
        total: "0 €",
        reference: "EV-1",
        url: "https://trail.evoly.me/billets/jeton",
        firstName: "Léa",
        refund: { policy: "NON_REFUNDABLE", deadline: null, feeMode: "FULL" },
        serviceFee: null,
        brand: brandOf({ brand: "logo", mention }),
      });
      return html.replace(/&amp;/g, "&") + text;
    };
    for (const l of LOCALES) {
      expect(order(l)).toContain(`href="${buyerSiteLink("email-billets", l)}"`);
      expect(order(l)).toContain(`href="${buyerSiteLink("email-mention", l)}"`);
    }
    expect(order("fr", "off")).not.toContain("utm_source");

    const waiting = waitlistJoinedEmail({
      brand: brandOf({ brand: "logo" }),
      organizationName: "Trail des Crêtes",
      eventTitle: "Trail des Crêtes",
      locale: "de",
      quantity: 1,
      position: 3,
      leaveUrl: "https://trail.evoly.me/liste/quitter",
      ticketName: "21 km",
      when: "9 mai 2027",
      where: "Annecy",
      online: null,
    } as never).html.replace(/&amp;/g, "&");
    expect(waiting).toContain(`href="${buyerSiteLink("email-mention", "de")}"`);
    expect(waiting).not.toContain("email-billets");
  });
});
