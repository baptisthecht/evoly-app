import { describe, expect, it } from "vitest";
import {
  blocksToEmailDoc,
  type EmailBlock,
  type EmailDoc,
  type EmailInline,
} from "@evoly/core";
import { EMAIL_MESSAGES, LOCALES, type Locale } from "@evoly/i18n";
import {
  type CampaignAutomation,
  type CampaignEventCard,
  renderCampaign,
} from "@/server/email/campaignRender";
import {
  campaignCancelledEmail,
  eventFacts,
  newsletterEmail,
  reminderEmail,
  salesOpenEmail,
  untilText,
  waitlistJoinedEmail,
  waitlistOfferEmail,
  waitlistResaleEmail,
} from "@/server/email/eventMails";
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
 * Les e-mails de l'événement (liste d'attente, ouverture des ventes, rappels, e-mails automatiques, campagnes,
 * campagne annulée, lettre d'Evoly) suivent la maquette validée (`UIUX/emails.html`), au caractère près, avec
 * plusieurs réglages de marque.
 */

const ADDRESS = "Rue des Lumières 12, 5000 Namur";
const URL = "https://cercle.evoly.me/bal-des-lumieres";
const STOP = "https://app.evoly.me/desinscription/jeton";
/** L'échéance de la maquette, telle que `untilText` l'écrit (« aujourd’hui à 21:44 » dans l'application). */
const UNTIL = "aujourd’hui à 21 h 44";
const TZ = "Europe/Brussels";

/** Les dates mises en forme par le gabarit (« 2027, 20:00 ») écrites comme dans la maquette (« 2027, 20 h »). */
const hours = (s: string) =>
  s.replace(
    /(\d{4}), (\d{1,2}):(\d\d)/g,
    (_m, y: string, h: string, m: string) =>
      `${y}, ${h}\u00a0h${m === "00" ? "" : "\u00a0" + m}`,
  );
const shown = (m: RenderedEmail): RenderedEmail => ({
  ...m,
  html: hours(m.html),
  text: hours(m.text),
});

/** L'événement de la maquette, tel que les appelants le passent. */
const BASE = {
  locale: "fr" as Locale,
  organizationName: ORG,
  eventTitle: EV,
  when: WHEN,
  where: WHERE,
};
const base = (s: Setting) => ({
  ...BASE,
  brand: brandOf(s),
  image: s.image ? { dark: s.image } : null,
});
const waitlist = (s: Setting) => ({
  ...base(s),
  ticketTypeName: "Normal",
  unsubscribeUrl: STOP,
});
const reminder = (s: Setting) => ({
  ...base(s),
  organizationAddress: ADDRESS,
  firstName: "Léa",
  tickets: 2,
  ticketsUrl: "https://cercle.evoly.me/billets/jeton",
  unsubscribeEventUrl: STOP,
});

/* ---------- Contenus de l'éditeur visuel ---------- */

const text = (t: string): EmailInline => ({ type: "text", text: t });
const para = (...content: EmailInline[]): EmailBlock => ({
  type: "paragraph",
  content,
});
const heading = (t: string): EmailBlock => ({
  type: "heading",
  attrs: { level: 2 },
  content: [text(t)],
});
const doc = (...content: EmailBlock[]): EmailDoc => ({ type: "doc", content });

/** Le texte de l'organisateur pour les rappels (J-1 de la maquette). */
const PROGRAMME = doc(heading("Le programme"), {
  type: "bulletList",
  content: [
    "20 h : accueil et vestiaire.",
    "21 h : ouverture du bal.",
    "2 h : dernière navette vers la gare.",
  ].map((t) => ({ type: "listItem", content: [para(text(t))] })),
});

/** Les e-mails automatiques : le message proposé par défaut (`automations.ts`), converti comme à l'envoi. Les
 *  identifiants des cartes ont la forme de ceux de la base (8 à 40 lettres et chiffres). */
