import {
  type EventChange,
  type EventWhenWhere,
  lastsDays,
  venueFull,
} from "@evoly/core";
import "server-only";
import {
  formatEventWhen,
  formatLongDay,
  formatTime,
  type Locale,
  timeZoneLabel,
  toLocale,
} from "@evoly/i18n";
import type { EmailBrand } from "./brand";
import { eventImage } from "./cover";
import {
  eventLines,
  footer,
  hello,
  linkFallback,
  mailText,
  type MailText,
} from "./kit";
import { mailBrand, renderEmail } from "./mail";
import { esc, type MailBlock } from "./render";
import type { RenderedEmail } from "./templates";

/*
 * Les e-mails aux acheteurs après l'achat, dans le gabarit de la nouvelle charte (maquette validée `UIUX/emails.html`,
 * « La commande » et « Remboursements et revente ») : billets retrouvés (RG-POST-02), lien de l'espace participant
 * (section 9.23), paiement arrivé trop tard (RG-BUY-02), remboursements (section 9.14), revente au vendeur
 * (section 9.13), place changée (section 9.9), date, horaire ou lieu changés (RG-EVT-05). Ceux d'un organisateur sont à
 * sa marque (RG-BRD-02) et posent l'événement dont ils parlent dans l'en-tête ; le lien de l'espace participant est un
 * e-mail d'Evoly.
 *
 * Le lien d'un événement en ligne (révélé seulement après l'achat) ne s'affiche qu'à qui garde un billet valable :
 * jamais dans le paiement arrivé trop tard, un remboursement, une annulation ni une place revendue.
 */

/** L'événement dont parle l'e-mail, déjà mis en forme : il va dans l'en-tête, sous le titre. */
interface EventArgs {
  eventTitle: string;
  /** La couleur de l'événement, qui passe avant celle de la marque. */
  eventColor?: string | null;
  /** Date et heure, déjà mises en forme (« Samedi 9 janvier 2027, 20:00 »). */
  when?: string | null;
  where?: string | null;
  online?: string | null;
  /** L'image de l'événement, assombrie pour l'en-tête (elle y remplace les lueurs). */
  image?: { dark: string } | null;
}

/** Les champs d'un événement que montrent ces e-mails (sélection Prisma). */
export const MAIL_EVENT = {
  id: true,
  title: true,
  startsAt: true,
  timezone: true,
  locationType: true,
  locationName: true,
  addressLine1: true,
  postalCode: true,
  city: true,
  onlineUrl: true,
  accentColor: true,
  primaryColor: true,
  coverImageUrl: true,
} as const;

/**
 * L'événement tel que ces e-mails le montrent, dans la langue du destinataire : son nom, la date et l'heure comme
 * dans l'application, le lieu (comme dans « Vos billets ») ou le lien d'un événement en ligne, sa couleur et son
 * image (assombrie, pour l'en-tête).
 */
export function mailEvent(
  e: {
    id: string;
    title: string;
    startsAt: Date;
    timezone: string;
    locationType: string;
    locationName: string | null;
    addressLine1: string | null;
    postalCode: string | null;
    city: string | null;
    onlineUrl: string | null;
    accentColor: string | null;
    primaryColor: string | null;
    coverImageUrl: string | null;
  },
  locale: Locale,
) {
  return {
    eventTitle: e.title,
    eventColor: e.accentColor ?? e.primaryColor,
    when: formatEventWhen(e.startsAt, e.timezone, locale),
    where: e.locationType === "ONLINE" ? null : venueFull(e),
    online: e.locationType !== "PHYSICAL" ? e.onlineUrl : null,
    image: eventImage(e),
  };
}

/** Le nom d'une place dans la langue du destinataire (« Rang B, place 8 »). */
export function seatName(row: string, seat: string, locale: Locale): string {
  return mailText(toLocale(locale, "en")).t("seat.name", { row, seat });
}

/** La langue de l'e-mail : celle du destinataire, sinon l'anglais (jamais le français par défaut). */
const textOf = (locale: Locale) => mailText(toLocale(locale, "en"));

/** La marque de l'organisateur, la mention d'Evoly et l'adresse de contact, telles que les e-mails les montrent. */
function buyerSide(
  brand: EmailBrand | null | undefined,
  organizationName: string,
  eventColor?: string | null,
) {
  return {
    brand: mailBrand(brand, { organizationName, eventColor }),
    mention: brand ? brand.showPoweredBy : true,
    contact: brand?.replyTo ?? null,
  };
}

