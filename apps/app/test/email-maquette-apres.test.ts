import { describe, expect, it } from "vitest";
import { EMAIL_MESSAGES, LOCALES, type Locale } from "@evoly/i18n";
import {
  latePaymentRefundEmail,
  participantLinkEmail,
  refundEmail,
  resaleSellerEmail,
  seatChangedEmail,
  seatName,
  ticketsLookupEmail,
} from "@/server/email/afterSaleMails";
import type { RenderedEmail } from "@/server/email/templates";
import {
  brandOf,
  EV,
  expectSame,
  maquette,
  ORG,
  type Setting,
  WHEN,
  WHERE,
} from "./helpers/maquette";

/*
 * Les e-mails après l'achat (billets retrouvés, Mon espace, paiement tardif, remboursements, revente, place changée)
 * suivent la maquette validée (`UIUX/emails.html`), au caractère près, avec plusieurs réglages de marque.
 */

const URL = "https://cercle.evoly.me/billets/jeton";
const SPACE =
  "https://app.evoly.me/mon-espace/connexion/eyJlIjoibGVhQGV4ZW1wbGUuYmUiLCJ4IjoxNzk4MDQ2MDAwfQ.Xr4wPq8LmZ2t";
/** L'événement de la maquette, tel que les appelants le passent. */
const EVENT = { eventTitle: EV, when: WHEN, where: WHERE, online: null };
const BASE = {
  locale: "fr" as Locale,
  organizationName: ORG,
  firstName: "Léa",
  ...EVENT,
};
/** L'e-mail d'un événement pour un réglage de la maquette : la marque, et l'image de l'événement s'il en a une. */
const base = (s: Setting) => ({
  ...BASE,
  brand: brandOf(s),
  image: s.image ? { dark: s.image } : null,
});

/** Chaque variante de la maquette et l'e-mail de l'application qui la rend, pour un réglage de marque. */
const VARIANTS: Array<[string, number, (s: Setting) => RenderedEmail]> = [
  [
    "retrouver",
    0,
    (s) =>
      ticketsLookupEmail({
        brand: brandOf(s),
        locale: "fr",
        organizationName: ORG,
        orders: [
          { eventTitle: EV, when: WHEN, url: URL },
          {
            eventTitle: "Gala d’hiver",
            when: "Vendredi 5 février 2027, 19 h 30",
            url: URL,
          },
        ],
      }),
  ],
  [
    "tardif",
    0,
    (s) =>
      latePaymentRefundEmail({
        ...base(s),
        amount: "46,30 €",
      }),
  ],
  [
    "remboursement",
    0,
    (s) =>
      refundEmail({
        ...base(s),
        kind: "PROCESSED",
        amount: "44,00 €",
        count: 2,
        reference: "EV-1048",
      }),
  ],
  [
    "remboursement",
    1,
    (s) =>
      refundEmail({
        ...base(s),
        kind: "REJECTED",
        amount: null,
        count: 0,
        message: "Demande arrivée après la date limite.",
        url: URL,
      }),
  ],
  [
    "remboursement",
    2,
    (s) =>
      refundEmail({
        ...base(s),
        kind: "CANCELLED",
        amount: "44,00 €",
        count: 2,
        message: "La salle n’est plus disponible ce soir-là.",
      }),
  ],
  [
    "revente",
    0,
    (s) =>
      resaleSellerEmail({
        ...base(s),
        kind: "SOLD",
        amount: "21,08 €",
      }),
  ],
  [
    "revente",
    1,
    (s) =>
      resaleSellerEmail({
        ...base(s),
        kind: "CANCELLED",
        amount: null,
        url: URL,
      }),
  ],
  [
    "revente",
    2,
    (s) =>
      resaleSellerEmail({
        ...base(s),
        kind: "EXPIRED",
        amount: null,
        url: URL,
      }),
  ],
  [
    "place",
    0,
    (s) =>
      seatChangedEmail({
        ...base(s),
        from: "Rang C, place 12",
        to: "Rang B, place 8",
        url: URL,
      }),
  ],
];