const message = (t: string) => blocksToEmailDoc([{ type: "text", text: t }]);
const card = (id: string): EmailBlock => ({
  type: "eventCard",
  attrs: { eventId: id },
});
const NEXT: CampaignEventCard = {
  title: "Gala d’hiver",
  startsAt: new Date("2027-02-05T18:30:00Z"),
  timezone: TZ,
  place: WHERE,
  url: "https://cercle.evoly.me/gala-d-hiver",
  coverImageUrl: "COVER",
};
const SPRING: CampaignEventCard = {
  title: "Bal des Lumières, édition de printemps",
  startsAt: new Date("2027-04-10T18:00:00Z"),
  timezone: TZ,
  place: WHERE,
  url: "https://cercle.evoly.me/bal-de-printemps",
  coverImageUrl: "COVER",
};
const automation = (
  s: Setting,
  type: CampaignAutomation["type"],
): CampaignAutomation => ({
  type,
  event: {
    title: EV,
    startsAt: new Date("2027-01-09T19:00:00Z"),
    timezone: TZ,
    place: WHERE,
  },
  url: type === "LAST_TICKETS" ? URL : null,
  image: s.image ? { dark: s.image } : null,
});
const campaign = (
  s: Setting,
  o: {
    subject: string;
    previewText?: string | null;
    doc: EmailDoc;
    events?: Map<string, CampaignEventCard>;
    automation?: CampaignAutomation;
    firstName?: string | null;
    locale?: Locale;
  },
) =>
  shown(
    renderCampaign({
      previewText: null,
      brand: brandOf(s),
      organizationName: ORG,
      organizationAddress: ADDRESS,
      firstName: "Léa",
      locale: "fr",
      unsubscribeUrl: STOP,
      events: new Map(),
      ...o,
    }),
  );

/** La campagne de la maquette, telle que l'organisateur l'écrit (un titre, puis le texte). */
const SPRING_DOC = doc(
  heading("Le Bal des Lumières revient au printemps"),
  para(
    text("Bonjour "),
    { type: "mergeTag", attrs: { name: "prenom" } },
    text(","),
  ),
  para(
    text(
      "Merci d’avoir été si nombreux en janvier. Le bal revient le samedi 10 avril, toujours à la salle des fêtes de Namur.",
    ),
  ),
  {
    type: "blockquote",
    content: [
      para(text("« La plus belle soirée de l’année, on revient en avril ! »")),
      para(text("Thomas, venu en janvier")),
    ],
  },
  card("ev0printemps"),
  para(
    text("À très vite,"),
    { type: "hardBreak" },
    text("Le comité du cercle"),
  ),
);

/** La lettre de la maquette (le prénom écrit à la main dans le texte). */
const LETTER_DOC = doc(
  para(text("Bonjour {{prenom}},")),
  para(text("Voici ce qui change ce mois-ci dans votre billetterie.")),
  heading("Les billets dans le Wallet, à vos couleurs"),
  para(
    text(
      "Vos acheteurs ajoutent leur billet à Apple Wallet ou Google Wallet. Il prend votre logo et vos couleurs.",
    ),
  ),
  heading("Des rappels automatiques"),
  para(
    text(
      "J-7, J-1 et le jour J : choisissez ceux qui partent, Evoly s’occupe du reste.",
    ),
  ),
  {
    type: "button",
    attrs: {
      label: "Voir les nouveautés",
      href: "https://evoly.me/nouveautes",
    },
  },
);