/** L'événement de l'en-tête : son nom, la date, le lieu, et le lien en ligne seulement si `online`. */
function eventOf(x: MailText, o: EventArgs, online: boolean) {
  return {
    name: o.eventTitle,
    lines: eventLines(x, {
      when: o.when ?? "",
      where: o.where,
      online: online ? o.online : null,
    }).filter((l) => l !== ""),
  };
}

/** Le message de l'organisateur, échappé, sous son intitulé (ses retours à la ligne gardés). */
function organizerMessage(x: MailText, message?: string | null): MailBlock[] {
  const m = message?.trim();
  return m
    ? [
        {
          t: "notice",
          lead: x.t("refund.message"),
          html: "<br>" + esc(m).replace(/\r?\n/g, "<br>"),
        },
      ]
    : [];
}

/** Le pied des e-mails d'un événement : l'organisateur, son contact, la mention d'Evoly. */
const eventFooter = (
  x: MailText,
  organization: string,
  side: ReturnType<typeof buyerSide>,
) =>
  footer(x, "event", {
    organization,
    contact: side.contact,
    mention: side.mention,
  });

/* ---------- Retrouver mes billets ---------- */

/**
 * « Vos billets » retrouvés (modèle `order.lookup`, RG-POST-02) : un lien personnel par commande à venir, chez une
 * organisation. Pas d'événement dans l'en-tête : il peut y en avoir plusieurs.
 */
export function ticketsLookupEmail(o: {
  brand?: EmailBrand | null;
  locale: Locale;
  organizationName: string;
  orders: Array<{ eventTitle: string; when: string; url: string }>;
}): RenderedEmail {
  const x = textOf(o.locale);
  const side = buyerSide(o.brand, o.organizationName);
  const cta = x.t("lookup.cta");
  const blocks: MailBlock[] = [
    { t: "title", text: x.t("lookup.title") },
    { t: "p", html: x.h("lookup.intro") },
    ...(o.orders.length
      ? [
          {
            t: "orders",
            items: o.orders.map((r) => ({
              name: r.eventTitle,
              when: r.when,
              cta,
              href: r.url,
            })),
          } satisfies MailBlock,
        ]
      : []),
    { t: "small", html: x.h("lookup.ignore") },
  ];
  return renderEmail({
    lang: x.locale,
    subject: x.t("lookup.subject"),
    preheader: x.t("lookup.preheader"),
    brand: side.brand,
    blocks,
    footer: footer(x, "org", {
      organization: o.organizationName,
      contact: side.contact,
      mention: side.mention,
    }),
  });
}

/* ---------- Mon espace ---------- */

/**
 * Le lien de l'espace participant (modèle `participant.magic_link`, section 9.23), au thème d'Evoly : tous les billets
 * d'une adresse, quel que soit l'organisateur. Le lien entier est rappelé sous le bouton.
 */
export function participantLinkEmail(o: {
  locale: Locale;
  url: string;
  /** Durée de validité du lien, en minutes. */
  minutes?: number;
}): RenderedEmail {
  const x = textOf(o.locale);
  const minutes = o.minutes ?? 30;
  return renderEmail({
    lang: x.locale,
    subject: x.t("participant.subject"),
    preheader: x.t("participant.preheader", { minutes }),
    brand: { kind: "evoly" },
    blocks: [
      { t: "title", text: x.t("participant.title") },
      hello(x),
      { t: "p", html: x.h("participant.intro", { minutes }) },
      { t: "btn", label: x.t("participant.cta"), href: o.url },
      { t: "small", html: x.h("participant.ignore") },
      linkFallback(x, o.url),
    ],
    footer: footer(x, "evoly"),
  });
}

/* ---------- Paiement arrivé trop tard ---------- */

/**
 * `order.late_payment_refunded` (RG-BUY-02) : le paiement est arrivé après la fin de la réservation et les places
 * sont parties ; tout ce qui a été payé est rendu, frais de service compris (seule exception à RG-FEE-40).
 */
export function latePaymentRefundEmail(
  /* le lien d'un événement en ligne n'y figure jamais : les places sont parties */
  o: EventArgs & {
    brand?: EmailBrand | null;
    locale: Locale;
    organizationName: string;
    /** Le montant rendu, déjà mis en forme. */
    amount: string;
  },
): RenderedEmail {
  const x = textOf(o.locale);
  const side = buyerSide(o.brand, o.organizationName, o.eventColor);
  return renderEmail({
    lang: x.locale,
    subject: x.t("latePayment.subject", { event: o.eventTitle }),
    preheader: x.t("latePayment.preheader", { amount: o.amount }),
    brand: side.brand,
    image: o.image ?? null,
    event: eventOf(x, o, false),
    blocks: [
      { t: "title", text: x.t("latePayment.title") },
      { t: "p", html: x.h("latePayment.body", { amount: o.amount }) },
      { t: "p", html: x.h("latePayment.noAction") },
    ],
    footer: eventFooter(x, o.organizationName, side),
  });
}