/* Logo ; couleur claire seule ; aucune marque (thème d'Evoly) ; couleur sombre sans la mention d'Evoly. */
const SETTINGS: Setting[] = [
  { brand: "logo" },
  { brand: "color", color: "#FFD43B" },
  { brand: "none" },
  { brand: "color", color: "#7a1f3d", mention: "off" },
];

describe("e-mails après l'achat conformes à la maquette validée (UIUX/emails.html)", () => {
  for (const [id, v, mail] of VARIANTS)
    it.each(SETTINGS)(`${id} ${v}, $brand $color $mention`, (s) => {
      expectSame(mail(s).html, maquette(id, v, s));
    });

  /* « Image de l'événement » : sous le voile de l'en-tête, pour chaque e-mail qui y pose l'événement. */
  const image = "https://app.evoly.me/api/email/cover/ev1-0123456789ab.jpg";
  it.each(VARIANTS.filter(([id]) => id !== "retrouver"))(
    "%s %i avec l'image de l'événement",
    (id, v, mail) => {
      const s: Setting = { brand: "logo", color: "#7a1f3d", image };
      expectSame(mail(s).html, maquette(id, v, s));
    },
  );

  it("Mon espace, au thème d'Evoly", () => {
    const mail = participantLinkEmail({ locale: "fr", url: SPACE });
    expectSame(mail.html, maquette("espace", 0, { brand: "none" }));
    expect(mail.subject).toBe("Votre lien vers vos billets Evoly");
    // le lien entier dans la version texte, après le bouton
    expect(mail.text).toContain("Ouvrir mon espace : " + SPACE + "\n");
  });

  it("objet et aperçu de la maquette, avec la typographie française", () => {
    const s: Setting = { brand: "logo" };
    const [, , cancelled] = VARIANTS.find(
      ([id, v]) => id === "remboursement" && v === 2,
    )!;
    const m = cancelled(s);
    expect(m.subject).toBe("Événement annulé\u00a0: Bal des Lumières");
    expect(m.html).toContain(
      "Le prix de vos billets vous est remboursé, sans rien faire.",
    );
    const [, , seat] = VARIANTS.find(([id]) => id === "place")!;
    expect(seat(s).subject).toBe(
      "Votre place a changé\u00a0: Bal des Lumières",
    );
  });
});