/** Chaque variante de la maquette et l'e-mail de l'application qui la rend, pour un réglage de marque. */
const VARIANTS: Array<[string, number, (s: Setting) => RenderedEmail]> = [
  ["liste-attente", 0, (s) => waitlistJoinedEmail(waitlist(s))],
  [
    "liste-attente",
    1,
    (s) =>
      waitlistOfferEmail({
        ...waitlist(s),
        quantity: 1,
        until: UNTIL,
        url: URL,
      }),
  ],
  [
    "liste-attente",
    2,
    (s) => waitlistResaleEmail({ ...waitlist(s), until: UNTIL, url: URL }),
  ],
  [
    "alerte",
    0,
    (s) => salesOpenEmail({ ...base(s), url: URL, unsubscribeUrl: STOP }),
  ],
  ["rappels", 0, (s) => reminderEmail({ ...reminder(s), type: "REMINDER_J7" })],
  [
    "rappels",
    1,
    (s) =>
      reminderEmail({ ...reminder(s), type: "REMINDER_J1", custom: PROGRAMME }),
  ],
  ["rappels", 2, (s) => reminderEmail({ ...reminder(s), type: "REMINDER_J0" })],
  [
    "automatiques",
    0,
    (s) =>
      campaign(s, {
        subject: "Merci pour votre présence à " + EV,
        doc: doc(
          ...message("Bonjour {{prenom}},\n\nOn espère vous revoir très vite !")
            .content,
          card("ev0suivant"),
        ),
        events: new Map([["ev0suivant", NEXT]]),
        automation: automation(s, "POST_EVENT"),
      }),
  ],
  [
    "automatiques",
    1,
    (s) =>
      campaign(s, {
        subject: "Dernières places pour " + EV,
        doc: message(
          "Bonjour {{prenom}},\n\nIl ne reste que quelques places : réservez vite la vôtre.",
        ),
        automation: automation(s, "LAST_TICKETS"),
      }),
  ],
  [
    "campagne",
    0,
    (s) =>
      campaign(s, {
        subject: "{{prenom}}, une nouvelle date vous attend",
        previewText: "Le Bal des Lumières revient le 10 avril.",
        doc: SPRING_DOC,
        events: new Map([["ev0printemps", SPRING]]),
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

const CANCELLED = () =>
  campaignCancelledEmail({
    locale: "fr",
    organizationName: ORG,
    campaignName: "Le bal approche",
    url: "https://app.evoly.me/o/cercle/marketing/campaigns",
    preferencesUrl: "https://app.evoly.me/o/cercle/notifications/preferences",
  });
const LETTER = (content: EmailDoc = LETTER_DOC) =>
  newsletterEmail({
    locale: "fr",
    subject: "Nouveautés de décembre",
    previewText: "Les billets dans le Wallet, à vos couleurs.",
    content,
    firstName: "Léa",
    unsubscribeUrl: "https://app.evoly.me/lettre/desinscription/jeton",
  });

describe("e-mails de l'événement conformes à la maquette validée (UIUX/emails.html)", () => {
  for (const [id, v, mail] of VARIANTS)
    it.each(SETTINGS)(`${id} ${v}, $brand $color $mention`, (s) => {
      expectSame(mail(s).html, maquette(id, v, s));
    });

  /* « Image de l'événement » : sous le voile de l'en-tête, pour chaque e-mail qui y pose l'événement. */
  const image = "https://app.evoly.me/api/email/cover/ev1-0123456789ab.jpg";
  it.each(VARIANTS.filter(([id]) => id !== "campagne"))(
    "%s %i avec l'image de l'événement",
    (id, v, mail) => {
      const s: Setting = { brand: "logo", color: "#7a1f3d", image };
      expectSame(mail(s).html, maquette(id, v, s));
    },
  );

  it("campagne annulée, au thème d'Evoly", () => {
    expectSame(
      CANCELLED().html,
      maquette("campagne-annulee", 0, { brand: "none" }),
    );
  });

  it("lettre d'Evoly : le titre est l'objet, ou le titre qui ouvre le contenu", () => {
    const model = maquette("lettre", 0, { brand: "none" });
    expectSame(LETTER().html, model);
    expectSame(
      LETTER(doc(heading("Nouveautés de décembre"), ...LETTER_DOC.content))
        .html,
      model,
    );
  });

  it("objets et aperçus de la maquette, avec la typographie française", () => {
    const s: Setting = { brand: "logo" };
    const of = (id: string, v: number) =>
      VARIANTS.find(([i, n]) => i === id && n === v)![2](s);
    expect(of("liste-attente", 1).subject).toBe(
      "Bal des Lumières\u00a0: une place s’est libérée pour vous",
    );
    expect(of("rappels", 1).subject).toBe(
      "C’est demain\u00a0: Bal des Lumières",
    );
    expect(of("campagne", 0).subject).toBe(
      "Léa, une nouvelle date vous attend",
    );
    expect(CANCELLED().subject).toBe("Campagne annulée\u00a0: Le bal approche");
    // le pied des rappels : l'adresse de l'organisateur et la désinscription des rappels de l'événement
    expect(of("rappels", 0).text).toContain(
      "Organisé par Cercle des étudiants en droit, Rue des Lumières 12, 5000 Namur.",
    );
    expect(of("rappels", 0).text).toContain(STOP);
    expect(of("automatiques", 1).text).toMatch(
      new RegExp(`Réserver ma place\\s:\\s${URL}\n`),
    );
  });
});

describe("cas que la maquette ne dessine pas", () => {
  const s: Setting = { brand: "logo" };

  it("plusieurs places libérées : au pluriel, de l'objet au bouton", () => {
    const m = waitlistOfferEmail({
      ...waitlist(s),
      quantity: 3,
      until: UNTIL,
      url: URL,
    });
    expect(m.subject).toBe(
      "Bal des Lumières\u00a0: 3 places se sont libérées pour vous",
    );
    expect(m.text).toContain("3 places au tarif Normal vous sont réservées.");
    expect(m.text).toContain(
      "Passé ce délai, elles seront proposées à la personne suivante.",
    );
    expect(m.text).toContain("Réserver mes places");
  });

  it("un seul billet : le rappel au singulier", () => {
    const m = reminderEmail({
      ...reminder(s),
      type: "REMINDER_J0",
      tickets: 1,
    });
    expect(m.text).toContain(
      "Votre billet est prêt\u00a0: présentez son QR code à l’entrée.",
    );
  });

  it("rappel d'un événement en ligne : son lien sous la date, pas de lieu", () => {
    const online = "https://meet.exemple.be/bal";
    const m = reminderEmail({
      ...reminder(s),
      type: "REMINDER_J1",
      where: null,
      online,
    });
    expect(m.text).toContain(online);
    expect(m.html).not.toContain("Salle des fêtes");
  });

  it("texte libre des rappels : le prénom remplace ses balises, le HTML est échappé", () => {
    const m = reminderEmail({
      ...reminder(s),
      type: "REMINDER_J1",
      custom: doc(
        para(text("À demain {{prenom}} !")),
        para(text("<script>alert(1)</script>")),
      ),
    });
    expect(m.html).toContain("À demain Léa\u00a0!");
    expect(m.html).not.toContain("<script>");
    expect(m.html).toContain("&lt;script&gt;");
  });

  it("campagne sans titre au début du contenu : l'objet devient le titre", () => {
    const m = campaign(s, {
      subject: "{{prenom}}, le bal revient",
      doc: doc(para(text("Rendez-vous en avril."))),
    });
    expect(m.text.split("\n")[2]).toBe("Léa, le bal revient");
    // sans prénom connu, la balise disparaît avec son espace
    const anonymous = campaign(s, {
      subject: "Le bal revient {{prenom}}",
      doc: doc(para(text("Bonjour {{prenom}},"))),
      firstName: null,
    });
    expect(anonymous.subject).toBe("Le bal revient");
    expect(anonymous.text).toContain("Bonjour,");
  });

  it("objet d'une campagne échappé dans le titre", () => {
    const m = campaign(s, {
      subject: 'Gala <b>"Nuit"</b> & bal',
      doc: doc(para(text("Texte."))),
    });
    expect(m.html).not.toContain('<b>"Nuit"</b>');
    expect(m.html).toContain("&lt;b&gt;");
  });

  it("après l'événement sans prochaine date : un aperçu qui ne l'annonce pas", () => {
    const m = campaign(s, {
      subject: "Merci",
      doc: message("Bonjour {{prenom}},\n\nOn espère vous revoir très vite !"),
      automation: automation(s, "POST_EVENT"),
    });
    expect(m.html).toContain("Merci d’avoir été des nôtres.");
    expect(m.html).not.toContain("La prochaine date arrive");
  });

  it("e-mail automatique dont le contenu commence par un titre : ce titre dans l'en-tête", () => {
    const m = campaign(s, {
      subject: "Dernières places",
      doc: doc(heading("Plus que 12 places !"), para(text("Vite."))),
      automation: automation(s, "LAST_TICKETS"),
    });
    expect(m.text.split("\n")[2]).toMatch(/^Plus que 12 places\s!$/);
    expect(m.text).not.toContain("Dernières places\n");
  });

  it("campagne annulée : le nom de la campagne échappé", () => {
    const m = campaignCancelledEmail({
      locale: "fr",
      organizationName: ORG,
      campaignName: "Gala <script>",
      url: "https://app.evoly.me/o/cercle/marketing/campaigns",
      preferencesUrl: "https://app.evoly.me/o/cercle/notifications/preferences",
    });
    expect(m.html).not.toContain("<script>");
    expect(m.html).toContain("Gala &lt;script&gt;");
  });

  it("l'événement des e-mails : sa date, son lieu (aucun s'il est seulement en ligne), sa couleur", () => {
    const e = {
      startsAt: new Date("2027-01-09T19:00:00Z"),
      timezone: TZ,
      locationType: "PHYSICAL",
      locationName: "Salle des fêtes",
      city: "Namur",
      accentColor: null,
      primaryColor: "#7a1f3d",
    };
    expect(eventFacts(e, "fr")).toEqual({
      when: "Samedi 9 janvier 2027, 20:00",
      where: WHERE,
      eventColor: "#7a1f3d",
    });
    expect(eventFacts({ ...e, accentColor: "#FFD43B" }, "fr").eventColor).toBe(
      "#FFD43B",
    );
    expect(eventFacts({ ...e, locationType: "ONLINE" }, "fr").where).toBeNull();
    expect(
      eventFacts({ ...e, locationName: null, city: null }, "fr").where,
    ).toBeNull();
  });

  it("liste d'attente sans date connue : le nom de l'événement seul dans l'en-tête", () => {
    const m = waitlistJoinedEmail({
      ...waitlist(s),
      when: null,
      where: null,
    });
    expect(m.text).toContain(EV);
    expect(m.text).not.toContain("Samedi");
    const place = waitlistJoinedEmail({ ...waitlist(s), when: null });
    expect(place.text).toContain(WHERE);
  });

  it("échéance de la liste d'attente : aujourd'hui, demain, sinon la date", () => {
    // 21:14 à Bruxelles, le samedi 9 janvier 2027
    const now = new Date("2027-01-09T20:14:00Z");
    expect(untilText(new Date("2027-01-09T20:44:00Z"), now, TZ, "fr")).toBe(
      "aujourd’hui à 21:44",
    );
    expect(untilText(new Date("2027-01-09T23:30:00Z"), now, TZ, "fr")).toBe(
      "demain à 00:30",
    );
    expect(untilText(new Date("2027-01-09T20:44:00Z"), now, TZ, "en")).toMatch(
      /^today at /,
    );
    const later = untilText(new Date("2027-01-12T09:00:00Z"), now, TZ, "fr");
    expect(later).not.toMatch(/aujourd|demain/);
    expect(later).toContain("2027");
  });
});

/* ---------- Les 7 langues ---------- */

const NAMESPACES = [
  "waitlist",
  "alert",
  "reminder",
  "automation",
  "campaign",
  "campaignCancelled",
] as const;
const RAW = new RegExp(
  `\\b(?:common|${NAMESPACES.join("|")})\\.[a-zA-Z_]+(?:\\.[a-zA-Z_0-9]+)*\\b`,
);

/** Tous les e-mails du lot, dans une langue ; `fixed` : objet et titre écrits par l'application (traduits). */
function all(
  locale: Locale,
): Array<[string, RenderedEmail, { subject: boolean; title: boolean }]> {
  const s: Setting = { brand: "color" };
  const w = { ...waitlist(s), locale };
  const r = { ...reminder(s), locale };
  const now = new Date("2027-01-09T20:14:00Z");
  const until = untilText(new Date("2027-01-09T20:44:00Z"), now, TZ, locale);
  const both = { subject: true, title: true };
  const titleOnly = { subject: false, title: true };
  const none = { subject: false, title: false };
  return [
    ["waitlist.joined", waitlistJoinedEmail(w), both],
    [
      "waitlist.offer",
      waitlistOfferEmail({ ...w, quantity: 1, until, url: URL }),
      both,
    ],
    [
      "waitlist.offer.3",
      waitlistOfferEmail({ ...w, quantity: 3, until, url: URL }),
      both,
    ],
    ["waitlist.resale", waitlistResaleEmail({ ...w, until, url: URL }), both],
    [
      "alert",
      salesOpenEmail({ ...base(s), locale, url: URL, unsubscribeUrl: STOP }),
      both,
    ],
    ["reminder.j7", reminderEmail({ ...r, type: "REMINDER_J7" }), both],
    [
      "reminder.j1",
      reminderEmail({ ...r, type: "REMINDER_J1", custom: PROGRAMME }),
      both,
    ],
    [
      "reminder.j0",
      reminderEmail({ ...r, type: "REMINDER_J0", tickets: 1 }),
      both,
    ],
    [
      "automation.post",
      campaign(s, {
        subject: "Merci",
        doc: doc(...message("Bonjour {{prenom}},").content, card("ev0suivant")),
        events: new Map([["ev0suivant", NEXT]]),
        automation: automation(s, "POST_EVENT"),
        locale,
      }),
      titleOnly,
    ],
    [
      "automation.last",
      campaign(s, {
        subject: "Vite",
        doc: message("Bonjour {{prenom}},"),
        automation: automation(s, "LAST_TICKETS"),
        locale,
      }),
      titleOnly,
    ],
    [
      "campaign",
      campaign(s, {
        subject: "Le bal",
        doc: SPRING_DOC,
        events: new Map([["ev0printemps", SPRING]]),
        locale,
      }),
      none,
    ],
    [
      "campaignCancelled",
      campaignCancelledEmail({
        locale,
        organizationName: ORG,
        campaignName: "Le bal approche",
        url: URL,
        preferencesUrl: URL,
      }),
      both,
    ],
    [
      "newsletter",
      newsletterEmail({
        locale,
        subject: "Nouveautés",
        content: LETTER_DOC,
        firstName: "Léa",
        unsubscribeUrl: STOP,
      }),
      none,
    ],
  ];
}

describe("e-mails de l'événement dans les 7 langues", () => {
  const fr = new Map(all("fr").map(([n, m]) => [n, m]));
  it.each(LOCALES)(
    "%s : chaque e-mail se rend, objet et titre traduits, aucune clé brute",
    (locale) => {
      for (const [name, mail, fixed] of all(locale)) {
        const where = `${name} (${locale})`;
        expect(mail.subject.trim(), where).not.toBe("");
        for (const part of [mail.subject, mail.html, mail.text]) {
          expect(part, where).not.toMatch(RAW);
          expect(part, where).not.toMatch(/undefined|NaN|\[object Object\]/);
        }
        expect(mail.html, where).toContain(`lang="${locale}"`);
        if (locale === "fr") continue;
        const other = fr.get(name)!;
        if (fixed.subject) expect(mail.subject, where).not.toBe(other.subject);
        // le titre de l'en-tête : la première ligne de la version texte, après le nom de la marque d'un organisateur
        const evoly = name === "campaignCancelled" || name === "newsletter";
        const title = (m: RenderedEmail) => m.text.split("\n")[evoly ? 0 : 2]!;
        expect(title(mail), where).not.toBe("");
        if (fixed.title) expect(title(mail), where).not.toBe(title(other));
        // le pied est traduit
        expect(mail.text.split("--\n")[1], where).not.toBe(
          other.text.split("--\n")[1],
        );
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
    expect(of("fr").length).toBeGreaterThan(30);
    for (const l of LOCALES) expect(of(l), l).toEqual(of("fr"));
  });
});
