import { describe, expect, it } from "vitest";
import {
  latePaymentRefundEmail,
  refundEmail,
  resaleSellerEmail,
  seatChangedEmail,
  ticketsLookupEmail,
} from "@/server/email/afterSaleMails";
import {
  reminderEmail,
  salesOpenEmail,
  waitlistJoinedEmail,
  waitlistOfferEmail,
  waitlistResaleEmail,
} from "@/server/email/eventMails";
import { renderEmail } from "@/server/email/mail";
import {
  orderConfirmationEmail,
  passkeyAddedEmail,
  passkeyRemovedEmail,
  resetPasswordEmail,
  signInCodeEmail,
  verifyEmailEmail,
} from "@/server/email/templates";

const LOCALES = ["fr", "en", "nl", "de", "es", "it", "pt"] as const;
// titre piégé : un organisateur ne doit jamais pouvoir injecter du HTML dans un e-mail
const TITLE = 'Gala <b>"Nuit"</b> & bal';
const URL = "https://club.evoly.me/billets/abc123";
const base = {
  brand: null,
  organizationName: "Club de Mouscron",
  eventTitle: TITLE,
};

/** Chaque modèle, dans chaque variante, et les liens attendus dans la version texte. */
function all(locale: (typeof LOCALES)[number]) {
  const l = { ...base, locale };
  return [
    ["vérification", verifyEmailEmail({ url: URL, locale }), [URL]],
    ["mot de passe", resetPasswordEmail({ url: URL, locale }), [URL]],
    ["code de connexion", signInCodeEmail({ code: "482913", locale }), []],
    [
      "clé d'accès ajoutée",
      passkeyAddedEmail({
        locale,
        device: "iPhone · Safari",
        when: "Mardi 22 décembre 2026, 21:14",
        securityUrl: "https://app.evoly.me/compte/securite",
      }),
      ["https://app.evoly.me/compte/securite"],
    ],
    [
      "clé d'accès retirée",
      passkeyRemovedEmail({
        locale,
        device: null,
        when: "Mardi 22 décembre 2026, 21:14",
        securityUrl: "https://app.evoly.me/compte/securite",
      }),
      ["https://app.evoly.me/compte/securite"],
    ],
    [
      "confirmation",
      orderConfirmationEmail({
        ...l,
        when: "samedi 17 avril 2027, 20:00",
        where: "Salle des fêtes, Mouscron",
        online: null,
        lines: [{ name: "Entrée", quantity: 2 }],
        total: "20 €",
        reference: "EVO-123",
        url: URL,
        firstName: "Léa",
        custom: { html: "<p>Bienvenue</p>", text: "Bienvenue" },
      }),
      [URL],
    ],
    [
      "confirmation gratuite en ligne",
      orderConfirmationEmail({
        ...l,
        when: "samedi 17 avril 2027, 20:00",
        where: null,
        online: "https://meet.exemple.be/gala",
        lines: [{ name: "Entrée", quantity: 1 }],
        total: null,
        reference: "EVO-124",
        url: URL,
        firstName: "Léa",
      }),
      [URL],
    ],
    [
      "billets retrouvés",
      ticketsLookupEmail({
        ...l,
        orders: [{ eventTitle: TITLE, when: "samedi 17 avril 2027", url: URL }],
      }),
      [URL],
    ],
    ...(["SOLD", "CANCELLED", "EXPIRED"] as const).map(
      (kind) =>
        [
          `revente ${kind}`,
          resaleSellerEmail({
            ...l,
            kind,
            firstName: "Léa",
            amount: kind === "SOLD" ? "18 €" : null,
          }),
          [],
        ] as const,
    ),
    ...(["PROCESSED", "REJECTED", "CANCELLED"] as const).map(
      (kind) =>
        [
          `remboursement ${kind}`,
          refundEmail({
            ...l,
            kind,
            firstName: "Léa",
            amount: kind === "REJECTED" ? null : "20 €",
            count: 2,
            message: "Merci de votre compréhension",
          }),
          [],
        ] as const,
    ),
    ...(["REMINDER_J7", "REMINDER_J1", "REMINDER_J0"] as const).map(
      (type) =>
        [
          `rappel ${type}`,
          reminderEmail({
            ...l,
            type,
            organizationAddress: "Rue de la Gare 1, 7700 Mouscron",
            firstName: "Léa",
            when: "samedi 17 avril 2027, 20:00",
            where: "Salle des fêtes",
            tickets: 2,
            ticketsUrl: URL,
            unsubscribeEventUrl: `${URL}/stop`,
          }),
          [URL],
        ] as const,
    ),
    [
      "siège modifié",
      seatChangedEmail({
        ...l,
        firstName: "Léa",
        from: "Rang A, siège 4",
        to: "Rang B, siège 7",
        url: URL,
      }),
      [URL],
    ],
    [
      "ouverture des ventes",
      salesOpenEmail({
        ...l,
        when: "samedi 17 avril 2027",
        url: URL,
        unsubscribeUrl: `${URL}/stop`,
      }),
      [URL],
    ],
    ["paiement tardif", latePaymentRefundEmail({ ...l, amount: "20 €" }), []],
    [
      "liste d'attente : inscription",
      waitlistJoinedEmail({
        ...l,
        ticketTypeName: "Entrée",
        unsubscribeUrl: `${URL}/stop`,
      }),
      [`${URL}/stop`],
    ],
    ...[1, 2].map(
      (quantity) =>
        [
          `liste d'attente : offre de ${quantity}`,
          waitlistOfferEmail({
            ...l,
            ticketTypeName: "Entrée",
            quantity,
            until: "21:30",
            url: URL,
            unsubscribeUrl: `${URL}/stop`,
          }),
          [URL],
        ] as const,
    ),
    [
      "liste d'attente : revente",
      waitlistResaleEmail({
        ...l,
        ticketTypeName: "Entrée",
        until: "21:30",
        url: URL,
        unsubscribeUrl: `${URL}/stop`,
      }),
      [URL],
    ],
  ] as const;
}