/* ---------- Remboursements ---------- */

/**
 * Les e-mails de remboursement (section 9.14, modèles `refund.processed`, `refund.rejected`, `refund.cancelled`) :
 *
 * - `PROCESSED` : remboursement en cours, avec le montant rendu sous la référence de la commande ; billets gratuits
 *   (aucun montant) : billets annulés ; aucun billet (options seules) : options remboursées ;
 * - `REJECTED` : demande refusée, les billets restent valables, avec le message de l'organisateur ; `free` : la demande
 *   était l'annulation de places gratuites, l'e-mail ne parle pas de remboursement ;
 * - `CANCELLED` : événement annulé ; le prix des billets est rendu (RG-REF-07), jamais les frais de service
 *   (RG-FEE-40) : l'e-mail dit « le prix de vos billets » et donne ce montant, jamais « intégralement ».
 */
export function refundEmail(
  o: EventArgs & {
    brand?: EmailBrand | null;
    kind: "PROCESSED" | "REJECTED" | "CANCELLED";
    locale: Locale;
    organizationName: string;
    firstName: string;
    /** Le montant rendu, déjà mis en forme ; null : rien à rendre (billets gratuits). */
    amount: string | null;
    /** Le nombre de billets concernés. */
    count: number;
    /** Une commande gratuite : rien n'a été payé. */
    free?: boolean;
    message?: string | null;
    /** La référence de la commande (remboursement en cours). */
    reference?: string | null;
    /** Le lien vers les billets (demande refusée : ils restent valables). */
    url?: string | null;
  },
): RenderedEmail {
  const x = textOf(o.locale);
  const side = buyerSide(o.brand, o.organizationName, o.eventColor);
  const v = { event: o.eventTitle, amount: o.amount, count: o.count };
  const paid = !!o.amount;
  const message = organizerMessage(x, o.message);
  const base = {
    lang: x.locale,
    brand: side.brand,
    image: o.image ?? null,
    footer: eventFooter(x, o.organizationName, side),
  };
  if (o.kind === "PROCESSED") {
    /* Le remboursement : le montant sous la référence de la commande ; l'événement passe dans l'en-tête. */
    const k = paid ? "refund.processed." : "refund.voided.";
    return renderEmail({
      ...base,
      subject: x.t(k + "subject", v),
      preheader: x.t(k + "preheader", v),
      blocks: [
        { t: "title", text: x.t(k + "title", v) },
        hello(x, o.firstName),
        { t: "p", html: x.h(k + "body", v) },
        {
          t: "sum",
          ...(o.reference
            ? { key: x.t("refund.reference", { reference: o.reference }) }
            : {}),
          event: eventOf(x, o, false),
          rows: [],
          ...(o.amount
            ? {
                total: [x.t("refund.processed.total"), o.amount] as [
                  string,
                  string,
                ],
              }
            : {}),
        },
        ...message,
      ],
    });
  }
  if (o.kind === "REJECTED")
    return renderEmail({
      ...base,
      subject: x.t(
        o.free ? "refund.rejected.freeSubject" : "refund.rejected.subject",
        v,
      ),
      preheader: x.t("refund.rejected.preheader", v),
      event: eventOf(x, o, true),
      blocks: [
        {
          t: "title",
          text: x.t(
            o.free ? "refund.rejected.freeTitle" : "refund.rejected.title",
          ),
        },
        hello(x, o.firstName),
        {
          t: "p",
          html: x.h(
            o.free ? "refund.rejected.freeBody" : "refund.rejected.body",
            v,
          ),
        },
        ...message,
        ...(o.url
          ? [
              {
                t: "btn",
                label: x.t("refund.cta"),
                href: o.url,
              } satisfies MailBlock,
            ]
          : []),
      ],
    });
  return renderEmail({
    ...base,
    subject: x.t("refund.cancelled.subject", v),
    preheader: x.t(
      "refund.cancelled." + (paid ? "preheader" : "freePreheader"),
      v,
    ),
    event: eventOf(x, o, false),
    blocks: [
      { t: "title", text: x.t("refund.cancelled.title") },
      hello(x, o.firstName),
      {
        t: "p",
        html: x.h("refund.cancelled." + (paid ? "body" : "freeBody"), v),
      },
      ...message,
    ],
  });
}

/* ---------- Revente ---------- */

