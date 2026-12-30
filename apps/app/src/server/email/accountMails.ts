import "server-only";
import type { PublicationBlocker } from "@evoly/core";
import type { NotificationType } from "@evoly/db";
import {
  EMAIL_MESSAGES,
  formatMoney,
  INTL_LOCALE,
  type Locale,
} from "@evoly/i18n";
import {
  eventLines,
  footer,
  hello,
  linkFallback,
  mailText,
  type MailText,
} from "./kit";
import { renderEmail } from "./mail";
import { esc, type MailBlock, type MailBrand } from "./render";
import type { RenderedEmail } from "./templates";

/*
 * Les e-mails d'Evoly aux organisateurs : le compte (adresse, mot de passe, code de connexion, clés d'accès), l'équipe
 * (invitation), l'activité de l'organisation (notifications importantes, domaine, suspensions, événement pas encore
 * publié), le rappel de la création rapide, et l'alerte interne au support. Toujours au thème d'Evoly, dans la langue du
 * destinataire (celle du compte pour le compte, celle de l'organisation pour le reste). Maquette validée :
 * `UIUX/emails.html` (« Compte et équipe », « Activité », « À venir » et « Interne »). Textes :
 * `packages/i18n/emails/<langue>/compte.json`.
 */

const EVOLY: MailBrand = { kind: "evoly" };

type Values = Record<string, string | number | null | undefined>;

/** Un nom d'événement de trois mots au plus ne se coupe pas dans un titre (maquette). */
const bind = (name: string) =>
  name.split(" ").length <= 3 ? name.replace(/ /g, "\u00a0") : name;

/** Le nom du compte pour saluer : jamais une adresse e-mail (un compte créé sans nom porte son adresse). */
const greetName = (name?: string | null) =>
  name && !name.includes("@") ? name : null;

/* ---------- Le compte ---------- */

/** Les e-mails d'accès : un titre, une phrase, le bouton, sa durée de validité, puis le lien de secours. */
function accessEmail(
  kind: "verify" | "reset",
  url: string,
  locale: Locale,
): RenderedEmail {
  const x = mailText(locale);
  const k = (key: string) => `account.${kind}.${key}`;
  const mail = renderEmail({
    lang: locale,
    subject: x.t(k("subject")),
    preheader: x.t(k("preheader")),
    brand: EVOLY,
    blocks: [
      { t: "title", text: x.t(k("title")) },
      { t: "p", html: x.h(k("intro")) },
      { t: "btn", label: x.t(k("cta")), href: url },
      { t: "small", html: x.h(k("outro")) },
      linkFallback(x, url),
    ],
    footer: footer(x, "evoly"),
  });
  return mail;
}

/** Confirmation de l'adresse (modèle `account.verify_email`), à l'inscription et à la connexion tant qu'elle manque. */
export const verifyEmailEmail = ({
  url,
  locale,
}: {
  url: string;
  locale: Locale;
}) => accessEmail("verify", url, locale);

/** « Mot de passe oublié » (modèle `account.reset_password`) : un lien valable une heure, une seule fois. */
export const resetPasswordEmail = ({
  url,
  locale,
}: {
  url: string;
  locale: Locale;
}) => accessEmail("reset", url, locale);

/**
 * Code de connexion (modèle `account.sign_in_code`, catégorie TRANSACTIONAL), envoyé par le parcours /start (connexion
 * sans mot de passe) : ni bouton ni lien, le code se tape. Six chiffres en deux groupes de trois : une espace insécable
 * dans l'objet et le texte ; dans le HTML, un interlettrage (copié ou lu par le remplissage automatique, le code reste
 * d'un seul tenant).
 */
export function signInCodeEmail({
  code,
  locale,
}: {
  code: string;
  locale: Locale;
}): RenderedEmail {
  const x = mailText(locale);
  const spaced = /^\d{6}$/.test(code)
    ? `${code.slice(0, 3)}\u00a0${code.slice(3)}`
    : code;
  return renderEmail({
    lang: locale,
    subject: x.t("account.code.subject", { code: spaced }),
    preheader: x.t("account.code.preheader"),
    brand: EVOLY,
    blocks: [
      { t: "title", text: x.t("account.code.title") },
      { t: "code", value: code },
      { t: "p", html: x.h("account.code.outro") },
    ],
    footer: footer(x, "evoly"),
  });
}