describe("modèles d'e-mails (section 10)", () => {
  for (const locale of LOCALES) {
    it(`${locale} : chaque modèle et chaque variante se rendent complètement, sans valeur cassée ni HTML injecté`, () => {
      for (const [name, mail, links] of all(locale)) {
        const where = `${name} (${locale})`;
        expect(mail.subject.trim(), where).not.toBe("");
        expect(mail.html, where).toContain("<html");
        expect(mail.text.trim(), where).not.toBe("");
        for (const part of [mail.subject, mail.html, mail.text])
          expect(part, where).not.toMatch(/undefined|NaN|\[object Object\]/);
        expect(mail.html, where).not.toContain('<b>"Nuit"</b>'); // titre échappé dans le HTML
        for (const link of links) expect(mail.text, where).toContain(link);
      }
    });
  }

  it("les variantes d'un même modèle ont des objets différents, et chaque langue a les siens", () => {
    const objets = (["SOLD", "CANCELLED", "EXPIRED"] as const).map(
      (kind) =>
        resaleSellerEmail({
          ...base,
          locale: "fr",
          kind,
          firstName: "Léa",
          amount: "18 €",
        }).subject,
    );
    expect(new Set(objets).size).toBe(3);
    const parLangue = LOCALES.map(
      (locale) =>
        latePaymentRefundEmail({ ...base, locale, amount: "20 €" }).subject,
    );
    expect(new Set(parLangue).size).toBe(LOCALES.length);
  });
});