/**
 * Les e-mails au vendeur d'une revente (section 9.13, modèles `resale.sold`, `resale.cancelled`, `resale.expired`) :
 * place revendue et montant rendu (aucun montant : billet gratuit), annonce retirée par l'organisateur, revente
 * terminée sans preneur. Le billet restant valable dans les deux derniers, un bouton y mène.
 */
export function resaleSellerEmail(
  o: EventArgs & {
    brand?: EmailBrand | null;
    kind: "SOLD" | "CANCELLED" | "EXPIRED";
    locale: Locale;
    organizationName: string;
    firstName: string;
    /** Le montant rendu au vendeur, déjà mis en forme ; null : rien à rendre. */
    amount: string | null;
    /** Le lien vers les billets du vendeur (annonce retirée, revente terminée). */
    url?: string | null;
  },
): RenderedEmail {
  const x = textOf(o.locale);
  const side = buyerSide(o.brand, o.organizationName, o.eventColor);
  const sold = o.kind === "SOLD";
  const free = sold && !o.amount;
  const k = "resale." + o.kind.toLowerCase() + ".";
  const v = { event: o.eventTitle, amount: o.amount };
  return renderEmail({
    lang: x.locale,
    subject: x.t(k + "subject", v),
    preheader: x.t(k + (free ? "freePreheader" : "preheader"), v),
    brand: side.brand,
    image: o.image ?? null,
    event: eventOf(x, o, !sold),
    blocks: [
      { t: "title", text: x.t(k + "title") },
      hello(x, o.firstName),
      { t: "p", html: x.h(k + (free ? "freeBody" : "body"), v) },
      ...(!sold && o.url
        ? [
            {
              t: "btn",
              label: x.t("resale.cta"),
              href: o.url,
            } satisfies MailBlock,
          ]
        : []),
    ],
    footer: eventFooter(x, o.organizationName, side),
  });
}

/* ---------- Place changée ---------- */

/**
 * `seating.seat_changed` (section 9.9) : l'organisateur a déplacé un billet sur le plan de salle ; la nouvelle place,
 * l'ancienne dessous, et le lien vers le billet mis à jour.
 */
export function seatChangedEmail(
  o: EventArgs & {
    brand?: EmailBrand | null;
    locale: Locale;
    organizationName: string;
    firstName: string;
    /** L'ancienne et la nouvelle place, déjà nommées (`seatName`). */
    from: string;
    to: string;
    url: string;
  },
): RenderedEmail {
  const x = textOf(o.locale);
  const side = buyerSide(o.brand, o.organizationName, o.eventColor);
  const v = { event: o.eventTitle, from: o.from, to: o.to };
  return renderEmail({
    lang: x.locale,
    subject: x.t("seat.subject", v),
    preheader: x.t("seat.preheader", v),
    brand: side.brand,
    image: o.image ?? null,
    event: eventOf(x, o, true),
    blocks: [
      { t: "title", text: x.t("seat.title") },
      hello(x, o.firstName),
      { t: "p", html: x.h("seat.body") },
      {
        t: "facts",
        rows: [[x.t("seat.label"), esc(o.to), x.h("seat.was", v)]],
      },
      { t: "btn", label: x.t("seat.cta"), href: o.url },
    ],
    footer: eventFooter(x, o.organizationName, side),
  });
}

/* ---------- Date, horaire ou lieu changés ---------- */

/** Une ligne de l'e-mail : ce qui est annoncé, et ce que c'était. */
interface ChangeRow {
  label: "date" | "time" | "end" | "place";
  now: string;
  was: ["date" | "time" | "place", string] | ["online"] | null;
}

/** Un changement tel que l'e-mail le dit, dans la langue de l'acheteur. */
export interface ChangeFacts {
  what:
    | "date"
    | "time"
    | "dateEnd"
    | "timeEnd"
    | "place"
    | "datePlace"
    | "timePlace";
  /** Le nouveau rendez-vous, ou la nouvelle fin, pour l'aperçu dans la boîte de réception. */
  now: string;
  rows: ChangeRow[];
}