/** Ce que reçoivent les e-mails des clés d'accès. */
export interface PasskeyMail {
  locale: Locale;
  /**
   * L'appareil d'où la clé a été ajoutée ou retirée (User-Agent de la requête), en noms de produits non traduits
   * (« iPhone · Safari ») : l'indice utile en cas d'intrusion. null s'il est inconnu (la ligne disparaît).
   */
  device: string | null;
  /** Date et heure dans la langue et le fuseau du compte, comme les autres e-mails : `formatEventWhen`. */
  when: string;
  /** La page Compte > Sécurité, où se gèrent les clés d'accès. */
  securityUrl: string;
}

/**
 * E-mail de sécurité d'une clé d'accès ajoutée ou retirée : la fiche (appareil s'il est connu, date), ce qu'il faut
 * faire si ce n'est pas le titulaire du compte (répondre à l'e-mail : l'envoi met `replyTo: EVOLY_REPLY_TO`), puis le
 * bouton vers ses clés d'accès. Toujours au thème d'Evoly, sans salutation, comme les autres e-mails du compte.
 */
function passkeyEmail(
  kind: "added" | "removed",
  { locale, device, when, securityUrl }: PasskeyMail,
): RenderedEmail {
  const x = mailText(locale);
  const k = (key: string) => `account.passkey.${kind}.${key}`;
  const rows: Array<[string, string]> = [];
  if (device) rows.push([x.t("account.passkey.device"), esc(device)]);
  rows.push([x.t("account.passkey.date"), esc(when)]);
  return renderEmail({
    lang: locale,
    subject: x.t(k("subject")),
    preheader: x.t(k("preheader")),
    brand: EVOLY,
    blocks: [
      { t: "title", text: x.t(k("title")) },
      { t: "p", html: x.h(k("intro")) },
      { t: "facts", rows },
      {
        t: "notice",
        lead: x.t("account.passkey.notYou"),
        html: x.h(k("advice")),
      },
      { t: "btn", label: x.t("account.passkey.cta"), href: securityUrl },
    ],
    footer: footer(x, "evoly"),
  });
}

/** Clé d'accès ajoutée au compte (modèle `account.passkey_added`, catégorie TRANSACTIONAL). */
export const passkeyAddedEmail = (o: PasskeyMail) => passkeyEmail("added", o);

/** Clé d'accès retirée dans Compte > Sécurité (modèle `account.passkey_removed`, catégorie TRANSACTIONAL). */
export const passkeyRemovedEmail = (o: PasskeyMail) =>
  passkeyEmail("removed", o);

/* ---------- L'équipe ---------- */

/**
 * Invitation dans l'équipe (modèle `member.invitation`, RG-ORG-02), à l'envoi et au renvoi : valable 48 heures. Le rôle
 * est déjà traduit (rôles du système) ; sans nom de la personne qui invite, l'e-mail parle de l'équipe.
 */
export function memberInvitationEmail(o: {
  locale: Locale;
  organizationName: string;
  inviter: string | null;
  role: string;
  url: string;
}): RenderedEmail {
  const x = mailText(o.locale);
  const inviter = o.inviter?.trim() || null;
  const v = { inviter, organization: o.organizationName, role: o.role };
  const k = (key: string) =>
    `member.invitation.${inviter ? key : key + "NoInviter"}`;
  const mail = renderEmail({
    lang: o.locale,
    subject: x.t(k("subject"), v),
    preheader: x.t("member.invitation.preheader", v),
    brand: EVOLY,
    blocks: [
      { t: "title", text: x.t("member.invitation.title", v) },
      { t: "p", html: x.h(k("intro"), v) },
      { t: "btn", label: x.t("member.invitation.cta"), href: o.url },
      { t: "small", html: x.h("member.invitation.ignore") },
      linkFallback(x, o.url),
    ],
    footer: footer(x, "evoly"),
  });
  return mail;
}

