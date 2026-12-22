import "server-only";
import {
  applyMergeTags,
  toEmailDoc,
  utcToZonedLocal,
  type EmailDoc,
} from "@evoly/core";
import {
  formatDateTime,
  formatEventWhen,
  formatTime,
  type Locale,
} from "@evoly/i18n";
import type { EmailBrand } from "./brand";
import {
  docBlocks,
  type DocEventCard,
  eventLines,
  footer,
  hello,
  mailText,
  type MailText,
} from "./kit";
import { buyerSide, renderEmail } from "./mail";
import type { MailBlock, MailLine } from "./render";
import { sanitizeEmailHtml } from "./sanitize";
import type { RenderedEmail } from "./templates";

/*
 * Les e-mails de l'événement, à la marque de l'organisateur (RG-BRD-02) : liste d'attente, ouverture des ventes et
 * rappels ; au thème d'Evoly : la campagne annulée et la lettre d'Evoly. Les campagnes et les e-mails automatiques de
 * marketing sont dans `campaignRender.ts`, avec les outils du contenu libre d'ici. Maquette validée : `UIUX/emails.html`
 * (« Liste d'attente et alerte », « Rappels et campagnes », « Activité » et « À venir »).
 */

/* ---------- L'événement ---------- */

/** Ce que les e-mails montrent d'un événement : sa date, son lieu et sa couleur. */
export interface EventMailFacts {
  startsAt: Date;
  timezone: string;
  locationType: string;
  locationName: string | null;
  city: string | null;
  accentColor: string | null;
  primaryColor: string | null;
}

/** Les champs de l'événement à lire (`select` de Prisma) pour `eventFacts` et son image (`eventImage` de
 *  `cover.ts`). */
export const EVENT_FACTS_SELECT = {
  id: true,
  coverImageUrl: true,
  startsAt: true,
  timezone: true,
  locationType: true,
  locationName: true,
  city: true,
  accentColor: true,
  primaryColor: true,
} as const;

/** Le lieu dans les e-mails : la salle et la ville ; rien pour un événement seulement en ligne (son lien n'est donné
 *  qu'aux détenteurs de billets). */
export function eventPlace(
  e: Pick<EventMailFacts, "locationType" | "locationName" | "city">,
): string | null {
  if (e.locationType === "ONLINE") return null;
  return [e.locationName, e.city].filter(Boolean).join(", ") || null;
}

/** La date (« Samedi 9 janvier 2027, 20:00 »), le lieu et la couleur de l'événement, qui passe avant celle de la
 *  marque. */
export function eventFacts(e: EventMailFacts, locale: Locale) {
  return {
    when: formatEventWhen(e.startsAt, e.timezone, locale),
    where: eventPlace(e),
    eventColor: e.accentColor ?? e.primaryColor,
  };
}

/** Une échéance proche, dans le fuseau de l'événement : « aujourd’hui à 21:44 », « demain à 09:30 », sinon la date
 *  et l'heure entières. */
