import "server-only";
import type { Locale } from "@evoly/i18n";
import type { EmailBrand } from "./brand";
import { docBlocks, eventLines, footer, mailText } from "./kit";
import { buyerSide, renderEmail } from "./mail";
import { esc, type MailBlock } from "./render";
import type { RenderedEmail } from "./templates";

/*
 * Les e-mails de la commande, aux acheteurs, à la marque de l'organisateur (RG-BRD-02) : « Vos billets », « Vos
 * billets » retrouvés, le paiement arrivé trop tard. Maquette validée : `UIUX/emails.html` (« La commande »).
 */

/**
 * « Vos billets » (modèles `order.confirmation`, aussi au renvoi et à la correction de l'adresse) : le titre, le
 * bouton vers les billets, le récapitulatif (l'événement passe dans l'en-tête), le contenu libre de l'organisateur,
 * le jour J, la règle de remboursement (RG-REF-11) et le vendeur des frais de service (RG-FEE-23). Le pied porte
 * « Créez votre billetterie », jamais sans la mention d'Evoly.
 */
export function orderConfirmationEmail(o: {
  brand?: EmailBrand | null;
  locale: Locale;
  organizationName: string;
  eventTitle: string;
  /** La couleur de l'événement, qui passe avant celle de la marque. */
  eventColor?: string | null;
  /** L'image de l'événement, assombrie pour l'en-tête (`eventImage` de `cover.ts`). */
  image?: { dark: string } | null;
  /** Date et heure de l'événement, déjà mises en forme (« Samedi 9 janvier 2027, 20:00 »). */
  when: string;
  where: string | null;
  online: string | null;
  lines: Array<{ name: string; quantity: number }>;
  /** Le nombre de billets (sans les options) ; par défaut, la somme des lignes. */
  ticketCount?: number;
  total: string | null;
  reference: string;
  url: string;
  firstName: string;
  /** Contenu libre de l'organisateur pour cet e-mail (éditeur visuel), tel qu'enregistré. */
  custom?: unknown;
  /** RG-REF-11 : règle de remboursement rappelée (commandes payantes) ; date limite déjà mise en forme. */
  refund?: {
    policy: "NON_REFUNDABLE" | "UNTIL_DEADLINE" | "ON_REQUEST" | "ALWAYS";
    deadline: string | null;
    feeMode: "FULL" | "MINUS_FEES";
  } | null;
  /**
   * RG-FEE-23 : frais de service payés par l'acheteur, montants déjà mis en forme. Le total est alors détaillé (billets,
   * frais), et Evoly est nommé comme vendeur des frais, avec la TVA comprise.
   */
  serviceFee?: {
    tickets: string;
    fee: string;
    /** Nom, adresse et numéro de TVA d'Evoly. */
    seller: string;
    vat: string | null;
    rate: string | null;
  } | null;
}): RenderedEmail {
  const x = mailText(o.locale);
  const side = buyerSide(o.brand, o.organizationName, o.eventColor);
  const count = o.ticketCount ?? o.lines.reduce((n, l) => n + l.quantity, 0);
  const line = o.lines
    .map((l) => x.t("order.line", { quantity: l.quantity, name: l.name }))
    .join(", ");
  const fee = o.serviceFee ?? null;
  const total = o.total ?? x.t("order.free");
  const summary: MailBlock = {
    t: "sum",
    key: x.t("order.reference", { reference: o.reference }),
    event: {
      name: o.eventTitle,
      lines: eventLines(x, { when: o.when, where: o.where, online: o.online }),
    },
    /* Les libellés des lignes sont du HTML dans le gabarit : les noms des tarifs, écrits par l'organisateur, s'échappent. */
    rows: fee
      ? [
          [esc(x.t("order.ticketsLine", { line })), fee.tickets],
          [esc(x.t("order.serviceFee")), fee.fee],
        ]
      : [[esc(line), null]],
    // rien n'a été payé : « Total », jamais « Total payé »
    total: [x.t(o.total ? "order.total" : "order.totalFree"), total],
  };
  const refund = o.refund
    ? [
        o.refund.policy === "UNTIL_DEADLINE" && o.refund.deadline
          ? x.t("order.refund.until", { deadline: o.refund.deadline })
          : x.t("order.refund." + o.refund.policy),
        o.refund.policy === "NON_REFUNDABLE"
          ? ""
          : x.t("order.refundFees." + o.refund.feeMode),
      ]
        .filter(Boolean)
        .join(" ")
    : null;
  const seller = fee
    ? x.h(fee.vat ? "order.feeSeller" : "order.feeSellerNoVat", {
        organization: o.organizationName,
        seller: fee.seller,
        fee: fee.fee,
        vat: fee.vat,
        rate: fee.rate,
      })
    : null;
  const blocks: MailBlock[] = [
    { t: "title", text: x.t("order.title") },
    { t: "p", html: x.h("common.hello", { name: o.firstName }) },
    { t: "p", html: x.h("order.intro", { count }) },
    { t: "btn", label: x.t("order.cta"), href: o.url },
    summary,
    ...docBlocks(o.custom, { firstName: o.firstName }),
    /* Le jour J : le QR code à l'entrée, sauf pour un événement seulement en ligne. */
    ...(o.where
      ? [{ t: "p", html: x.h("order.outro") } satisfies MailBlock]
      : []),
    ...(refund ? [{ t: "small", html: esc(refund) } satisfies MailBlock] : []),
    ...(seller ? [{ t: "small", html: seller } satisfies MailBlock] : []),
  ];
  return renderEmail({
    lang: o.locale,
    subject: x.t("order.subject", { event: o.eventTitle }),
    preheader: x.t("order.preheader", {
      reference: o.reference,
      count,
      when: o.when,
    }),
    brand: side.brand,
    image: o.image ?? null,
    blocks,
    footer: footer(x, "event", {
      organization: o.organizationName,
      contact: side.contact,
      mention: side.mention,
      create: true,
    }),
  });
}