/* ---------- L'activité de l'organisation ---------- */

/** Un montant en unités mineures, mis en forme dans la langue de l'e-mail. */
export interface Money {
  minor: number;
  currency: string;
}

/**
 * Ce qu'il faut pour écrire une notification importante (RG-NTF-02) dans la langue de l'organisation, avec le titre de
 * la maquette. Sans ces valeurs, l'e-mail reprend le titre et le texte de la notification de l'espace organisateur.
 */
export type Notice =
  /** Mollie demande des informations ; `disconnected` : le compte n'est plus relié à Evoly. */
  | { type: "MOLLIE_ACTION_REQUIRED"; disconnected?: boolean }
  | { type: "DISPUTE_OPENED" | "PAYOUT_FAILED"; amount: Money }
  /** `free` : une commande gratuite, dont on annule des places, sans rien rembourser. */
  | {
      type: "REFUND_REQUESTED";
      event: string;
      reference: string;
      free?: boolean;
    }
  | { type: "EVENT_PUBLISHED"; event: string }
  /** `buyer` : le prénom et le nom de l'acheteur. */
  | {
      type: "BUYER_FLAGGED" | "SHOP_WITHDRAWAL";
      reference: string;
      buyer: string;
    };

/** Les clés du titre et du texte d'une notification, et leurs valeurs. */
function noticeCopy(
  n: Notice,
  locale: Locale,
): { title: string; body: string; values: Values } {
  const base = `notify.${n.type}`;
  const keys = (b = base) => ({ title: `${b}.title`, body: `${b}.body` });
  switch (n.type) {
    case "MOLLIE_ACTION_REQUIRED":
      return {
        ...keys(n.disconnected ? `${base}.disconnected` : base),
        values: {},
      };
    case "DISPUTE_OPENED":
    case "PAYOUT_FAILED":
      return {
        ...keys(),
        values: {
          amount: formatMoney(n.amount.minor, n.amount.currency, locale),
        },
      };
    case "REFUND_REQUESTED":
      return {
        ...keys(n.free ? `${base}.free` : base),
        values: { event: bind(n.event), reference: n.reference },
      };
    case "EVENT_PUBLISHED":
      return { ...keys(), values: { event: bind(n.event) } };
    case "BUYER_FLAGGED":
      return { ...keys(), values: { reference: n.reference, buyer: n.buyer } };
    case "SHOP_WITHDRAWAL": {
      const buyer = n.buyer.trim();
      return {
        title: `${base}.title`,
        body: `${base}.${buyer ? "body" : "bodyNoBuyer"}`,
        values: { reference: n.reference, buyer },
      };
    }
  }
}

/**
 * Notification importante par e-mail (modèles `notification.<type>`, RG-NTF-02), au propriétaire et aux
 * administrateurs, en même temps que la notification de l'espace organisateur : son titre, son texte et le bouton vers
 * la page qui la concerne. Le pied mène au choix des e-mails reçus.
 */
export function notificationEmail(o: {
  locale: Locale;
  organizationName: string;
  type: NotificationType;
  /** Le titre et le texte de la notification de l'espace organisateur, repris tels quels sans `notice`. */
  title: string;
  body: string;
  notice?: Notice | null;
  url: string;
  /** La page des préférences de notification du membre. */
  preferencesUrl: string;
}): RenderedEmail {
  const x = mailText(o.locale);
  const copy = o.notice ? noticeCopy(o.notice, o.locale) : null;
  const title = copy ? x.t(copy.title, copy.values) : o.title;
  const body = copy ? x.t(copy.body, copy.values) : o.body;
  const cta = o.type in EMAIL_MESSAGES[o.locale].notify.cta ? o.type : "other";
  return renderEmail({
    lang: o.locale,
    subject: x.t("notify.subject", { organization: o.organizationName, title }),
    preheader: body,
    brand: EVOLY,
    blocks: [
      { t: "title", text: title },
      { t: "p", html: copy ? x.h(copy.body, copy.values) : esc(body) },
      { t: "btn", label: x.t(`notify.cta.${cta}`), href: o.url },
    ],
    footer: footer(x, "admin", {
      organization: o.organizationName,
      preferencesUrl: o.preferencesUrl,
    }),
  });
}

