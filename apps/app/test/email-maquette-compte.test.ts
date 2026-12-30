import { readdir, readFile } from "node:fs/promises";
import { EMAIL_MESSAGES, LOCALES, type Locale } from "@evoly/i18n";
import { afterEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import {
  domainCertificateEmail,
  domainChecksStoppedEmail,
  type DraftMissing,
  draftReminderEmail,
  marketingSuspendedEmail,
  memberInvitationEmail,
  type Notice,
  notificationEmail,
  organizationSuspendedEmail,
  passkeyAddedEmail,
  passkeyRemovedEmail,
  resetPasswordEmail,
  signInCodeEmail,
  startMollieReminderEmail,
  supportAlertEmail,
  verifyEmailEmail,
} from "@/server/email/accountMails";
import { esc } from "@/server/email/render";
import { notify } from "@/server/notifications";
import {
  EV,
  expectSame,
  maquette,
  ORG,
  type Setting,
} from "./helpers/maquette";

/*
 * Les e-mails d'Evoly aux organisateurs (compte, équipe, activité, rappel de la création rapide) et l'alerte interne
 * au support suivent la maquette validée (`UIUX/emails.html`), au caractère près. Ce sont des e-mails d'Evoly : le
 * réglage de marque de la maquette ne les change pas.
 */

const EVOLY: Setting = { brand: "none" };
// jeton d'exemple (adresse fictive, signature inventée), celui de la maquette
const VERIFY =
  "https://app.evoly.me/api/auth/verify-email?token=eyJhbGciOiJIUzI1NiJ9.eyJlbWFpbCI6ImxlYUBleGVtcGxlLmJlIn0.7Hq2Lx9PbR4tWm3ZkY8vN6cJd5sQf1Ga&callbackURL=%2Fbienvenue"; // ggignore
const RESET =
  "https://app.evoly.me/api/auth/reset-password/9Kp4Rt7Wq2Lm8Xz3Vb6Nc1Jd5Hs0Gf4?callbackURL=%2Fnouveau-mot-de-passe";
const INVITE =
  "https://app.evoly.me/invitations/Qa7mVx2Lp9Rt4Wk8Zn3Hc6Jb1Df5Gs0Ye";
const APP = "https://app.evoly.me/o/cercle-droit";
const DOMAIN = "billets.exemple.be";
const MOLLIE = `${APP}/settings/payments`;
const UNSUBSCRIBE = "https://app.evoly.me/rappel/Rk4Tz8Wq2Lm6";
const SECURITY = "https://app.evoly.me/compte/securite";
const WHEN = "Mardi 22 décembre 2026, 21:14";
const CONCERT = "Concert acoustique";

const notification = (
  type: Parameters<typeof notificationEmail>[0]["type"],
  notice: Notice | null,
  locale: Locale = "fr",
) =>
  notificationEmail({
    locale,
    organizationName: ORG,
    type,
    title: "Titre de la notification",
    body: "Texte de la notification.",
    notice,
    url: `${APP}/notifications`,
    preferencesUrl: `${APP}/notifications/preferences`,
  });

/* Les notifications de la maquette, dans son ordre. */
const NOTICES: Notice[] = [
  { type: "MOLLIE_ACTION_REQUIRED" },
  { type: "DISPUTE_OPENED", amount: { minor: 4630, currency: "EUR" } },
  { type: "PAYOUT_FAILED", amount: { minor: 124_000, currency: "EUR" } },
  { type: "REFUND_REQUESTED", event: EV, reference: "EV-1048" },
  { type: "EVENT_PUBLISHED", event: EV },
  { type: "BUYER_FLAGGED", reference: "EV-1052", buyer: "Marc Lambert" },
  { type: "SHOP_WITHDRAWAL", reference: "B-204", buyer: "Léa Martin" },
];

const reminder = (
  o: {
    locale?: Locale;
    title?: string;
    organization?: string | null;
    firstName?: string | null;
  } = {},
) =>
  startMollieReminderEmail({
    title: o.title ?? EV,
    date: "samedi 9 janvier 2027 à 20:00",
    organization: o.organization === undefined ? ORG : o.organization,
    firstName: o.firstName === undefined ? "Léa" : o.firstName,
    mollieUrl: MOLLIE,
    unsubscribeUrl: UNSUBSCRIBE,
    locale: o.locale ?? "fr",
  });

const SELLER_REFUND = {
  kind: "SELLER_REFUND_FAILED",
  reference: "EV-1048",
  organization: ORG,
  amount: { minor: 2108, currency: "EUR" },
  error: "The amount is higher than the refundable amount.",
} as const;

describe("e-mails du compte et de l'activité conformes à la maquette validée (UIUX/emails.html)", () => {
  it("confirmation de l'adresse", () => {
    const mail = verifyEmailEmail({ url: VERIFY, locale: "fr" });
    /* Le lien de secours montre l'adresse entière : le gabarit échappe son « & » (même texte affiché). */
    expectSame(
      mail.html.split(esc(VERIFY)).join(VERIFY),
      maquette("adresse", 0, EVOLY),
    );
    expect(mail.subject).toBe("Confirmez votre adresse e-mail");
    expect(mail.text).toContain(`Confirmer mon adresse : ${VERIFY}`);
    /* Le bouton, puis le lien de secours : l'adresse deux fois dans la version texte, pas trois. */
    expect(mail.text.split(VERIFY).length - 1).toBe(2);
    expect(mail.text).toContain(
      `Copiez ce lien dans votre navigateur\u00a0: ${VERIFY}\n`,
    );
  });

  it("nouveau mot de passe", () => {
    const mail = resetPasswordEmail({ url: RESET, locale: "fr" });
    expectSame(mail.html, maquette("mot-de-passe", 0, EVOLY));
    expect(mail.subject).toBe("Réinitialisez votre mot de passe");
    expect(mail.text).toContain(`Choisir un mot de passe : ${RESET}`);
  });

  it("code de connexion", () => {
    const mail = signInCodeEmail({ code: "482913", locale: "fr" });
    expectSame(mail.html, maquette("code", 0, EVOLY));
    expect(mail.subject).toBe("482\u00a0913 est votre code Evoly");
  });

  it("clé d'accès ajoutée, appareil connu ou non", () => {
    const known = passkeyAddedEmail({
      locale: "fr",
      device: "iPhone · Safari",
      when: WHEN,
      securityUrl: SECURITY,
    });
    expectSame(known.html, maquette("cle-ajoutee", 0, EVOLY));
    expect(known.subject).toBe(
      "Une clé d’accès a été ajoutée à votre compte Evoly",
    );
    expect(known.text).toContain("Appareil : iPhone · Safari");
    expect(known.text).toContain(`Date : ${WHEN}`);
    expect(known.text).toContain(`Voir mes clés d’accès : ${SECURITY}`);
    const unknown = passkeyAddedEmail({
      locale: "fr",
      device: null,
      when: WHEN,
      securityUrl: SECURITY,
    });
    expectSame(unknown.html, maquette("cle-ajoutee", 1, EVOLY));
    expect(unknown.text).not.toContain("Appareil");
  });

  it("clé d'accès retirée, appareil connu ou non ; l'appareil et la date sont échappés", () => {
    const known = passkeyRemovedEmail({
      locale: "fr",
      device: "Mac · Chrome",
      when: WHEN,
      securityUrl: SECURITY,
    });
    expectSame(known.html, maquette("cle-retiree", 0, EVOLY));
    expect(known.subject).toBe(
      "Une clé d’accès a été retirée de votre compte Evoly",
    );
    const unknown = passkeyRemovedEmail({
      locale: "fr",
      device: null,
      when: WHEN,
      securityUrl: SECURITY,
    });
    expectSame(unknown.html, maquette("cle-retiree", 1, EVOLY));
    const odd = passkeyRemovedEmail({
      locale: "fr",
      device: '<b>"Pirate"</b>',
      when: "<i>hier</i>",
      securityUrl: SECURITY,
    });
    expect(odd.html).not.toContain("<b>");
    expect(odd.html).not.toContain("<i>");
    expect(odd.html).toContain("&lt;b&gt;&quot;Pirate&quot;&lt;/b&gt;");
  });

  it("invitation dans l'équipe", () => {
    const mail = memberInvitationEmail({
      locale: "fr",
      organizationName: ORG,
      inviter: "Camille Dupont",
      role: "Billetterie",
      url: INVITE,
    });
    expectSame(mail.html, maquette("invitation", 0, EVOLY));
    expect(mail.subject).toBe(
      `Camille Dupont vous invite à rejoindre ${ORG} sur Evoly`,
    );
    expect(mail.text).toContain(`Rejoindre l’organisation : ${INVITE}`);
  });

  it.each(NOTICES.map((n, i) => [n.type, n, i] as const))(
    "notification importante %s",
    (type, notice, v) => {
      const mail = notification(type, notice);
      expectSame(mail.html, maquette("notifications", v, EVOLY));
    },
  );

  it("objets des notifications : l'organisation, puis le titre", () => {
    expect(notification("DISPUTE_OPENED", NOTICES[1]!).subject).toBe(
      `${ORG}\u00a0: Litige ouvert`,
    );
    expect(notification("EVENT_PUBLISHED", NOTICES[4]!).subject).toBe(
      `${ORG}\u00a0: Bal\u00a0des\u00a0Lumières est en ligne`,
    );
  });

  it("domaine : configuration, puis certificat", () => {
    const o = { locale: "fr" as const, organizationName: ORG, domain: DOMAIN };
    const stopped = domainChecksStoppedEmail({ ...o, url: `${APP}/brand` });
    expectSame(stopped.html, maquette("domaine", 0, EVOLY));
    expect(stopped.subject).toBe(
      `Domaine ${DOMAIN}\u00a0: configuration à vérifier`,
    );
    const certificate = domainCertificateEmail({
      ...o,
      problem: "EXPIRING",
      url: `${APP}/brand`,
    });
    expectSame(certificate.html, maquette("domaine", 1, EVOLY));
    expect(certificate.subject).toBe(
      `Certificat HTTPS à vérifier\u00a0: ${DOMAIN}`,
    );
  });

  it("suspension : organisation, puis envois marketing", () => {
    const organization = organizationSuspendedEmail({
      locale: "fr",
      organizationName: ORG,
      reason:
        "Plusieurs acheteurs signalent des événements annoncés qui n’ont pas eu lieu.",
    });
    expectSame(organization.html, maquette("suspension", 0, EVOLY));
    expect(organization.subject).toBe(`Organisation suspendue\u00a0: ${ORG}`);
    const marketing = marketingSuspendedEmail({
      locale: "fr",
      organizationName: ORG,
      firstName: "Léa",
    });
    expectSame(marketing.html, maquette("suspension", 1, EVOLY));
    expect(marketing.subject).toBe(`Envois marketing suspendus pour ${ORG}`);
  });

  it("rappel du lendemain pour relier Mollie", () => {
    const mail = reminder();
    /* « ce rappel » mène à la page du rappel (annulation) : le seul ajout à la maquette, un lien discret. */
    expectSame(
      mail.html.replace(
        /<a href="[^"]*" class="es" [^>]*>(ce rappel)<\/a>/,
        "$1",
      ),
      maquette("rappel-creation", 0, EVOLY),
    );
    expect(mail.subject).toBe(`${EV}\u00a0: il reste à relier Mollie`);
    expect(mail.html).toContain(`href="${UNSUBSCRIBE}" class="es"`);
  });

  it("événement pas encore publié : prêt, ce qui manque, puis le dernier rappel", () => {
    const complete = {
      when: "Samedi 9 octobre 2027, 20 h",
      where: "Grande salle",
    };
    const pending = { when: "Samedi 9 octobre 2027", where: null };
    const [name, ticket, time, place]: DraftMissing[] = [
      "ORGANIZATION_NAME_MISSING",
      "NO_TICKET_TYPE",
      "TIME_MISSING",
      "PLACE_MISSING",
    ];
    const variants: Array<
      [Partial<Parameters<typeof draftReminderEmail>[0]>, string]
    > = [
      [{ ...complete, mollie: true }, `${CONCERT} n’est pas encore en ligne`],
      [
        { ...pending, missing: [time!, place!] },
        `${CONCERT}\u00a0: il manque l’heure et le lieu`,
      ],
      [
        { ...complete, missing: [name!] },
        `${CONCERT}\u00a0: il manque le nom de l’organisation`,
      ],
      [
        { ...pending, missing: [name!, ticket!, time!, place!] },
        `${CONCERT}\u00a0: il manque quatre détails`,
      ],
      [{ ...complete, last: true }, `Besoin d’aide pour ${CONCERT}\u00a0?`],
      [
        { ...pending, last: true, missing: [time!, place!] },
        `Besoin d’aide pour ${CONCERT}\u00a0?`,
      ],
    ];
    variants.forEach(([o, subject], v) => {
      const mail = draftReminderEmail({
        locale: "fr",
        last: false,
        title: CONCERT,
        firstName: "Camille",
        when: "",
        where: null,
        missing: [],
        mollie: false,
        url: `${APP}/events/evt1`,
        unsubscribeUrl: UNSUBSCRIBE,
        ...o,
      });
      expectSame(mail.html, maquette("rappel-brouillon", v, EVOLY));
      expect(mail.subject).toBe(subject);
    });
  });

  it("alerte au support", () => {
    const mail = supportAlertEmail(SELLER_REFUND);
    expectSame(mail.html, maquette("support", 0, EVOLY));
    expect(mail.subject).toBe("[Alerte] Remboursement d’un vendeur impossible");
  });
});

