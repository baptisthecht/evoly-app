import { LOCALES } from "@evoly/i18n";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  referralRewardedEmail,
  subscriptionEmail,
  type SubscriptionEmailKind,
  type SubVars,
  venuePayoutEmail,
} from "@/server/email/legacyMails";
import { expectSame, maquette, ORG, type Setting } from "./helpers/maquette";
import type { RenderedEmail } from "@/server/email/templates";

/*
 * Les e-mails de l'ancien modèle économique (abonnement Pro, lieu partenaire, parrainage) suivent la maquette validée
 * (`UIUX/emails.html`, « Abonnement Pro » et « Relevés, lieux partenaires, parrainage »), au caractère près. Ce sont
 * des e-mails d'Evoly : le réglage de marque de la maquette ne les change pas.
 */

const EVOLY: Setting = { brand: "none" };
const URL = "https://app.evoly.me/o/cercle-droit/billing";
/* Les valeurs de la maquette : une échéance mensuelle à 29,00 €, carte Visa. */
const VARS: SubVars = {
  number: "EV-2026-0042",
  amount: "29,00 €",
  nextDate: "15 janvier 2027",
  nextAmount: "29,00 €",
  method: "Visa •••• 4242",
};
const sub = (
  kind: SubscriptionEmailKind,
  locale: (typeof LOCALES)[number] = "fr",
  vars: SubVars = VARS,
) =>
  subscriptionEmail({
    kind,
    locale,
    organizationName: ORG,
    firstName: "Léa",
    url: URL,
    vars,
  });

describe("e-mails de l'ancien modèle conformes à la maquette validée (UIUX/emails.html)", () => {
  /* Les variantes de la maquette, dans son ordre. */
  const variants: Array<[SubscriptionEmailKind, number]> = [
    ["STARTED", 0],
    ["SCHEDULED", 1],
    ["FIRST_CHARGE", 2],
    ["RENEWAL_NOTICE", 3],
    ["INVOICE", 4],
    ["PAYMENT_FAILED", 5],
  ];
  it.each(variants)("abonnement %s", (kind, v) => {
    expectSame(sub(kind).html, maquette("abonnement", v, EVOLY));
  });

  it("versement à un lieu partenaire", () => {
    const mail = venuePayoutEmail({
      locale: "fr",
      organizationName: ORG,
      firstName: "Léa",
      amount: "312,40 €",
    });
    expectSame(mail.html, maquette("releves", 1, EVOLY));
    expect(mail.subject).toBe(
      "Lieu partenaire\u00a0: 312,40\u00a0€ versés sur votre compte",
    );
  });

  it("parrainage récompensé", () => {
    const mail = referralRewardedEmail({
      locale: "fr",
      organizationName: ORG,
      referredName: "Les Nuits du Quai",
    });
    expectSame(mail.html, maquette("releves", 2, EVOLY));
    expect(mail.subject).toBe("Un mois de Pro offert grâce à votre parrainage");
  });
});