describe("cas que la maquette ne dessine pas", () => {
  const brand = brandOf({ brand: "logo" });

  it("un seul billet remboursé : au singulier, le montant sous la référence", () => {
    const m = refundEmail({
      ...BASE,
      brand,
      kind: "PROCESSED",
      amount: "22,00 €",
      count: 1,
      reference: "EV-1048",
    });
    expect(m.text).toContain(
      "Votre billet vous est remboursé sur votre moyen de paiement d’origine, sous quelques jours selon votre banque. Il n’est plus valable.",
    );
    expect(m.text).toContain("Commande EV-1048\nRemboursé : 22,00\u00a0€");
  });

  it("billets gratuits annulés : ni montant ni « remboursement »", () => {
    const m = refundEmail({
      ...BASE,
      brand,
      kind: "PROCESSED",
      amount: null,
      count: 2,
      reference: "EV-1048",
    });
    expect(m.subject).toBe("Vos billets pour Bal des Lumières sont annulés");
    expect(m.text).toContain(
      "Vos 2 billets sont annulés. Ils ne sont plus valables.",
    );
    expect(m.text).not.toMatch(/rembours|€/i);
  });

  it("options seules remboursées : « vos options », jamais « votre billet »", () => {
    const m = refundEmail({
      ...BASE,
      brand,
      kind: "PROCESSED",
      amount: "6,00 €",
      count: 0,
    });
    expect(m.text).toContain("Vos options vous sont remboursées");
    expect(m.text).not.toContain("billet vous est");
  });

  it("événement gratuit annulé : billets plus valables, sans montant", () => {
    const m = refundEmail({
      ...BASE,
      brand,
      kind: "CANCELLED",
      amount: null,
      count: 1,
      message: null,
    });
    expect(m.text).toContain(
      "L’organisateur a annulé l’événement. Votre billet n’est plus valable.",
    );
    expect(m.text).not.toMatch(/rembours|Message de l’organisateur/);
  });

  it("RG-REF-12 : commande gratuite, annulation refusée : l'e-mail ne parle pas de remboursement, dans les sept langues", () => {
    for (const locale of ["fr", "nl", "de", "en", "es", "it", "pt"] as const) {
      const of = (free: boolean) =>
        refundEmail({
          ...BASE,
          locale,
          brand,
          kind: "REJECTED",
          amount: null,
          count: 0,
          free,
          url: URL,
        });
      expect(of(true).subject).not.toBe(of(false).subject);
      expect(of(true).subject + of(true).text).not.toMatch(
        /rembours|terugbetal|erstatt|refund|reembols|rimbors/i,
      );
    }
  });

  it("message de l'organisateur échappé, ses retours à la ligne gardés", () => {
    const m = refundEmail({
      ...BASE,
      eventTitle: "Gala <script>",
      brand,
      kind: "REJECTED",
      amount: null,
      count: 0,
      message: "<b>Merci</b> & à bientôt\nL’équipe",
      url: URL,
    });
    expect(m.html).not.toContain("<script>");
    expect(m.html).not.toContain("<b>Merci</b>");
    expect(m.html).toContain(
      "&lt;b&gt;Merci&lt;/b&gt; &amp; à bientôt<br>L’équipe",
    );
    expect(m.text).toMatch(
      /Message de l’organisateur\s*\n<b>Merci<\/b> & à bientôt\nL’équipe\n/,
    );
  });

  it("place revendue gratuitement : rien à rendre, l'ancien billet n'est plus valable", () => {
    const m = resaleSellerEmail({
      ...BASE,
      brand,
      kind: "SOLD",
      amount: null,
    });
    expect(m.text).toContain(
      "Elle a trouvé preneur. Votre ancien billet n’est plus valable.",
    );
    expect(m.text).not.toContain("rembours");
  });

  it("le lien d'un événement en ligne : seulement à qui garde un billet valable", () => {
    const online = "https://meet.exemple.be/bal";
    const e = { ...BASE, brand, where: null, online };
    const shown = [
      refundEmail({ ...e, kind: "REJECTED", amount: null, count: 0, url: URL }),
      resaleSellerEmail({ ...e, kind: "EXPIRED", amount: null, url: URL }),
      seatChangedEmail({ ...e, from: "A1", to: "B2", url: URL }),
    ];
    for (const m of shown) expect(m.text).toContain(online);
    const hidden = [
      latePaymentRefundEmail({ ...e, amount: "46,30 €" }),
      refundEmail({ ...e, kind: "PROCESSED", amount: "44,00 €", count: 2 }),
      refundEmail({ ...e, kind: "CANCELLED", amount: "44,00 €", count: 2 }),
      resaleSellerEmail({ ...e, kind: "SOLD", amount: "21,08 €" }),
    ];
    for (const m of hidden)
      expect(m.html + m.text).not.toContain("meet.exemple.be");
  });

  it("billets retrouvés : la date de chaque événement, un lien chacun", () => {
    const m = ticketsLookupEmail({
      brand,
      locale: "fr",
      organizationName: ORG,
      orders: [
        { eventTitle: EV, when: WHEN, url: `${URL}/1` },
        { eventTitle: "Gala d’hiver", when: WHEN, url: `${URL}/2` },
      ],
    });
    expect(m.text).toContain(`${URL}/1`);
    expect(m.text).toContain(`${URL}/2`);
  });
});