/** Un e-mail au propriétaire au sujet de son organisation : un titre, des paragraphes, puis le pied « propriétaire ». */
function ownerEmail(
  x: MailText,
  o: {
    organizationName: string;
    subject: string;
    preheader: string;
    blocks: MailBlock[];
  },
): RenderedEmail {
  return renderEmail({
    lang: x.locale,
    subject: o.subject,
    preheader: o.preheader,
    brand: EVOLY,
    blocks: o.blocks,
    footer: footer(x, "owner", { organization: o.organizationName }),
  });
}

/** Domaine personnalisé (modèle `domain.checks_stopped`, section 9.19) : enregistrement DNS introuvable pendant 48 heures,
 *  les vérifications s'arrêtent. Le bouton mène à la page Marque. */
export function domainChecksStoppedEmail(o: {
  locale: Locale;
  organizationName: string;
  domain: string;
  url: string;
}): RenderedEmail {
  const x = mailText(o.locale);
  const v = { domain: o.domain };
  return ownerEmail(x, {
    organizationName: o.organizationName,
    subject: x.t("domain.stopped.subject", v),
    preheader: x.t("domain.stopped.preheader"),
    blocks: [
      { t: "title", text: x.t("domain.stopped.title") },
      { t: "p", html: x.h("domain.stopped.body", v) },
      { t: "btn", label: x.t("domain.cta"), href: o.url },
    ],
  });
}

/** Certificat HTTPS d'un domaine personnalisé (modèle `domain.certificate`, RG-CDM-02) : invalide, ou pas renouvelé et
 *  bientôt expiré. */
export function domainCertificateEmail(o: {
  locale: Locale;
  organizationName: string;
  domain: string;
  problem: "INVALID" | "EXPIRING";
  url: string;
}): RenderedEmail {
  const x = mailText(o.locale);
  const v = { domain: o.domain };
  const k = (key: string) => `domain.certificate.${o.problem}.${key}`;
  return ownerEmail(x, {
    organizationName: o.organizationName,
    subject: x.t("domain.certificate.subject", v),
    preheader: x.t(k("preheader")),
    blocks: [
      { t: "title", text: x.t("domain.certificate.title") },
      { t: "p", html: x.h(k("body"), v) },
      { t: "btn", label: x.t("domain.cta"), href: o.url },
    ],
  });
}

/** Organisation suspendue par Evoly (modèle `platform.suspended`) : les ventes s'arrêtent ; le motif écrit dans le
 *  back-office, dans un encadré ; on répond à l'e-mail pour en discuter. */
export function organizationSuspendedEmail(o: {
  locale: Locale;
  organizationName: string;
  reason: string;
}): RenderedEmail {
  const x = mailText(o.locale);
  const v = { organization: o.organizationName };
  const reason = o.reason.trim();
  return ownerEmail(x, {
    organizationName: o.organizationName,
    subject: x.t("suspension.organization.subject", v),
    preheader: x.t("suspension.organization.preheader"),
    blocks: [
      { t: "title", text: x.t("suspension.organization.title") },
      { t: "p", html: x.h("suspension.organization.body", v) },
      ...(reason
        ? [
            {
              t: "notice",
              lead: x.t("suspension.organization.reason"),
              html: esc(reason).replace(/\n/g, "<br>"),
            } satisfies MailBlock,
          ]
        : []),
      { t: "p", html: x.h("suspension.organization.reply") },
    ],
  });
}