describe("e-mails de l'ancien modèle : cas que la maquette ne dessine pas", () => {
  it("moyen de paiement inconnu : pas de parenthèses ; facture sans prochain paiement : pas d'annonce", () => {
    const { number, amount, nextDate, nextAmount } = VARS;
    const scheduled = sub("SCHEDULED", "fr", { ...VARS, method: null });
    expect(scheduled.text).toContain(
      "Votre moyen de paiement est enregistré. Rien à payer",
    );
    expect(scheduled.html).not.toContain("()");
    const renewal = sub("RENEWAL_NOTICE", "fr", { nextDate, nextAmount });
    expect(renewal.text).toContain(
      "29,00\u00a0€ seront prélevés le 15 janvier 2027. Pour changer",
    );
    expect(renewal.html).toContain(
      "29,00\u00a0€ seront prélevés le 15 janvier 2027.&#847;",
    );
    const invoice = sub("INVOICE", "fr", { number, amount });
    expect(invoice.text).not.toContain("Prochain paiement");
    expect(invoice.text).toContain(
      "Merci pour votre paiement de 29,00\u00a0€. Votre facture est jointe",
    );
    expect(sub("INVOICE").text).toContain(
      "sur la page Abonnement. Prochain paiement le 15 janvier 2027\u00a0: 29,00\u00a0€ (Visa •••• 4242).",
    );
  });

  it("fin d'un Pro offert et retour en Free : même forme, toujours le bouton vers la page Abonnement", () => {
    for (const kind of ["PRO_ENDING", "ENDED"] as const) {
      const mail = sub(kind);
      expect(mail.text).toContain("Bonjour Léa,");
      expect(mail.text).toContain(`Gérer mon abonnement : ${URL}`);
      expect(mail.html).toContain(`href="${URL}"`);
    }
    expect(sub("ENDED").subject).toBe(
      "Votre organisation est repassée en Free",
    );
  });

  it("parrainage sans nom d'organisation ; noms piégés échappés", () => {
    const unnamed = referralRewardedEmail({
      locale: "fr",
      organizationName: ORG,
      referredName: null,
    });
    expect(unnamed.text).toContain(
      "Bonne nouvelle\u00a0: l’organisation que vous avez parrainée a réalisé sa première vente.",
    );
    expect(unnamed.html).toContain(
      "L’organisation que vous avez parrainée a réalisé sa première vente.",
    );
    const trap = referralRewardedEmail({
      locale: "fr",
      organizationName: "<i>Cercle</i>",
      referredName: "<b>Club piégé</b>",
    });
    expect(trap.html).not.toContain("<b>Club piégé</b>");
    expect(trap.html).not.toContain("<i>Cercle</i>");
    expect(trap.html).toContain("&lt;b&gt;Club piégé&lt;/b&gt;");
    const venue = venuePayoutEmail({
      locale: "fr",
      organizationName: ORG,
      firstName: "<b>Léa</b>",
      amount: "312,40 €",
    });
    expect(venue.html).not.toContain("<b>Léa</b>");
  });
});

describe("e-mails de l'ancien modèle dans les 7 langues", () => {
  afterEach(() => vi.restoreAllMocks());
  const KINDS: SubscriptionEmailKind[] = [
    "STARTED",
    "SCHEDULED",
    "FIRST_CHARGE",
    "RENEWAL_NOTICE",
    "INVOICE",
    "PAYMENT_FAILED",
    "PRO_ENDING",
    "ENDED",
  ];
  const all = (
    locale: (typeof LOCALES)[number],
  ): Array<readonly [string, RenderedEmail]> => [
    ...KINDS.map((kind) => [kind, sub(kind, locale)] as const),
    ["INVOICE sans échéance", sub("INVOICE", locale, { amount: "29,00 €" })],
    [
      "SCHEDULED sans moyen de paiement",
      sub("SCHEDULED", locale, { ...VARS, method: undefined }),
    ],
    [
      "lieu partenaire",
      venuePayoutEmail({
        locale,
        organizationName: ORG,
        firstName: "Léa",
        amount: "312,40 €",
      }),
    ],
    [
      "parrainage",
      referralRewardedEmail({
        locale,
        organizationName: ORG,
        referredName: "Les Nuits du Quai",
      }),
    ],
    [
      "parrainage sans nom",
      referralRewardedEmail({
        locale,
        organizationName: ORG,
        referredName: null,
      }),
    ],
  ];
  const french = all("fr");
  /* Le titre de l'en-tête, première ligne de la version texte. */
  const title = (text: string) => text.split("\n")[0]!;

  it.each(LOCALES.filter((l) => l !== "fr"))(
    "%s : chaque e-mail se rend sans erreur, objet et titre traduits, sans clé brute",
    (locale) => {
      const errors = vi.spyOn(console, "error").mockImplementation(() => {});
      const mails = all(locale);
      /* Un texte qui manque : next-intl le signale (MISSING_MESSAGE) et écrit sa clé à la place. */
      const missing = errors.mock.calls.map((c) => {
        const e = c[0] as { originalMessage?: string } | undefined;
        return String(e?.originalMessage ?? e);
      });
      expect([...new Set(missing)]).toEqual([]);
      mails.forEach(([name, mail], i) => {
        const where = `${name} (${locale})`;
        const fr = french[i]![1];
        expect(mail.subject, where).not.toBe(fr.subject);
        expect(title(mail.text), where).not.toBe(title(fr.text));
        expect(mail.html, where).toContain(`<html lang="${locale}"`);
        for (const part of [mail.subject, mail.html, mail.text]) {
          expect(part, where).not.toMatch(
            /\b(common|subscription|venue|referral)\.[A-Za-z]/,
          );
          expect(part, where).not.toMatch(/undefined|NaN|\[object Object\]/);
        }
        expect(mail.text, where).not.toMatch(/\b(Bonjour|Votre|Merci)\b/);
      });
    },
  );
});