describe("code de connexion (parcours /start)", () => {
  it("le code en deux groupes de trois dans l'objet et le texte, d'un seul tenant dans le HTML, sans bouton ni lien", () => {
    for (const locale of LOCALES) {
      const mail = signInCodeEmail({ code: "482913", locale });
      expect(mail.subject, locale).toContain("482\u00a0913");
      expect(mail.text, locale).toContain("482\u00a0913");
      // l'écart entre les groupes est un interlettrage : copié, le code reste d'un seul tenant
      expect(mail.html.replace(/<[^>]+>/g, ""), locale).toContain("482913");
      expect(mail.html, locale).not.toMatch(/<a\b|href=/i);
      expect(mail.text, locale).not.toMatch(/https?:\/\//);
    }
    const fr = signInCodeEmail({ code: "482913", locale: "fr" });
    expect(fr.subject).toBe("482\u00a0913 est votre code Evoly");
    expect(fr.text).toContain("Il est valable 10 minutes.");
    // dans la langue demandée (ce que vérifiait le test du parcours /start, retiré à la fusion des deux branches)
    const de = signInCodeEmail({ code: "482913", locale: "de" });
    expect(de.subject).toBe("482\u00a0913 ist Ihr Evoly-Code");
    expect(de.text).toContain("10 Minuten");
    // un code d'une autre longueur reste tel quel
    expect(signInCodeEmail({ code: "12", locale: "fr" }).subject).toMatch(
      /^12 est votre code Evoly$/,
    );
  });

  it("chaque langue a son objet, et un code inattendu est échappé tel quel", () => {
    const objets = LOCALES.map(
      (locale) => signInCodeEmail({ code: "482913", locale }).subject,
    );
    expect(new Set(objets).size).toBe(LOCALES.length);
    const odd = signInCodeEmail({ code: '<b>"1"</b>', locale: "fr" });
    expect(odd.html).not.toContain('<b>"1"</b>');
    expect(odd.html).toContain("&lt;b&gt;&quot;1&quot;&lt;/b&gt;");
  });
});

describe("« e-mail » ne se coupe pas au trait d'union", () => {
  const NW = '<span style="white-space:nowrap">';
  const mail = (locale: (typeof LOCALES)[number]) =>
    passkeyAddedEmail({
      locale,
      device: null,
      when: "Mardi 22 décembre 2026, 21:14",
      securityUrl: "https://app.evoly.me/compte/securite",
    });

  it("dans l'encadré comme dans les paragraphes et le pied, en minuscules ou en capitales, jamais dans le texte brut", () => {
    const fr = mail("fr");
    // l'encadré « Ce n'est pas vous ? » : « répondez à cet e-mail »
    expect(fr.html).toContain(`cet ${NW}e-mail</span>`);
    // le paragraphe : « ni code par e-mail »
    expect(fr.html).toContain(`par ${NW}e-mail</span>`);
    const de = mail("de");
    expect(de.html).toContain(`${NW}E-Mail</span>`);
    expect(fr.text).not.toContain("<span");
    expect(fr.text).toContain("répondez à cet e-mail");
  });

  it("ni dans un mot composé, ni dans une balise ; dans une liste, une citation et une fiche", () => {
    const { html } = renderEmail({
      lang: "de",
      subject: "Test",
      preheader: "",
      brand: { kind: "evoly" },
      blocks: [
        { t: "title", text: "Test" },
        {
          t: "p",
          html: 'Ihre E-Mail-Adresse: <a href="https://x.test/e-mail">e-mail</a>',
        },
        { t: "list", items: ["Eine E-Mail pro Tag"] },
        { t: "quote", html: "Antworten Sie auf diese E-Mail." },
        { t: "facts", rows: [["Kanal", "E-Mails"]] },
      ],
      footer: ["Fußzeile"],
    });
    expect(html).toContain("Ihre E-Mail-Adresse");
    expect(html).not.toContain(`${NW}E-Mail</span>-Adresse`);
    expect(html).toContain('href="https://x.test/e-mail"');
    expect(html).toContain(`>${NW}e-mail</span></a>`);
    expect(html).toContain(`Eine ${NW}E-Mail</span> pro Tag`);
    expect(html).toContain(`diese ${NW}E-Mail</span>.`);
    expect(html).toContain(`${NW}E-Mails</span>`);
  });
});