/** Envois marketing suspendus (modèle `marketing.suspended`, RG-MKT-07) : trop de plaintes sur 30 jours. */
export function marketingSuspendedEmail(o: {
  locale: Locale;
  organizationName: string;
  /** Le nom du compte du propriétaire. */
  firstName: string | null;
}): RenderedEmail {
  const x = mailText(o.locale);
  return ownerEmail(x, {
    organizationName: o.organizationName,
    subject: x.t("suspension.marketing.subject", {
      organization: o.organizationName,
    }),
    preheader: x.t("suspension.marketing.preheader"),
    blocks: [
      { t: "title", text: x.t("suspension.marketing.title") },
      hello(x, greetName(o.firstName)),
      { t: "p", html: x.h("suspension.marketing.body") },
      { t: "p", html: x.h("suspension.marketing.reply") },
    ],
  });
}

/* ---------- Le rappel de la création rapide ---------- */

/**
 * Rappel du lendemain pour relier Mollie (modèle `start.mollie_reminder`, catégorie SERVICE, RG-ONB-07), demandé sur la
 * page publiée d'un événement payant : un seul e-mail. « Ce rappel » mène à sa page (`unsubscribeUrl`, qui demande de
 * confirmer l'annulation) ; l'en-tête List-Unsubscribe est à la charge de l'appelant. La maquette validée ne montre pas
 * la date de l'événement (`date`, gardé pour l'appelant). Sans organisation (nom pas encore confirmé), le pied dit
 * seulement que le rappel a été demandé ; sans prénom, « Bonjour, ».
 */
export function startMollieReminderEmail(o: {
  title: string;
  date: string;
  organization: string | null;
  firstName: string | null;
  mollieUrl: string;
  unsubscribeUrl: string;
  locale: Locale;
}): RenderedEmail {
  const x = mailText(o.locale);
  const v = { event: o.title };
  const organization = o.organization?.trim();
  return renderEmail({
    lang: o.locale,
    subject: x.t("startReminder.subject", v),
    preheader: x.t("startReminder.preheader"),
    brand: EVOLY,
    blocks: [
      { t: "title", text: x.t("startReminder.title") },
      hello(x, greetName(o.firstName)),
      { t: "p", html: x.h("startReminder.body", v) },
      { t: "btn", label: x.t("startReminder.cta"), href: o.mollieUrl },
      {
        t: "small",
        html: x.h(
          "startReminder.requested",
          {},
          { link: o.unsubscribeUrl },
          true,
        ),
      },
    ],
    footer: organization
      ? footer(x, "owner", { organization })
      : [x.h("startReminder.footer"), ...footer(x, "evoly")],
  });
}

/* ---------- Un événement pas encore publié ---------- */

/** Ce qu'il reste à donner pour publier (RG-EVT-02) ; un événement déjà passé ne reçoit pas de rappel. */
export type DraftMissing = Exclude<PublicationBlocker, "IN_THE_PAST">;

/**
 * Rappels d'un événement resté en brouillon (modèles `event.draft_reminder` et `event.draft_last_reminder`, catégorie
 * SERVICE, RG-EVT-19). Le premier dit qu'il ne reste qu'à publier, ou ce qui manque ; le dernier propose de l'aide. Aucun
 * avantage d'Evoly n'y est cité : le message aide à finir ce que la personne a commencé, et ne promeut rien.
 */