/** Tous les e-mails du lot, dans une langue. */
function all(locale: Locale): Array<[string, RenderedEmail]> {
  const b = { ...BASE, locale, brand: brandOf({ brand: "color" }) };
  return [
    [
      "lookup",
      ticketsLookupEmail({
        ...b,
        orders: [{ eventTitle: EV, when: WHEN, url: URL }],
      }),
    ],
    ["participant", participantLinkEmail({ locale, url: SPACE })],
    ["latePayment", latePaymentRefundEmail({ ...b, amount: "46,30 €" })],
    [
      "refund.processed",
      refundEmail({
        ...b,
        kind: "PROCESSED",
        amount: "44,00 €",
        count: 2,
        reference: "EV-1048",
      }),
    ],
    [
      "refund.voided",
      refundEmail({ ...b, kind: "PROCESSED", amount: null, count: 2 }),
    ],
    [
      "refund.rejected",
      refundEmail({
        ...b,
        kind: "REJECTED",
        amount: null,
        count: 0,
        message: "Merci",
        url: URL,
      }),
    ],
    [
      "refund.cancelled",
      refundEmail({ ...b, kind: "CANCELLED", amount: "44,00 €", count: 2 }),
    ],
    [
      "resale.sold",
      resaleSellerEmail({ ...b, kind: "SOLD", amount: "21,08 €" }),
    ],
    [
      "resale.cancelled",
      resaleSellerEmail({ ...b, kind: "CANCELLED", amount: null, url: URL }),
    ],
    [
      "resale.expired",
      resaleSellerEmail({ ...b, kind: "EXPIRED", amount: null, url: URL }),
    ],
    [
      "seat",
      seatChangedEmail({
        ...b,
        from: seatName("C", "12", locale),
        to: seatName("B", "8", locale),
        url: URL,
      }),
    ],
  ];
}
const NAMESPACES = [
  "lookup",
  "participant",
  "latePayment",
  "refund",
  "resale",
  "seat",
] as const;
const RAW = new RegExp(
  `\\b(?:common|${NAMESPACES.join("|")})\\.[a-zA-Z]+(?:\\.[a-zA-Z]+)*\\b`,
);

describe("e-mails après l'achat dans les 7 langues", () => {
  const fr = new Map(all("fr"));
  it.each(LOCALES)(
    "%s : chaque e-mail se rend, objet et titre traduits, aucune clé brute",
    (locale) => {
      for (const [name, mail] of all(locale)) {
        const where = `${name} (${locale})`;
        expect(mail.subject.trim(), where).not.toBe("");
        for (const part of [mail.subject, mail.html, mail.text]) {
          expect(part, where).not.toMatch(RAW);
          expect(part, where).not.toMatch(/undefined|NaN|\[object Object\]/);
        }
        expect(mail.html, where).toContain(`lang="${locale}"`);
        if (locale !== "fr") {
          expect(mail.subject, where).not.toBe(fr.get(name)!.subject);
          // le titre de l'en-tête : la première ligne de la version texte, après le nom de la marque d'un organisateur
          const title = (m: RenderedEmail) =>
            m.text.split("\n")[name === "participant" ? 0 : 2]!;
          expect(title(mail), where).not.toBe("");
          expect(title(mail), where).not.toBe(title(fr.get(name)!));
        }
      }
    },
  );

  it("chaque langue a toutes les clés du français pour ce lot", () => {
    const keys = (v: unknown, p = ""): string[] =>
      v && typeof v === "object"
        ? Object.entries(v).flatMap(([k, x]) => keys(x, p ? `${p}.${k}` : k))
        : [p];
    const of = (l: Locale) =>
      NAMESPACES.flatMap((ns) =>
        keys((EMAIL_MESSAGES[l] as Record<string, unknown>)[ns], ns),
      ).sort();
    for (const l of LOCALES) expect(of(l), l).toEqual(of("fr"));
  });

  it("annulation : le prix des billets est rendu, jamais « intégralement » (RG-FEE-40)", () => {
    for (const locale of LOCALES) {
      const m = refundEmail({
        ...BASE,
        locale,
        kind: "CANCELLED",
        amount: "44,00 €",
        count: 2,
      });
      expect(m.text, locale).toMatch(/44,00[ \u00a0]€/);
      expect(m.text, locale).not.toMatch(
        /intégralement|in full|íntegramente|vollen Betrag|per intero|na totalidade|alles terug/i,
      );
    }
  });

  it("langue inconnue : l'anglais, jamais le français", () => {
    const m = ticketsLookupEmail({
      locale: "ja" as never,
      organizationName: ORG,
      orders: [],
    });
    expect(m.subject).toBe("Your tickets");
    expect(m.html).toContain('lang="en"');
  });
});
