import { describe, expect, it } from "vitest";
import { eventChange, type EventWhenWhere, zonedLocalToUtc } from "@evoly/core";
import { EMAIL_MESSAGES, LOCALES, type Locale } from "@evoly/i18n";
import {
  type ChangeFacts,
  changeFacts,
  eventChangedEmail,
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
 * Les e-mails après l'achat (billets retrouvés, Mon espace, paiement tardif, remboursements, revente, place changée, date
 * ou lieu changés) suivent la maquette validée (`UIUX/emails.html`), au caractère près, avec plusieurs réglages de marque.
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

/** « Date, horaire ou lieu changés » : le nouveau rendez-vous de la maquette, dans l'en-tête et dans la fiche. */
const NEW_WHEN = "Samedi 16 janvier 2027, 20 h";
const NEW_WHERE = "Salle du Moulin, Namur";
const LATER = "Samedi 9 janvier 2027, 20 h 30";
const DATE_ROW: ChangeFacts["rows"][number] = {
  label: "date",
  now: NEW_WHEN,
  was: ["date", "samedi 9 janvier 2027, 20 h"],
};
const PLACE_ROW: ChangeFacts["rows"][number] = {
  label: "place",
  now: NEW_WHERE,
  was: ["place", WHERE],
};
const changed = (
  s: Setting,
  facts: ChangeFacts,
  event: { when?: string; where?: string },
  free = false,
) =>
  eventChangedEmail({
    ...base(s),
    ...event,
    facts,
    count: 2,
    free,
    until: { day: "mercredi 6 janvier 2027", time: "15 h 10" },
    url: URL,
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
  [
    "changement",
    0,
    (s) =>
      changed(
        s,
        { what: "date", now: NEW_WHEN, rows: [DATE_ROW] },
        { when: NEW_WHEN },
      ),
  ],
  [
    "changement",
    1,
    (s) =>
      changed(
        s,
        {
          what: "time",
          now: LATER,
          rows: [
            { label: "time", now: LATER, was: ["time", "20 h"] },
            { label: "end", now: "3 h", was: ["time", "2 h"] },
          ],
        },
        { when: LATER },
        true,
      ),
  ],
  [
    "changement",
    2,
    (s) =>
      changed(
        s,
        {
          what: "timeEnd",
          now: "3 h",
          rows: [{ label: "end", now: "3 h", was: ["time", "2 h"] }],
        },
        {},
      ),
  ],
  [
    "changement",
    3,
    (s) =>
      changed(
        s,
        { what: "place", now: NEW_WHERE, rows: [PLACE_ROW] },
        { where: NEW_WHERE },
      ),
  ],
  [
    "changement",
    4,
    (s) =>
      changed(
        s,
        {
          what: "datePlace",
          now: `${NEW_WHEN}, ${NEW_WHERE}`,
          rows: [DATE_ROW, PLACE_ROW],
        },
        { when: NEW_WHEN, where: NEW_WHERE },
      ),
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

describe("date, horaire ou lieu changés (RG-EVT-05) : ce que dit l'e-mail", () => {
  const at = (local: string, zone = "Europe/Paris") =>
    zonedLocalToUtc(local, zone);
  const concert: EventWhenWhere = {
    startsAt: at("2027-01-09T20:00"),
    endsAt: at("2027-01-10T02:00"),
    timezone: "Europe/Paris",
    locationType: "PHYSICAL",
    locationName: "Le Grand Mix",
    addressLine1: "5 place Notre-Dame",
    postalCode: "59200",
    city: "Tourcoing",
  };
  /** Le texte de l'e-mail pour un changement réel, de la règle à la mise en page. */
  const text = (
    after: Partial<EventWhenWhere>,
    before = concert,
    locale: Locale = "fr",
    o: Partial<Parameters<typeof eventChangedEmail>[0]> = {},
  ) => {
    const next = { ...before, ...after };
    const change = eventChange(before, next)!;
    const m = eventChangedEmail({
      ...BASE,
      locale,
      facts: changeFacts(before, next, change, locale),
      count: 2,
      free: false,
      until: { day: "mercredi 6 janvier 2027", time: "15:10" },
      url: URL,
      ...o,
    });
    return m.subject + "\n" + m.text.replace(/\u00a0/g, " ");
  };

  it("la date : la nouvelle en entier, l'ancienne dans la phrase, sans majuscule", () => {
    const t = text({
      startsAt: at("2027-01-16T20:00"),
      endsAt: at("2027-01-17T02:00"),
    });
    expect(t).toMatch(/^La date a changé/);
    expect(t).toContain(
      "Nouvelle date : Samedi 16 janvier 2027, 20:00 (au lieu du samedi 9 janvier 2027, 20:00)",
    );
    expect(t).not.toContain("Nouvelle fin");
  });

  it("l'horaire : la date rappelée, l'ancienne heure seule ; la fin quand elle change aussi", () => {
    const t = text({
      startsAt: at("2027-01-09T21:00"),
      endsAt: at("2027-01-10T04:00"),
    });
    expect(t).toMatch(/^L’horaire a changé/);
    expect(t).toContain(
      "Nouvel horaire : Samedi 9 janvier 2027, 21:00 (au lieu de 20:00)",
    );
    expect(t).toContain("Nouvelle fin : 04:00 (au lieu de 02:00)");
  });

  it("la fin seule : l'objet, le titre et l'aperçu parlent de la fin, dans les sept langues", () => {
    const after = { ...concert, endsAt: at("2027-01-10T03:00") };
    const seen = LOCALES.map((l) => {
      const m = eventChangedEmail({
        ...BASE,
        locale: l,
        facts: changeFacts(concert, after, eventChange(concert, after)!, l),
        count: 2,
        free: false,
        until: null,
        url: URL,
      });
      const preheader = /<div[^>]*display: ?none[^>]*>([^<&]*)/.exec(m.html);
      return `${m.subject.split(":")[0]!.trim()} | ${preheader?.[1]!.replace(/\u00a0/g, " ").trim()}`;
    });
    expect(seen).toEqual([
      "L’heure de fin a changé | Nouvelle fin : 03:00. Vos billets restent valables.",
      "The end time has changed | New end time: 03:00. Your tickets are still valid.",
      "La hora de fin ha cambiado | Nuevo final: 03:00. Tus entradas siguen siendo válidas.",
      "Die Endzeit hat sich geändert | Neues Ende: 03:00. Ihre Tickets bleiben gültig.",
      "L’orario di fine è cambiato | Nuova fine: 03:00. I tuoi biglietti restano validi.",
      "A hora de fim mudou | Novo fim: 03:00. Os seus bilhetes continuam válidos.",
      "De eindtijd is gewijzigd | Nieuw einde: 03:00. Je tickets blijven geldig.",
    ]);
  });

  it("un festival : la fin avec son jour, et « la date » dans l'objet quand ce jour change", () => {
    const festival = { ...concert, endsAt: at("2027-01-11T18:00") };
    const day = text({ endsAt: at("2027-01-12T18:00") }, festival);
    expect(day).toMatch(/^La date de fin a changé/);
    expect(day).toContain(
      "Nouvelle fin : Mardi 12 janvier 2027, 18:00 (au lieu du lundi 11 janvier 2027, 18:00)",
    );
    const hour = text({ endsAt: at("2027-01-11T17:00") }, festival);
    expect(hour).toMatch(/^L’heure de fin a changé/);
    expect(hour).toContain(
      "Nouvelle fin : Lundi 11 janvier 2027, 17:00 (au lieu de 18:00)",
    );
  });

  it("le lieu : l'ancien et le nouveau avec leur adresse", () => {
    const t = text({
      locationName: "L’Aéronef",
      addressLine1: "168 avenue Willy Brandt",
      postalCode: "59777",
      city: "Lille",
    });
    expect(t).toMatch(/^Le lieu a changé/);
    expect(t).toContain(
      "Nouveau lieu : L’Aéronef, 168 avenue Willy Brandt, 59777 Lille (au lieu de Le Grand Mix, 5 place Notre-Dame, 59200 Tourcoing)",
    );
  });

  it("en ligne, sur place, les deux : toujours dit en mots", () => {
    const type = (
      from: EventWhenWhere["locationType"],
      to: EventWhenWhere["locationType"],
    ) => text({ locationType: to }, { ...concert, locationType: from });
    const salle = "Le Grand Mix, 5 place Notre-Dame, 59200 Tourcoing";
    expect(type("PHYSICAL", "ONLINE")).toContain(
      `Nouveau lieu : En ligne (au lieu de ${salle})`,
    );
    expect(type("ONLINE", "PHYSICAL")).toContain(
      `Nouveau lieu : ${salle} (au lieu d’un événement en ligne)`,
    );
    expect(type("HYBRID", "PHYSICAL")).toContain(
      `Nouveau lieu : ${salle} (au lieu de ${salle}, et en ligne)`,
    );
    // un ancien événement publié sans lieu : rien à mettre en face
    const none = { locationName: null, addressLine1: null, postalCode: null };
    expect(
      text({ locationType: "ONLINE" }, { ...concert, ...none, city: null }),
    ).toContain("Nouveau lieu : En ligne\n");
  });

  it("en ligne, un autre fuseau : dit avec l'heure", () => {
    const online: EventWhenWhere = { ...concert, locationType: "ONLINE" };
    const t = text(
      {
        timezone: "Europe/London",
        startsAt: at("2027-01-09T20:00", "Europe/London"),
        endsAt: at("2027-01-10T02:00", "Europe/London"),
      },
      online,
    );
    expect(t).toContain(
      "Nouvel horaire : Samedi 9 janvier 2027, 20:00 (UTC+0) (au lieu de 20:00 (UTC+1))",
    );
  });

  it("un billet au singulier ; une commande gratuite s'annule ; rien à rendre, rien à proposer", () => {
    const after = { startsAt: at("2027-01-16T20:00"), endsAt: null };
    const one = text(after, concert, "fr", { count: 1 });
    expect(one).toContain(
      "Votre billet reste valable, même déjà imprimé : vous n’avez rien à faire.",
    );
    expect(one).toContain(
      "Demandez le remboursement depuis la page de vos billets, jusqu’au mercredi 6 janvier 2027 à 15:10.",
    );
    const free = text(after, concert, "fr", { count: 1, free: true });
    expect(free).toContain("Annulez votre place depuis la page de vos billets");
    expect(free).not.toMatch(/rembours/i);
    expect(text(after, concert, "fr", { until: null })).not.toContain(
      "Vous ne pouvez plus venir",
    );
  });

  it("les sept langues : l'ancienne valeur s'accorde dans la phrase", () => {
    const seen = LOCALES.map((l) =>
      [
        text({ startsAt: at("2027-01-16T20:00"), city: "Lille" }, concert, l),
        text({ startsAt: at("2027-01-09T21:00") }, concert, l),
      ]
        .join("\n")
        .match(
          /\((?:au lieu|instead|en lugar|statt|invece|em vez|in plaats)[^)]*\)/g,
        )!
        .join(" "),
    );
    expect(Object.fromEntries(LOCALES.map((l, i) => [l, seen[i]]))).toEqual({
      fr: "(au lieu du samedi 9 janvier 2027, 20:00) (au lieu de Le Grand Mix, 5 place Notre-Dame, 59200 Tourcoing) (au lieu de 20:00)",
      en: "(instead of Saturday, 9 January 2027, 20:00) (instead of Le Grand Mix, 5 place Notre-Dame, 59200 Tourcoing) (instead of 20:00)",
      es: "(en lugar del sábado, 9 de enero de 2027, 20:00) (en lugar de Le Grand Mix, 5 place Notre-Dame, 59200 Tourcoing) (en lugar de las 20:00)",
      de: "(statt Samstag, 9. Januar 2027, 20:00) (statt Le Grand Mix, 5 place Notre-Dame, 59200 Tourcoing) (statt 20:00)",
      it: "(invece di sabato 9 gennaio 2027, 20:00) (invece di Le Grand Mix, 5 place Notre-Dame, 59200 Tourcoing) (invece delle 20:00)",
      pt: "(em vez de sábado, 9 de janeiro de 2027, 20:00) (em vez de Le Grand Mix, 5 place Notre-Dame, 59200 Tourcoing) (em vez das 20:00)",
      nl: "(in plaats van zaterdag 9 januari 2027, 20:00) (in plaats van Le Grand Mix, 5 place Notre-Dame, 59200 Tourcoing) (in plaats van 20:00)",
    });
  });

  it("le nom d'un lieu est échappé", () => {
    const next = { ...concert, locationName: "<b>Salle</b>", city: "Lille" };
    const m = eventChangedEmail({
      ...BASE,
      facts: changeFacts(concert, next, eventChange(concert, next)!, "fr"),
      count: 1,
      free: false,
      until: null,
      url: URL,
    });
    expect(m.html).toContain("&lt;b&gt;Salle&lt;/b&gt;");
    expect(m.html).not.toContain("<b>Salle</b>");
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
    [
      "change",
      eventChangedEmail({
        ...b,
        facts: {
          what: "datePlace",
          now: `${NEW_WHEN}, ${NEW_WHERE}`,
          rows: [DATE_ROW, PLACE_ROW],
        },
        count: 2,
        free: false,
        until: { day: "mercredi 6 janvier 2027", time: "15:10" },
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
  "change",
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