export function untilText(
  date: Date,
  now: Date,
  timeZone: string,
  locale: Locale,
): string {
  const x = mailText(locale);
  const day = (d: Date) => utcToZonedLocal(d, timeZone).slice(0, 10);
  const time = formatTime(date, timeZone, locale);
  if (day(date) === day(now)) return x.t("waitlist.today", { time });
  const next = new Date(`${day(now)}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  if (day(date) === next.toISOString().slice(0, 10))
    return x.t("waitlist.tomorrow", { time });
  return formatDateTime(date, timeZone, locale);
}

/** L'événement dans l'en-tête, sous le titre : son nom, sa date et son lieu (et son lien en ligne, pour les
 *  détenteurs de billets seulement). */
function headEvent(
  x: MailText,
  o: {
    eventTitle: string;
    when?: string | null;
    where?: string | null;
    online?: string | null;
  },
): { name: string; lines: MailLine[] } {
  return {
    name: o.eventTitle,
    lines: o.when
      ? eventLines(x, {
          when: o.when,
          where: o.where || null,
          online: o.online || null,
        })
      : o.where
        ? [o.where]
        : [],
  };
}

/* ---------- Le contenu libre (éditeur visuel) ---------- */

type ContentOptions = {
  firstName?: string | null;
  /** Les événements des cartes, par identifiant. */
  events?: Map<string, DocEventCard>;
  /** Le bouton des cartes d'événement. */
  cardCta?: string;
};

/** Le contenu libre d'un organisateur, tel qu'enregistré, en blocs du gabarit, prénom compris (texte des rappels). */
export function contentBlocks(
  content: unknown,
  o: ContentOptions = {},
): MailBlock[] {
  return docBlocks(content, o);
}

/** Un contenu déjà lu qui fait tout l'e-mail (campagne, e-mail automatique, lettre) : le titre qui l'ouvre devient
 *  le titre de l'en-tête. */
export function titledContent(
  doc: EmailDoc,
  o: ContentOptions = {},
): { title: string | null; blocks: MailBlock[] } {
  const blocks = docBlocks(doc, o);
  const first = blocks[0];
  return first?.t === "h2"
    ? { title: first.text, blocks: blocks.slice(1) }
    : { title: null, blocks };
}

/* ---------- Liste d'attente (RG-ATT-01 à RG-ATT-05) ---------- */

/** Ce que les e-mails de la liste d'attente partagent : l'organisateur, l'événement et la désinscription. */
interface WaitlistBase {
  brand?: EmailBrand | null;
  locale: Locale;
  organizationName: string;
  eventTitle: string;
  ticketTypeName: string;
  unsubscribeUrl: string;
  /** La couleur de l'événement, qui passe avant celle de la marque. */
  eventColor?: string | null;
  /** Date et heure de l'événement, déjà mises en forme (« Samedi 9 janvier 2027, 20:00 »). */
  when?: string | null;
  /** Le lieu (la salle et la ville). */
  where?: string | null;
  /** L'image de l'événement, assombrie pour l'en-tête (`eventImage` de `cover.ts`). */
  image?: { dark: string } | null;
}

function waitlistMail(
  o: WaitlistBase,
  x: MailText,
  m: { subject: string; preheader: string; blocks: MailBlock[] },
): RenderedEmail {
  const side = buyerSide(o.brand, o.organizationName, o.eventColor);
  return renderEmail({
    lang: o.locale,
    subject: m.subject,
    preheader: m.preheader,
    brand: side.brand,
    image: o.image ?? null,
    event: headEvent(x, o),
    blocks: m.blocks,
    footer: footer(x, "waitlist", {
      organization: o.organizationName,
      contact: side.contact,
      event: o.eventTitle,
      unsubscribeUrl: o.unsubscribeUrl,
      mention: side.mention,
    }),
  });
}

/** Inscription sur la liste d'attente d'un tarif complet (modèle `waitlist.joined`). */
export function waitlistJoinedEmail(o: WaitlistBase): RenderedEmail {
  const x = mailText(o.locale);
  return waitlistMail(o, x, {
    subject: x.t("waitlist.joined.subject", { event: o.eventTitle }),
    preheader: x.t("waitlist.joined.preheader"),
    blocks: [
      { t: "title", text: x.t("waitlist.joined.title") },
      {
        t: "p",
        html: x.h("waitlist.joined.body", { ticketType: o.ticketTypeName }),
      },
    ],
  });
}

/** Place libérée, gardée pour l'inscrit pendant le délai de RG-ATT-03 (modèle `waitlist.offer`). */
export function waitlistOfferEmail(
  o: WaitlistBase & {
    quantity: number;
    /** La fin de la réservation, déjà mise en forme (`untilText`). */
    until: string;
    url: string;
  },
): RenderedEmail {
  const x = mailText(o.locale);
  const count = o.quantity;
  return waitlistMail(o, x, {
    subject: x.t("waitlist.offer.subject", { event: o.eventTitle, count }),
    preheader: x.t("waitlist.offer.preheader", { count, until: o.until }),
    blocks: [
      { t: "title", text: x.t("waitlist.offer.title", { count }) },
      {
        t: "p",
        html: x.h("waitlist.offer.body", {
          count,
          ticketType: o.ticketTypeName,
        }),
      },
      {
        t: "notice",
        lead: x.t("waitlist.offer.until", { until: o.until }),
        html: x.h("waitlist.offer.next", { count }),
      },
      { t: "btn", label: x.t("waitlist.offer.cta", { count }), href: o.url },
    ],
  });
}

/** Place mise en revente, proposée d'abord aux inscrits pendant le délai choisi par l'organisateur (RG-ATT-04, modèle
 *  `waitlist.resale`). */
export function waitlistResaleEmail(
  o: WaitlistBase & {
    /** La fin du délai réservé aux inscrits, déjà mise en forme (`untilText`). */
    until: string;
    url: string;
  },
): RenderedEmail {
  const x = mailText(o.locale);
  return waitlistMail(o, x, {
    subject: x.t("waitlist.resale.subject", { event: o.eventTitle }),
    preheader: x.t("waitlist.resale.preheader"),
    blocks: [
      { t: "title", text: x.t("waitlist.resale.title") },
      {
        t: "p",
        html: x.h("waitlist.resale.body", { ticketType: o.ticketTypeName }),
      },
      { t: "notice", lead: x.t("waitlist.resale.until", { until: o.until }) },
      { t: "btn", label: x.t("waitlist.resale.cta"), href: o.url },
    ],
  });
}

/* ---------- Ouverture des ventes (RG-PRG-04) ---------- */

/** « Prévenez-moi » : l'unique e-mail envoyé à l'ouverture des ventes (modèle `alert.sales_open`). */
export function salesOpenEmail(o: {
  brand?: EmailBrand | null;
  locale: Locale;
  organizationName: string;
  eventTitle: string;
  /** Date et heure de l'événement, déjà mises en forme (« Samedi 9 janvier 2027, 20:00 »). */
  when: string;
  url: string;
  unsubscribeUrl: string;
  /** Le lieu (la salle et la ville). */
  where?: string | null;
  /** La couleur de l'événement, qui passe avant celle de la marque. */
  eventColor?: string | null;
  /** L'image de l'événement, assombrie pour l'en-tête (`eventImage` de `cover.ts`). */
  image?: { dark: string } | null;
}): RenderedEmail {
  const x = mailText(o.locale);
  const side = buyerSide(o.brand, o.organizationName, o.eventColor);
  return renderEmail({
    lang: o.locale,
    subject: x.t("alert.subject", { event: o.eventTitle }),
    preheader: x.t("alert.preheader"),
    brand: side.brand,
    image: o.image ?? null,
    event: headEvent(x, o),
    blocks: [
      { t: "title", text: x.t("alert.title") },
      { t: "p", html: x.h("alert.body") },
      { t: "btn", label: x.t("alert.cta"), href: o.url },
    ],
    footer: footer(x, "alert", {
      organization: o.organizationName,
      contact: side.contact,
      unsubscribeUrl: o.unsubscribeUrl,
      mention: side.mention,
    }),
  });
}

/* ---------- Rappels (US-MKT-01) ---------- */

/**
 * Rappels J-7, J-1 et jour J (e-mails de service, modèles `automation.reminder_j7`, `_j1`, `_j0`) : l'événement sous
 * le titre de l'en-tête, le bouton vers les billets, puis le texte de l'organisateur ; le pied porte son adresse et la
 * désinscription des rappels de l'événement (RG-MKT-02).
 */
export function reminderEmail(o: {
  brand?: EmailBrand | null;
  locale: Locale;
  type: "REMINDER_J7" | "REMINDER_J1" | "REMINDER_J0";
  organizationName: string;
  organizationAddress: string;
  firstName: string;
  eventTitle: string;
  /** Date et heure de l'événement, déjà mises en forme (« Samedi 9 janvier 2027, 20:00 »). */
  when: string;
  /** Le lieu (la salle et la ville), vide pour un événement seulement en ligne. */
  where: string | null;
  tickets: number;
  ticketsUrl: string;
  unsubscribeEventUrl: string;
  /** Contenu libre de l'organisateur pour les rappels (éditeur visuel), tel qu'enregistré. */
  custom?: unknown;
  /** La couleur de l'événement, qui passe avant celle de la marque. */
  eventColor?: string | null;
  /** Le lien d'un événement en ligne : les rappels vont aux détenteurs de billets. */
  online?: string | null;
  /** L'image de l'événement, assombrie pour l'en-tête (`eventImage` de `cover.ts`). */
  image?: { dark: string } | null;
}): RenderedEmail {
  const x = mailText(o.locale);
  const side = buyerSide(o.brand, o.organizationName, o.eventColor);
  return renderEmail({
    lang: o.locale,
    subject: x.t("reminder.subject." + o.type, { event: o.eventTitle }),
    preheader: [o.when, o.where].filter(Boolean).join(" · "),
    brand: side.brand,
    image: o.image ?? null,
    event: headEvent(x, o),
    blocks: [
      { t: "title", text: x.t("reminder.title." + o.type) },
      hello(x, o.firstName),
      { t: "p", html: x.h("reminder.body", { count: o.tickets }) },
      { t: "btn", label: x.t("reminder.cta"), href: o.ticketsUrl },
      ...contentBlocks(o.custom, { firstName: o.firstName }),
    ],
    footer: footer(x, "reminders", {
      organization: o.organizationName,
      address: o.organizationAddress || null,
      contact: side.contact,
      event: o.eventTitle,
      unsubscribeUrl: o.unsubscribeEventUrl,
      mention: side.mention,
    }),
  });
}

/* ---------- Au thème d'Evoly ---------- */

/** RG-MKT-06 : la campagne programmée pour un événement annulé ne part pas ; le membre qui l'a créée est prévenu
 *  (modèle `campaign.cancelled`). */
export function campaignCancelledEmail(o: {
  locale: Locale;
  organizationName: string;
  campaignName: string;
  /** Les campagnes de l'organisation. */
  url: string;
  /** La page des e-mails reçus du membre. */
  preferencesUrl: string;
}): RenderedEmail {
  const x = mailText(o.locale);
  return renderEmail({
    lang: o.locale,
    subject: x.t("campaignCancelled.subject", { name: o.campaignName }),
    preheader: x.t("campaignCancelled.preheader"),
    brand: { kind: "evoly" },
    blocks: [
      { t: "title", text: x.t("campaignCancelled.title") },
      {
        t: "p",
        html: x.h("campaignCancelled.body", { name: o.campaignName }),
      },
      {
        t: "btn",
        label: x.t("campaignCancelled.cta"),
        href: o.url,
        kind: "secondary",
      },
    ],
    footer: footer(x, "admin", {
      organization: o.organizationName,
      preferencesUrl: o.preferencesUrl,
    }),
  });
}

/**
 * La lettre d'Evoly aux organisateurs (e-mail marketing, à venir : aucun envoi ne l'utilise encore). Son contenu vient
 * de l'éditeur visuel, comme une campagne : le titre qui l'ouvre devient le titre de l'en-tête, sinon l'objet ; le
 * prénom remplace ses balises. Le pied porte la désinscription et les mentions légales d'Evoly.
 */
export function newsletterEmail(o: {
  locale: Locale;
  subject: string;
  previewText?: string | null;
  content: unknown;
  firstName?: string | null;
  unsubscribeUrl: string;
}): RenderedEmail {
  const x = mailText(o.locale);
  const tag = (s: string) => applyMergeTags(s, { firstName: o.firstName });
  const doc = toEmailDoc(o.content ?? [], { sanitizeHtml: sanitizeEmailHtml });
  const { title, blocks } = titledContent(doc, { firstName: o.firstName });
  return renderEmail({
    lang: o.locale,
    subject: tag(o.subject),
    preheader: o.previewText ? tag(o.previewText) : undefined,
    brand: { kind: "evoly" },
    blocks: [{ t: "title", text: title ?? tag(o.subject) }, ...blocks],
    footer: footer(x, "news", { unsubscribeUrl: o.unsubscribeUrl }),
  });
}