export function draftReminderEmail(o: {
  locale: Locale;
  last: boolean;
  title: string;
  firstName: string | null;
  /** La date, déjà mise en forme ; sans l'heure tant qu'elle manque. */
  when: string;
  where: string | null;
  missing: readonly DraftMissing[];
  /** Un tarif payant attend un compte Mollie, pas encore relié. */
  mollie: boolean;
  /** L'aperçu et son bouton « Publier », ou l'événement et sa liste « Avant de publier » s'il manque un détail. */
  url: string;
  unsubscribeUrl: string;
}): RenderedEmail {
  const x = mailText(o.locale);
  const ready = o.missing.length === 0;
  const named = o.missing.includes("ORGANIZATION_NAME_MISSING");
  const details = (form: "what" | "give" | "item") =>
    o.missing.map((m) => x.t(`draft.${form}.${m}`));
  const and = new Intl.ListFormat(INTL_LOCALE[o.locale], {
    type: "conjunction",
  });
  const v = {
    event: o.title,
    count: o.missing.length,
    what: and.format(details("what")),
    give: and.format(details("give")),
  };
  const p = (key: string): MailBlock => ({
    t: "p",
    html: x.h(`draft.${key}`, v),
  });
  // deux détails tiennent dans le titre ; plus, ou deux avec le nom de l'organisation, font une liste
  const kind = o.last
    ? "last"
    : ready
      ? "ready"
      : o.missing.length + (named ? 1 : 0) > 2
        ? "list"
        : "missing";
  const body: Record<typeof kind, MailBlock[]> = {
    ready: [p("ready.body")],
    missing: [p(named ? "missing.name" : "missing.body")],
    list: [p("list.body"), { t: "list", items: details("item") }],
    last: [p(ready ? "last.body" : "last.missing")],
  };
  return renderEmail({
    lang: o.locale,
    subject: x.t(`draft.${kind}.subject`, v),
    preheader: x.t(`draft.${kind}.preheader`),
    brand: EVOLY,
    event: {
      name: o.title,
      lines: eventLines(x, { when: o.when, where: o.where }),
    },
    blocks: [
      { t: "title", text: x.t(`draft.${kind}.title`, v) },
      hello(x, o.firstName),
      ...body[kind],
      {
        t: "btn",
        label: x.t(ready ? "draft.publish" : "draft.complete"),
        href: o.url,
      },
      ...(kind === "ready" ? [p("ready.after")] : []),
      p(o.last ? "last.end" : "question"),
      ...(kind === "ready" && o.mollie
        ? [{ t: "small" as const, html: x.h("draft.ready.mollie") }]
        : []),
    ],
    footer: footer(x, "draft", { unsubscribeUrl: o.unsubscribeUrl }),
  });
}

/* ---------- Interne ---------- */

/** Les alertes au support d'Evoly, avec leurs valeurs (textes dans `compte.json`, espace `support`). */
export type SupportAlert = {
  /** Le remboursement du vendeur d'une place revendue a échoué (section 9.13). */
  kind: "SELLER_REFUND_FAILED";
  /** La commande du vendeur. */
  reference: string;
  organization: string;
  amount: Money;
  /** Le message d'erreur de Mollie. */
  error: string;
};

/**
 * Alerte interne (modèle `support.alert`), envoyée à l'adresse du support d'Evoly, jamais à un client : en français. Une
 * alerte connue (`kind`) a sa phrase et sa fiche ; une alerte libre garde son titre et son texte.
 */
export function supportAlertEmail(
  alert: SupportAlert | { title: string; text: string },
  locale: Locale = "fr",
): RenderedEmail {
  const x = mailText(locale);
  if ("kind" in alert) {
    const k = (key: string) => `support.${alert.kind}.${key}`;
    const title = x.t(k("title"));
    const row = (label: string, value: string): [string, string] => [
      x.t(`support.facts.${label}`),
      esc(value),
    ];
    return renderEmail({
      lang: locale,
      subject: x.t("support.subject", { title }),
      preheader: x.t(k("preheader"), { reference: alert.reference }),
      brand: EVOLY,
      blocks: [
        { t: "title", text: title },
        { t: "p", html: x.h(k("intro")) },
        {
          t: "facts",
          rows: [
            row("order", alert.reference),
            row("organization", alert.organization),
            row(
              "amount",
              formatMoney(alert.amount.minor, alert.amount.currency, locale),
            ),
            row("error", alert.error),
          ],
        },
      ],
      footer: footer(x, "internal"),
    });
  }
  const title = alert.title.charAt(0).toUpperCase() + alert.title.slice(1);
  const text = alert.text.trim();
  return renderEmail({
    lang: locale,
    subject: x.t("support.subject", { title }),
    brand: EVOLY,
    blocks: [
      { t: "title", text: title },
      ...(text
        ? [
            {
              t: "p",
              html: esc(text).replace(/\n/g, "<br>"),
            } satisfies MailBlock,
          ]
        : []),
    ],
    footer: footer(x, "internal"),
  });
}