describe("e-mails du compte et de l'activité : cas que la maquette ne dessine pas", () => {
  it("code de connexion : six chiffres groupés dans l'objet et le texte, le reste tel quel et échappé", () => {
    const mail = signInCodeEmail({ code: "482913", locale: "fr" });
    expect(mail.text).toContain("482\u00a0913");
    expect(mail.text).toContain("Il est valable 10 minutes.");
    expect(mail.html).not.toMatch(/<a\b[^>]*href=/i);
    expect(mail.text).not.toMatch(/https?:\/\//);
    const odd = signInCodeEmail({ code: '<b>"1"</b>', locale: "fr" });
    expect(odd.html).not.toContain('<b>"1"</b>');
    expect(odd.html).toContain("&lt;b&gt;&quot;1&quot;&lt;/b&gt;");
  });

  it("invitation sans nom de la personne qui invite : l'équipe de l'organisation invite", () => {
    const mail = memberInvitationEmail({
      locale: "fr",
      organizationName: ORG,
      inviter: "  ",
      role: "Lecture seule",
      url: INVITE,
    });
    expect(mail.subject).toBe(`Invitation à rejoindre ${ORG} sur Evoly`);
    expect(mail.text).toContain(
      `L’équipe de ${ORG} vous invite sur Evoly, avec le rôle «\u00a0Lecture seule\u00a0». L’invitation est valable 48 heures.`,
    );
  });

  it("notifications : compte Mollie à relier, rétractation sans nom, et sans valeurs, le texte de l'espace organisateur", () => {
    const disconnected = notification("MOLLIE_ACTION_REQUIRED", {
      type: "MOLLIE_ACTION_REQUIRED",
      disconnected: true,
    });
    expect(disconnected.subject).toBe(
      `${ORG}\u00a0: Compte Mollie à relier de nouveau`,
    );
    expect(disconnected.text).toContain(
      "Votre compte Mollie n’est plus relié à Evoly\u00a0: reliez-le de nouveau",
    );
    expect(disconnected.text).toContain(
      `Ouvrir les paiements : ${APP}/notifications`,
    );
    const anonymous = notification("SHOP_WITHDRAWAL", {
      type: "SHOP_WITHDRAWAL",
      reference: "B-204",
      buyer: " ",
    });
    expect(anonymous.text).toContain(
      "L’acheteur se rétracte. Remboursez la commande au retour des produits.",
    );
    const plain = notification("SUBSCRIPTION_PAYMENT_FAILED", null);
    expect(plain.subject).toBe(`${ORG}\u00a0: Titre de la notification`);
    expect(plain.text).toContain("Texte de la notification.");
    expect(plain.text).toContain(`Voir l’abonnement : ${APP}/notifications`);
    const other = notificationEmail({
      locale: "fr",
      organizationName: ORG,
      type: "DOMAIN_ERROR",
      title: "<b>Titre</b>",
      body: "<i>Texte</i> & suite",
      url: `${APP}/brand`,
      preferencesUrl: `${APP}/notifications/preferences`,
    });
    expect(other.text).toContain(`Voir la notification : ${APP}/brand`);
    expect(other.html).not.toContain("<b>Titre</b>");
    expect(other.html).not.toContain("<i>Texte</i>");
    expect(other.html).toContain("&lt;i&gt;Texte&lt;/i&gt; &amp; suite");
    /* Le pied mène au choix des e-mails reçus. */
    expect(other.html).toContain(`href="${APP}/notifications/preferences"`);
  });

  it("certificat invalide : les visiteurs voient une alerte", () => {
    const mail = domainCertificateEmail({
      locale: "fr",
      organizationName: ORG,
      domain: DOMAIN,
      problem: "INVALID",
      url: `${APP}/brand`,
    });
    expect(mail.subject).toBe(`Certificat HTTPS à vérifier\u00a0: ${DOMAIN}`);
    expect(mail.text).toContain(
      `Le certificat HTTPS de ${DOMAIN} est invalide\u00a0: les visiteurs voient une alerte de sécurité.`,
    );
    expect(mail.text).toContain(`Vérifier la configuration : ${APP}/brand`);
  });

  it("suspension sans motif : pas d'encadré ; motif sur plusieurs lignes et noms piégés échappés", () => {
    const bare = organizationSuspendedEmail({
      locale: "fr",
      organizationName: ORG,
      reason: " ",
    });
    expect(bare.text).not.toContain("Motif");
    expect(bare.text).toContain("Répondez à cet e-mail pour en discuter.");
    const trap = organizationSuspendedEmail({
      locale: "fr",
      organizationName: "<i>Cercle</i>",
      reason: "<b>Fraude</b>\nDeuxième ligne",
    });
    expect(trap.html).not.toContain("<i>Cercle</i>");
    expect(trap.html).not.toContain("<b>Fraude</b>");
    expect(trap.html).toContain("&lt;b&gt;Fraude&lt;/b&gt;<br>Deuxième ligne");
    const marketing = marketingSuspendedEmail({
      locale: "fr",
      organizationName: ORG,
      firstName: "lea@exemple.be",
    });
    expect(marketing.text).toContain("Bonjour,");
    expect(marketing.text).not.toContain("lea@exemple.be");
  });

  it("rappel du lendemain : échappé, ses deux liens dans le HTML et le texte, sans prénom ni organisation", () => {
    /* Le titre de l'événement et le nom de l'organisation sont échappés. */
    const trap = reminder({
      title: "<b>Gala</b> & co",
      organization: "<i>Cercle</i>",
    });
    for (const raw of ["<b>Gala</b>", "<i>Cercle</i>"])
      expect(trap.html).not.toContain(raw);
    expect(trap.html).toContain("&lt;b&gt;Gala&lt;/b&gt; &amp; co");
    expect(trap.html).toContain("&lt;i&gt;Cercle&lt;/i&gt;");
    /* Le lien vers Mollie et celui du rappel, dans le HTML et dans le texte. */
    const mail = reminder();
    for (const url of [MOLLIE, UNSUBSCRIBE]) {
      expect(mail.html).toContain(`href="${url}"`);
      expect(mail.text).toContain(url);
    }
    expect(mail.text).toContain(`Relier Mollie : ${MOLLIE}`);
    /* Sans prénom ni organisation : « Bonjour, » et un pied sans nom d'organisation. */
    const bare = reminder({ organization: null, firstName: null });
    expect(bare.text).toContain("Bonjour,");
    expect(bare.text).toContain(
      "Vous recevez cet e-mail parce que vous avez demandé ce rappel.",
    );
    expect(bare.text).not.toContain("propriétaire");
    expect(bare.text).not.toMatch(/null|undefined/);
  });

  it("rappel du lendemain : un objet traduit dans chacune des 7 langues", () => {
    const subjects = LOCALES.map((locale) => reminder({ locale }).subject);
    expect(new Set(subjects).size).toBe(LOCALES.length);
    for (const s of subjects) expect(s).toContain(EV);
  });

  it("alerte libre : son titre et son texte, échappés", () => {
    const mail = supportAlertEmail({
      title: "remboursement du vendeur impossible",
      text: "Annonce <x>\nMontant 2000 (centimes)",
    });
    expect(mail.subject).toBe("[Alerte] Remboursement du vendeur impossible");
    expect(mail.html).toContain("Annonce &lt;x&gt;<br>Montant 2000 (centimes)");
    expect(mail.text).toContain("E-mail interne");
    const bare = supportAlertEmail({ title: "test", text: "" });
    expect(bare.subject).toBe("[Alerte] Test");
  });
});

describe("e-mails du compte et de l'activité dans les 7 langues", () => {
  afterEach(() => vi.restoreAllMocks());
  const all = (locale: Locale) => [
    ["adresse", verifyEmailEmail({ url: VERIFY, locale })] as const,
    ["mot de passe", resetPasswordEmail({ url: RESET, locale })] as const,
    ["code", signInCodeEmail({ code: "482913", locale })] as const,
    [
      "clé ajoutée",
      passkeyAddedEmail({
        locale,
        device: "iPhone · Safari",
        when: WHEN,
        securityUrl: SECURITY,
      }),
    ] as const,
    [
      "clé retirée",
      passkeyRemovedEmail({
        locale,
        device: null,
        when: WHEN,
        securityUrl: SECURITY,
      }),
    ] as const,
    [
      "invitation",
      memberInvitationEmail({
        locale,
        organizationName: ORG,
        inviter: "Camille Dupont",
        role: "Billetterie",
        url: INVITE,
      }),
    ] as const,
    [
      "invitation sans nom",
      memberInvitationEmail({
        locale,
        organizationName: ORG,
        inviter: null,
        role: "Billetterie",
        url: INVITE,
      }),
    ] as const,
    ...NOTICES.map(
      (n) =>
        [`notification ${n.type}`, notification(n.type, n, locale)] as const,
    ),
    [
      "Mollie à relier",
      notification(
        "MOLLIE_ACTION_REQUIRED",
        { type: "MOLLIE_ACTION_REQUIRED", disconnected: true },
        locale,
      ),
    ] as const,
    [
      "rétractation sans nom",
      notification(
        "SHOP_WITHDRAWAL",
        { type: "SHOP_WITHDRAWAL", reference: "B-204", buyer: "" },
        locale,
      ),
    ] as const,
    [
      "domaine",
      domainChecksStoppedEmail({
        locale,
        organizationName: ORG,
        domain: DOMAIN,
        url: `${APP}/brand`,
      }),
    ] as const,
    ...(["EXPIRING", "INVALID"] as const).map(
      (problem) =>
        [
          `certificat ${problem}`,
          domainCertificateEmail({
            locale,
            organizationName: ORG,
            domain: DOMAIN,
            problem,
            url: `${APP}/brand`,
          }),
        ] as const,
    ),
    [
      "organisation suspendue",
      organizationSuspendedEmail({
        locale,
        organizationName: ORG,
        reason: "Motif écrit par Evoly.",
      }),
    ] as const,
    [
      "marketing suspendu",
      marketingSuspendedEmail({
        locale,
        organizationName: ORG,
        firstName: "Léa",
      }),
    ] as const,
    ["rappel", reminder({ locale })] as const,
    [
      "rappel anonyme",
      reminder({ locale, organization: null, firstName: null }),
    ] as const,
    ["alerte", supportAlertEmail(SELLER_REFUND, locale)] as const,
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
            /\b(common|account|member|notify|domain|suspension|startReminder|support)\.[A-Za-z]/,
          );
          expect(part, where).not.toMatch(/undefined|NaN|\[object Object\]/);
        }
        expect(mail.text, where).not.toMatch(
          /\b(Bonjour|Votre|Vous|Commande|Remboursement)\b/,
        );
      });
    },
  );

  it("les 7 langues ont les mêmes textes que le français", () => {
    const keys = (o: unknown, p = ""): string[] =>
      Object.entries(o as Record<string, unknown>).flatMap(([k, v]) =>
        typeof v === "object" && v ? keys(v, `${p}${k}.`) : [`${p}${k}`],
      );
    const NAMESPACES = [
      "account",
      "member",
      "notify",
      "domain",
      "suspension",
      "startReminder",
      "support",
    ] as const;
    const of = (locale: Locale) =>
      keys(
        Object.fromEntries(
          NAMESPACES.map((n) => [n, EMAIL_MESSAGES[locale][n]]),
        ),
      ).sort();
    for (const locale of LOCALES) expect(of(locale), locale).toEqual(of("fr"));
  });
});

