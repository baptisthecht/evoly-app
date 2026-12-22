import "server-only";
import type { Locale } from "@evoly/i18n";
import { footer, hello, mailText } from "./kit";
import { renderEmail } from "./mail";
import type { MailBlock } from "./render";
import type { RenderedEmail } from "./templates";

/*
 * Les e-mails de l'ancien modèle économique (abonnement Pro, lieux partenaires, parrainage) : plus proposé depuis le
 * 13 décembre 2026, mais encore envoyé à ceux qui l'ont. E-mails d'Evoly au propriétaire de l'organisation, au thème
 * d'Evoly, dans la langue de l'organisation. Maquette validée : `UIUX/emails.html` (« Abonnement Pro » et « Relevés,
 * lieux partenaires, parrainage » ; le relevé de commissions garde son e-mail actuel, dans `finances.ts`).
 */

/** Valeurs des e-mails d'abonnement (facture, rappel de prélèvement, abonnement enregistré), déjà mises en forme dans la
 *  langue de l'organisation. */
export interface SubVars {
  number?: string;
  amount?: string;
  nextDate?: string;
  nextAmount?: string;
  /** Le moyen de paiement (« Visa •••• 4242 »), entre parenthèses après le montant ; inconnu : rien. */
  method?: string | null;
}

/** E-mails de l'abonnement Pro (RG-SUB-03, RG-SUB-06, RG-SUB-08). La fin d'un Pro offert (PRO_ENDING) et le retour en
 *  Free (ENDED) ne partent plus depuis le 13 décembre 2026 (tâches retirées) ; la maquette ne les dessine pas, ils
 *  gardent la même forme. */
export type SubscriptionEmailKind =
  | "STARTED"
  | "PRO_ENDING"
  | "PAYMENT_FAILED"
  | "ENDED"
  | "INVOICE"
  | "RENEWAL_NOTICE"
  | "SCHEDULED"
  | "FIRST_CHARGE";

/**
 * E-mail d'abonnement au propriétaire (modèles `subscription.<kind>`) : l'objet en titre, le bonjour, un paragraphe et
 * le bouton vers la page Abonnement. Le paragraphe commence par la première phrase de l'e-mail (`lead`), qui sert aussi
 * de texte d'aperçu ; la facture annonce le prochain paiement quand il y en a un.
 */
export function subscriptionEmail(o: {
  kind: SubscriptionEmailKind;
  locale: Locale;
  organizationName: string;
  /** Nom entier du compte du propriétaire. */
  firstName: string;
  /** La page Abonnement de l'organisation. */
  url: string;
  vars?: SubVars;
}): RenderedEmail {
  const x = mailText(o.locale);
  const v = o.vars ?? {};
  const values = {
    number: v.number,
    amount: v.amount,
    nextDate: v.nextDate,
    nextAmount: v.nextAmount,
    method: v.method ?? "",
    withMethod: v.method ? "yes" : "no",
  };
  const key = (k: string) => `subscription.${o.kind}.${k}`;
  const subject = x.t(key("subject"), values);
  const text = [
    x.h(key("lead"), values),
    x.h(key("body"), values),
    ...(o.kind === "INVOICE" && v.nextDate ? [x.h(key("next"), values)] : []),
  ].join(" ");
  const blocks: MailBlock[] = [
    { t: "title", text: subject },
    hello(x, o.firstName),
    { t: "p", html: text },
    { t: "btn", label: x.t("subscription.cta"), href: o.url },
  ];
  return renderEmail({
    lang: o.locale,
    subject,
    preheader: x.t(key("lead"), values),
    brand: { kind: "evoly" },
    blocks,
    footer: footer(x, "owner", { organization: o.organizationName }),
  });
}

/**
 * Versement à un lieu partenaire (modèle `venue.payout`, RG-LIEU-06 et RG-LIEU-07) : sa part de la commission
 * d'Evoly ; la facture d'autofacturation est jointe par l'appelant.
 */
export function venuePayoutEmail(o: {
  locale: Locale;
  /** L'organisation du lieu (pied). */
  organizationName: string;
  /** Nom entier du compte du propriétaire. */
  firstName: string;
  /** Le montant versé, déjà mis en forme dans la langue de l'organisation. */
  amount: string;
}): RenderedEmail {
  const x = mailText(o.locale);
  const values = { amount: o.amount };
  return renderEmail({
    lang: o.locale,
    subject: x.t("venue.subject", values),
    preheader: x.t("venue.preheader"),
    brand: { kind: "evoly" },
    blocks: [
      { t: "title", text: x.t("venue.title", values) },
      hello(x, o.firstName),
      { t: "p", html: x.h("venue.intro", values) },
    ],
    footer: footer(x, "owner", { organization: o.organizationName }),
  });
}

/**
 * Parrainage récompensé (modèle `referral.rewarded`, RG-PAR-01) : l'organisation parrainée a réalisé sa première
 * vente, le parrain reçoit un mois de Pro. Sans nom connu, « l'organisation que vous avez parrainée ».
 */
export function referralRewardedEmail(o: {
  locale: Locale;
  /** L'organisation du parrain (pied). */
  organizationName: string;
  /** L'organisation parrainée. */
  referredName: string | null;
}): RenderedEmail {
  const x = mailText(o.locale);
  const name = o.referredName?.trim();
  const values = { name };
  return renderEmail({
    lang: o.locale,
    subject: x.t("referral.subject"),
    preheader: x.t(
      name ? "referral.preheader" : "referral.preheaderUnnamed",
      values,
    ),
    brand: { kind: "evoly" },
    blocks: [
      { t: "title", text: x.t("referral.title") },
      {
        t: "p",
        html: x.h(name ? "referral.intro" : "referral.introUnnamed", values),
      },
      { t: "p", html: x.h("referral.thanks") },
    ],
    footer: footer(x, "owner", { organization: o.organizationName }),
  });
}