/** RG-EVT-05 : les anciennes et les nouvelles valeurs d'un changement, l'heure toujours à la pendule de l'événement. */
export function changeFacts(
  before: EventWhenWhere,
  after: EventWhenWhere,
  change: EventChange,
  locale: Locale,
): ChangeFacts {
  const x = textOf(locale);
  // en ligne, l'heure d'un autre fuseau se dit avec lui
  const zones =
    before.timezone !== after.timezone &&
    [before, after].every((e) => e.locationType === "ONLINE");
  const zone = (e: EventWhenWhere, d: Date) =>
    zones ? ` (${timeZoneLabel(d, e.timezone, x.locale)})` : "";
  const day = (e: EventWhenWhere, d: Date) =>
    formatLongDay(d, e.timezone, x.locale);
  const time = (e: EventWhenWhere, d: Date) =>
    formatTime(d, e.timezone, x.locale) + zone(e, d);
  /** Un moment et son ancienne valeur : l'heure seule quand le jour n'a pas bougé. */
  const moment = (from: Date, to: Date, dated: boolean) => ({
    now: dated
      ? formatEventWhen(to, after.timezone, x.locale) + zone(after, to)
      : time(after, to),
    was: (dated && day(before, from) !== day(after, to)
      ? ["date", `${day(before, from)}, ${time(before, from)}`]
      : ["time", time(before, from)]) as ChangeRow["was"],
  });
  const rows: ChangeRow[] = [];
  if (change.start)
    rows.push({
      label: change.start,
      ...moment(before.startsAt, after.startsAt, true),
    });
  if (change.end && before.endsAt && after.endsAt)
    rows.push({
      label: "end",
      ...moment(
        before.endsAt,
        after.endsAt,
        change.end === "date" || lastsDays(after),
      ),
    });
  if (change.place) {
    const was = venueOf(before, x);
    rows.push({
      label: "place",
      now: venueOf(after, x).text,
      was: was.room
        ? ["place", was.text]
        : before.locationType === "ONLINE"
          ? ["online"]
          : null,
    });
  }
  // la fin seule : l'heure du début n'a pas bougé, ni l'objet ni le titre ne la mettent en avant
  if (change.end && !change.start && !change.place)
    return { what: `${change.end}End`, now: rows[0]!.now, rows };
  const when =
    change.start === "date" || change.end === "date"
      ? "date"
      : change.start || change.end
        ? "time"
        : null;
  return {
    what: !when ? "place" : change.place ? `${when}Place` : when,
    now: [
      when
        ? formatEventWhen(after.startsAt, after.timezone, x.locale) +
          zone(after, after.startsAt)
        : null,
      change.place ? venueOf(after, x).text : null,
    ]
      .filter(Boolean)
      .join(", "),
    rows,
  };
}

/** Le lieu d'un événement en une ligne : la salle, « En ligne », ou les deux. */
function venueOf(e: EventWhenWhere, x: MailText) {
  const room = e.locationType === "ONLINE" ? "" : venueFull(e);
  return {
    room,
    text:
      room && e.locationType === "HYBRID"
        ? x.t("change.hybrid", { place: room })
        : room || x.t("change.online"),
  };
}

/**
 * `event.changed` (RG-EVT-05) : la date, l'horaire ou le lieu d'un événement a changé. Le nouveau rendez-vous, l'ancien
 * dessous, les billets qui restent valables, et jusqu'à quand les rendre.
 */
export function eventChangedEmail(
  o: EventArgs & {
    brand?: EmailBrand | null;
    locale: Locale;
    organizationName: string;
    firstName: string;
    facts: ChangeFacts;
    /** Billets valables de la commande. */
    count: number;
    /** RG-REF-12 : une commande gratuite s'annule, elle ne se rembourse pas. */
    free: boolean;
    /** Le jour et l'heure où la demande n'est plus acceptée d'office, déjà mis en forme ; rien s'il n'y a rien à rendre. */
    until: { day: string; time: string } | null;
    url: string;
  },
): RenderedEmail {
  const x = textOf(o.locale);
  const side = buyerSide(o.brand, o.organizationName, o.eventColor);
  const { what, now } = o.facts;
  const v = { event: o.eventTitle, what, now, count: o.count };
  return renderEmail({
    lang: x.locale,
    subject: x.t("change.subject", v),
    preheader: x.t("change.preheader", v),
    brand: side.brand,
    image: o.image ?? null,
    event: eventOf(x, o, true),
    blocks: [
      { t: "title", text: x.t("change.title", v) },
      hello(x, o.firstName),
      { t: "p", html: x.h("change.body", v) },
      {
        t: "facts",
        rows: o.facts.rows.map((r) => [
          x.t(`change.label.${r.label}`),
          esc(r.now),
          r.was ? x.h(`change.was.${r.was[0]}`, { from: r.was[1] }) : undefined,
        ]),
      },
      ...(o.until
        ? [
            {
              t: "p",
              html: x.h(o.free ? "change.cancel" : "change.refund", {
                ...v,
                ...o.until,
              }),
            } satisfies MailBlock,
          ]
        : []),
      { t: "btn", label: x.t("change.cta"), href: o.url },
    ],
    footer: eventFooter(x, o.organizationName, side),
  });
}