describe("notifications importantes envoyées (RG-NTF-02)", () => {
  const rid = () => Math.random().toString(36).slice(2, 10);
  async function sent(organizationId: string, template: string) {
    const msg = await db.emailMessage.findFirstOrThrow({
      where: { organizationId, template },
      select: { id: true, subject: true, locale: true },
    });
    const dir = process.env.EMAIL_OUTBOX_DIR!;
    for (const f of (await readdir(dir)).filter(
      (x) => x.endsWith(".json") && x.includes(msg.id),
    ))
      return {
        ...msg,
        ...(JSON.parse(await readFile(`${dir}/${f}`, "utf8")) as {
          text: string;
          html: string;
        }),
      };
    throw new Error("e-mail introuvable");
  }

  it("dans la langue de l'organisation, avec les valeurs de l'e-mail ; sans elles, le texte de l'espace organisateur", async () => {
    const id = rid();
    const org = await db.organization.create({
      data: {
        name: `Club ${id}`,
        slug: `club-${id}`,
        subdomain: `club-${id}`,
        country: "BE",
        currency: "EUR",
        timezone: "Europe/Brussels",
        locale: "en",
      },
    });
    const owner = await db.user.create({
      data: {
        name: "Owner",
        email: `owner.${id}@exemple.be`,
        emailVerified: true,
      },
    });
    const role = await db.role.findFirstOrThrow({
      where: { systemKey: "OWNER" },
    });
    await db.organizationMember.create({
      data: { organizationId: org.id, userId: owner.id, roleId: role.id },
    });
    await notify(
      org.id,
      "EVENT_PUBLISHED",
      {
        title: "Gala",
        body: "Votre événement est maintenant public : sa page est en ligne.",
        link: "/events/x",
      },
      { notice: { type: "EVENT_PUBLISHED", event: "Gala" } },
    );
    const published = await sent(org.id, "notification.event_published");
    expect(published.subject).toBe(`Club ${id}: Gala is live`);
    expect(published.locale).toBe("en");
    expect(published.text).toContain(`See the event: http`);
    expect(published.text).toContain(`/o/club-${id}/events/x`);
    /* Une valeur d'un autre type n'est pas reprise : le texte de la notification part tel quel. */
    await notify(
      org.id,
      "DISPUTE_OPENED",
      { title: "Litige ouvert", body: "Un acheteur conteste un paiement." },
      { notice: { type: "EVENT_PUBLISHED", event: "Gala" } },
    );
    const dispute = await sent(org.id, "notification.dispute_opened");
    expect(dispute.subject).toBe(`Club ${id}: Litige ouvert`);
    expect(dispute.text).toContain("Un acheteur conteste un paiement.");
    expect(dispute.text).toContain(`/o/club-${id}/notifications`);
  });
});
