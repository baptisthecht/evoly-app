import "server-only";
import { renderEventBlock } from "./email/eventBlock";
import { createHash } from "node:crypto";
import { notifyNewOrder, notifySalesMilestone } from "./notifications";
import { qualifyReferral } from "./referrals";
import { effectiveEnd, optionLineName, vatIncluded } from "@evoly/core";
import { env } from "@/lib/env";
import { pick, toLocale } from "@evoly/i18n";
import {
  formatDate,
  formatDateTime,
  formatMoney,
  type Locale,
} from "@evoly/i18n";
import { db } from "@/lib/db";
import {
  finalizeOrder,
  orderAccessToken,
  refundBlockedCardPayment,
  refundUnfulfilledPayment,
  type FinalizeOutcome,
} from "./checkout";
import { sendEmail } from "./email/send";
import { orderConfirmationEmail, ticketsLookupEmail } from "./email/templates";
import { eventIcs } from "./calendar";
import { settleResale } from "./resale";
import { buildTicketsPdf } from "./ticketsPdf";
import { emailBrandFor, logoBytes } from "./email/brand";
import { organizationPublicUrl } from "./urls";
import { safeError } from "@/lib/redact";
import { markWaitlistPurchased } from "./waitlist";
import { flagIfNameMatches } from "./blockedBuyers";
import { createBytesCache } from "@/lib/bytesCache";
import { themeForEvent } from "./brand";
import { inkOn } from "@evoly/ui";
import {
  captureFunnelEvent,
  organizationCreator,
  productAnalyticsEnabled,
} from "./productAnalytics";

export function ticketsUrl(
  org: { subdomain: string | null; slug: string },
  orderId: string,
  version: number,
): string {
  return `${organizationPublicUrl(org.subdomain ?? org.slug)}/billets/${orderAccessToken(orderId, version)}`;
}

/** E-mail de confirmation avec le lien magique vers les billets (section 9.12). */
export async function sendOrderConfirmation(
  orderId: string,
  template = "order.confirmation",
): Promise<void> {
  const order = await db.order.findUniqueOrThrow({
    where: { id: orderId },
    include: {
      event: true,
      organization: { select: { name: true, subdomain: true, slug: true } },
      items: { include: { ticketType: { select: { name: true } } } },
      options: {
        include: { option: { select: { name: true } } },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      },
      tickets: {
        include: {
          ticketType: { select: { name: true } },
          seat: { select: { label: true, row: { select: { name: true } } } },
        },
        orderBy: [{ ticketTypeId: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      },
    },
  });
  const locale = toLocale(order.buyerLocale); // e-mail dans la langue de l'acheteur (7 langues)
  const e = order.event;
  const where =
    e.locationType === "ONLINE"
      ? null
      : [
          e.locationName,
          e.addressLine1,
          [e.postalCode, e.city].filter(Boolean).join(" "),
        ]
          .filter(Boolean)
          .join(", ");
  const brand = await emailBrandFor(order.organizationId);
  const email = orderConfirmationEmail({
    brand,
    custom: renderEventBlock(e.ticketEmailContent, {
      firstName: order.buyerFirstName,
      brand,
    }),
    locale,
    organizationName: order.organization.name,
    eventTitle: e.title,
    when: formatDateTime(e.startsAt, e.timezone, locale),
    where,
    online: e.locationType !== "PHYSICAL" ? e.onlineUrl : null,
    // options et consommations prépayées listées avec les billets (section 9.29)
    lines: [
      ...order.items.map((i) => ({
        name: i.ticketType.name,
        quantity: i.quantity,
      })),
      ...order.options.map((o) => ({
        name: optionLineName(o.option.name, o.variantLabel),
        quantity: o.quantity,
      })),
    ],
    // total payé par l'acheteur, frais de service compris (RG-FEE-23)
    total:
      order.totalMinor === 0
        ? null
        : formatMoney(
            order.totalMinor + order.serviceFeeMinor,
            order.currency,
            locale,
          ),
    serviceFee: serviceFeeReceipt(order, locale),
    reference: order.reference,
    url: ticketsUrl(order.organization, order.id, order.accessTokenVersion),
    firstName: order.buyerFirstName,
    // RG-REF-11 : la règle de remboursement affichée avant l'achat, rappelée (commandes payantes)
    refund:
      order.totalMinor > 0
        ? {
            policy: e.refundPolicy,
            deadline: e.refundDeadlineAt
              ? formatDate(e.refundDeadlineAt, e.timezone, locale)
              : null,
            feeMode: order.refundFeeMode,
          }
        : null,
  });
  const pdf = await ticketsPdfFor(order, locale);
  const ics = eventIcs(e, `${e.id}-${order.id}`);
  await sendEmail({
    ...email,
    to: order.buyerEmail,
    template,
    category: "TRANSACTIONAL",
    organizationId: order.organizationId,
    orderId: order.id,
    locale, // langue de l'acheteur, enregistrée avec l'e-mail
    fromName: brand.fromName,
    replyTo: brand.replyTo,
    attachments: [
      {
        filename: `billets-${order.reference}.pdf`,
        content: Buffer.from(pdf),
        contentType: "application/pdf",
      },
      {
        filename: `${e.slug}.ics`,
        content: Buffer.from(ics, "utf8"),
        contentType: "text/calendar; charset=utf-8",
      },
    ],
  });
}

/** Page de retrait des options achetées sans billet (RG-OPT-03). */
const OPTIONS_PASS: Record<Locale, string> = {
  fr: "Retrait des options",
  en: "Add-ons pickup",
  nl: "Afhalen van opties",
  de: "Abholung der Optionen",
  es: "Recogida de opciones",
  it: "Ritiro delle opzioni",
  pt: "Levantamento das opções",
};

const PDF_LABELS = {
  fr: {
    ticket: (i: number, n: number) => `Billet ${i} sur ${n}`,
    holder: "Titulaire",
    reference: "Commande",
    entrance:
      "Présentez ce billet à l’entrée, imprimé ou sur votre téléphone. Chaque QR code n’est accepté qu’une fois : ne le partagez pas.",
    poweredBy: "Billetterie Evoly",
  },
  en: {
    ticket: (i: number, n: number) => `Ticket ${i} of ${n}`,
    holder: "Holder",
    reference: "Order",
    entrance:
      "Show this ticket at the entrance, printed or on your phone. Each QR code is accepted only once: don’t share it.",
    poweredBy: "Evoly ticketing",
  },
  es: {
    ticket: (i: number, n: number) => `Entrada ${i} de ${n}`,
    holder: "Titular",
    reference: "Pedido",
    entrance:
      "Presenta esta entrada en el acceso, impresa o en tu móvil. Cada código QR solo se acepta una vez: no lo compartas.",
    poweredBy: "Venta de entradas Evoly",
  },
  de: {
    ticket: (i: number, n: number) => `Ticket ${i} von ${n}`,
    holder: "Inhaber",
    reference: "Bestellung",
    entrance:
      "Zeigen Sie dieses Ticket am Eingang vor, ausgedruckt oder auf dem Handy. Jeder QR-Code wird nur einmal akzeptiert: Geben Sie ihn nicht weiter.",
    poweredBy: "Ticketing von Evoly",
  },
  it: {
    ticket: (i: number, n: number) => `Biglietto ${i} di ${n}`,
    holder: "Titolare",
    reference: "Ordine",
    entrance:
      "Mostra questo biglietto all’ingresso, stampato o sul telefono. Ogni codice QR viene accettato una sola volta: non condividerlo.",
    poweredBy: "Biglietteria Evoly",
  },
  pt: {
    ticket: (i: number, n: number) => `Bilhete ${i} de ${n}`,
    holder: "Titular",
    reference: "Encomenda",
    entrance:
      "Apresente este bilhete à entrada, impresso ou no telemóvel. Cada código QR só é aceite uma vez: não o partilhe.",
    poweredBy: "Bilheteira Evoly",
  },
  nl: {
    ticket: (i: number, n: number) => `Ticket ${i} van ${n}`,
    holder: "Houder",
    reference: "Bestelling",
    entrance:
      "Toon dit ticket aan de ingang, afgedrukt of op je telefoon. Elke QR-code wordt maar één keer aanvaard: deel hem niet.",
    poweredBy: "Ticketverkoop door Evoly",
  },
} as const;

/** PDF des billets d'une commande payée (une page par billet). */
export async function ticketsPdfFor(
  order: {
    reference: string;
    /** Style propre à l'événement (Pro) appliqué aux billets. */
    eventId?: string;
    organizationId?: string;
    organization: { name: string };
    event: {
      title: string;
      startsAt: Date;
      timezone: string;
      locationType: string;
      locationName: string | null;
      addressLine1: string | null;
      postalCode: string | null;
      city: string | null;
    };
    tickets: Array<{
      code: string;
      shortCode: string;
      holderFirstName: string | null;
      holderLastName: string | null;
      ticketType: { name: string };
      status?: string;
      voidReason?: string | null;
      seat?: { label: string; row: { name: string } } | null;
    }>;
    // options achetées sans billet : leur QR code de retrait (RG-OPT-03)
    optionsCode?: string | null;
    optionsShortCode?: string | null;
    buyerFirstName?: string | null;
    buyerLastName?: string | null;
    options?: Array<{
      quantity: number;
      variantLabel?: string | null;
      option: { name: string };
    }>;
  },
  locale: Locale,
): Promise<Uint8Array> {
  const e = order.event;
  const brand = order.organizationId
    ? await emailBrandFor(order.organizationId)
    : null;
  // style des billets (Pro) : celui de l'événement, réglage par réglage, sinon celui de la marque
  const theme =
    brand && order.organizationId
      ? themeForEvent(
          await db.organizationBrand.findUnique({
            where: { organizationId: order.organizationId },
            select: { primaryColor: true, headingFont: true, bodyFont: true },
          }),
          order.eventId
            ? await db.event.findUnique({
                where: { id: order.eventId },
                select: {
                  primaryColor: true,
                  headingFont: true,
                  bodyFont: true,
                },
              })
            : null,
        )
      : null;
  const primary = theme?.primaryColor ?? brand?.primary ?? null;
  const input: Parameters<typeof buildTicketsPdf>[0] = {
    brand: brand
      ? {
          primary,
          primaryInk: primary ? inkOn(primary) : brand.primaryInk,
          logo: await logoBytes(brand.logoUrl),
          showPoweredBy: brand.showPoweredBy,
        }
      : undefined,
    fonts: theme
      ? { heading: theme.headingFont, body: theme.bodyFont }
      : undefined,
    organizationName: order.organization.name,
    eventTitle: e.title,
    when: formatDateTime(e.startsAt, e.timezone, locale),
    where:
      e.locationType === "ONLINE"
        ? null
        : [
            e.locationName,
            e.addressLine1,
            [e.postalCode, e.city].filter(Boolean).join(" "),
          ]
            .filter(Boolean)
            .join(", "),
    reference: order.reference,
    tickets: order.tickets
      .map((t) => ({
        code: t.code,
        shortCode: t.shortCode,
        typeName: t.seat
          ? `${t.ticketType.name} · ${locale === "en" ? "Row" : "Rang"} ${t.seat.row.name} · ${locale === "en" ? "Seat" : "Place"} ${t.seat.label}`
          : t.ticketType.name,
        holder: t.holderFirstName
          ? `${t.holderFirstName} ${t.holderLastName ?? ""}`.trim()
          : null,
        invalidLabel:
          t.status && !["VALID", "CHECKED_IN"].includes(t.status)
            ? invalidTicketLabel(t.voidReason ?? t.status, locale)
            : null,
      }))
      .concat(
        order.optionsCode
          ? [
              {
                code: order.optionsCode,
                shortCode: order.optionsShortCode ?? "",
                typeName: [
                  OPTIONS_PASS[locale],
                  (order.options ?? [])
                    .map(
                      (o) =>
                        `${o.quantity} × ${optionLineName(o.option.name, o.variantLabel)}`,
                    )
                    .join(", "),
                ]
                  .filter(Boolean)
                  .join(" · "),
                holder:
                  [order.buyerFirstName, order.buyerLastName]
                    .filter(Boolean)
                    .join(" ") || null,
                invalidLabel: null,
              },
            ]
          : [],
      ),
    labels: pick(PDF_LABELS, locale),
  };
  // RG-FILE-02 : PDF gardé en mémoire, indexé par l'empreinte de tout ce qui le compose (marque, logo, événement,
  // billets, langue) : un billet revendu, un titulaire changé ou un événement déplacé donnent un nouveau PDF
  const logoHash = input.brand?.logo
    ? createHash("sha256").update(input.brand.logo.bytes).digest("hex")
    : null;
  const key = createHash("sha256")
    .update(
      JSON.stringify({
        ...input,
        brand: input.brand ? { ...input.brand, logo: logoHash } : null,
        labels: locale,
      }),
    )
    .digest("hex");
  const hit = pdfCache.get(key);
  if (hit) return hit;
  const bytes = await buildTicketsPdf(input);
  pdfCache.set(key, bytes);
  return bytes;
}

const pdfCache = createBytesCache(64 * 1024 * 1024);
/** Tests : réussites et échecs du cache des PDF. */
export const pdfCacheStats = pdfCache.stats;

/** RG-POST-02 : nouveaux liens pour les commandes à venir d'une adresse, chez une organisation. Rien si aucune. */
export async function sendTicketsLookup(
  organizationId: string,
  email: string,
  locale: Locale,
): Promise<void> {
  const now = new Date();
  const orders = await db.order.findMany({
    where: {
      organizationId,
      buyerEmail: email.trim().toLowerCase(),
      status: { in: ["PAID", "PARTIALLY_REFUNDED"] },
    },
    include: {
      event: {
        select: { title: true, startsAt: true, endsAt: true, timezone: true },
      },
      organization: { select: { name: true, subdomain: true, slug: true } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 20,
  });
  const upcoming = orders.filter(
    (o) => effectiveEnd(o.event.startsAt, o.event.endsAt) >= now,
  );
  if (upcoming.length === 0) return;
  const first = upcoming[0]!;
  const brand = await emailBrandFor(organizationId);
  const mail = ticketsLookupEmail({
    brand,
    locale,
    organizationName: first.organization.name,
    orders: upcoming.map((o) => ({
      eventTitle: o.event.title,
      when: formatDateTime(o.event.startsAt, o.event.timezone, locale),
      url: ticketsUrl(o.organization, o.id, o.accessTokenVersion),
    })),
  });
  await sendEmail({
    locale,
    ...mail,
    to: first.buyerEmail,
    template: "order.lookup",
    category: "TRANSACTIONAL",
    organizationId,
    fromName: brand.fromName,
    replyTo: brand.replyTo,
  });
}

/** Validation, puis effets de bord hors transaction : e-mail, ou remboursement d'un paiement non honoré. */
/** Après la validation : e-mail de confirmation, puis règlement du vendeur s'il s'agit d'une revente. */
export async function afterOrderPaid(orderId: string): Promise<void> {
  await sendOrderConfirmation(orderId).catch((err) =>
    console.error("confirmation non envoyée", orderId, safeError(err)),
  );
  await settleResale(orderId).catch((err) =>
    console.error("revente à régler", orderId, safeError(err)),
  );
  await markWaitlistPurchased(orderId).catch((err) =>
    console.error("liste d'attente", orderId, safeError(err)),
  );
  // section 9.20 : nouvelle commande (hors revente, signalée à part) et paliers de jauge
  const o = await db.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      reference: true,
      source: true,
      totalMinor: true,
      organizationId: true,
      eventId: true,
      event: { select: { title: true } },
      _count: { select: { tickets: true } },
    },
  });
  // RG-BLK-03 : commande au nom d'une personne bloquée (achat ou revente) : elle passe, signalée à l'organisation
  if (o && (o.source === "ONLINE" || o.source === "RESALE"))
    await flagIfNameMatches(orderId).catch((err) =>
      console.error("personne bloquée", orderId, safeError(err)),
    );
  // parcours de l'organisateur : sa première commande payée (même règle que l'acquisition, toutes sources)
  if (o && productAnalyticsEnabled()) {
    const paid = await db.order.findMany({
      where: {
        organizationId: o.organizationId,
        status: { in: ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] },
      },
      select: { id: true },
      take: 2,
    });
    if (paid.length === 1)
      captureFunnelEvent(
        "first_ticket_sold",
        await organizationCreator(o.organizationId),
        {
          organization_id: o.organizationId,
          event_id: o.eventId,
          amount_minor: o.totalMinor,
          source: o.source,
        },
      );
  }
  if (o && o.source === "ONLINE") {
    // billets offerts et reventes : pas de notification de vente
    await notifyNewOrder(o.organizationId, {
      id: o.id,
      reference: o.reference,
      eventTitle: o.event.title,
      tickets: o._count.tickets,
    });
    if (o.totalMinor > 0)
      await qualifyReferral(o.organizationId).catch((err) =>
        console.error(
          "parrainage",
          err instanceof Error ? err.message : "erreur",
        ),
      );
    await notifySalesMilestone(o.eventId);
  }
}

export async function completeOrder(
  orderId: string,
  payment?: Parameters<typeof finalizeOrder>[1],
): Promise<FinalizeOutcome> {
  // RG-BLK-02 : l'empreinte de la carte n'est connue qu'au paiement : carte bloquée, paiement remboursé, commande non
  // validée
  if (
    payment?.molliePaymentId &&
    (await refundBlockedCardPayment(orderId, {
      cardFingerprint: payment.cardFingerprint ?? null,
    }))
  )
    return "IGNORED";
  const outcome = await finalizeOrder(orderId, payment);
  if (outcome === "PAID") await afterOrderPaid(orderId);
  if (outcome === "REFUND_REQUIRED")
    await refundUnfulfilledPayment(orderId).catch((err) =>
      console.error("remboursement à reprendre", orderId, safeError(err)),
    );
  return outcome;
}

export async function getBuyerOrder(orderId: string) {
  return db.order.findUniqueOrThrow({
    where: { id: orderId },
    include: {
      event: true,
      organization: { select: { subdomain: true, slug: true } },
      items: {
        include: {
          ticketType: { select: { name: true } },
          priceTier: { select: { name: true } },
        },
      },
      options: {
        include: { option: { select: { name: true } } },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      },
      tickets: {
        include: {
          ticketType: { select: { name: true } },
          seat: { select: { label: true, row: { select: { name: true } } } },
        },
        orderBy: [{ ticketTypeId: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      },
    },
  });
}

const INVALID_TICKET = {
  fr: {
    RESOLD: "BILLET REVENDU · NON VALABLE",
    REFUNDED: "BILLET REMBOURSÉ · NON VALABLE",
    EVENT_CANCELLED: "ÉVÉNEMENT ANNULÉ · NON VALABLE",
    other: "BILLET NON VALABLE",
  },
  en: {
    RESOLD: "TICKET RESOLD · NOT VALID",
    REFUNDED: "TICKET REFUNDED · NOT VALID",
    EVENT_CANCELLED: "EVENT CANCELLED · NOT VALID",
    other: "TICKET NOT VALID",
  },
  es: {
    RESOLD: "ENTRADA REVENDIDA · NO VÁLIDA",
    REFUNDED: "ENTRADA REEMBOLSADA · NO VÁLIDA",
    EVENT_CANCELLED: "EVENTO CANCELADO · NO VÁLIDA",
    other: "ENTRADA NO VÁLIDA",
  },
  de: {
    RESOLD: "TICKET WEITERVERKAUFT · UNGÜLTIG",
    REFUNDED: "TICKET ERSTATTET · UNGÜLTIG",
    EVENT_CANCELLED: "VERANSTALTUNG ABGESAGT · UNGÜLTIG",
    other: "TICKET UNGÜLTIG",
  },
  it: {
    RESOLD: "BIGLIETTO RIVENDUTO · NON VALIDO",
    REFUNDED: "BIGLIETTO RIMBORSATO · NON VALIDO",
    EVENT_CANCELLED: "EVENTO ANNULLATO · NON VALIDO",
    other: "BIGLIETTO NON VALIDO",
  },
  pt: {
    RESOLD: "BILHETE REVENDIDO · NÃO VÁLIDO",
    REFUNDED: "BILHETE REEMBOLSADO · NÃO VÁLIDO",
    EVENT_CANCELLED: "EVENTO CANCELADO · NÃO VÁLIDO",
    other: "BILHETE NÃO VÁLIDO",
  },
  nl: {
    RESOLD: "TICKET DOORVERKOCHT · NIET GELDIG",
    REFUNDED: "TICKET TERUGBETAALD · NIET GELDIG",
    EVENT_CANCELLED: "EVENEMENT GEANNULEERD · NIET GELDIG",
    other: "TICKET NIET GELDIG",
  },
};

/** Mention d'un billet qui n'est plus valable, dans le PDF (section 9.12). */
function invalidTicketLabel(reason: string, locale: string): string {
  const c: Record<string, string> = pick(INVALID_TICKET, locale);
  return c[reason] ?? c.other!;
}

/**
 * RG-FEE-23 : détail des frais de service d'une commande pour l'acheteur (e-mail, page de la commande) : prix des
 * billets, frais, TVA comprise, et Evoly comme vendeur des frais. Null sans frais de service.
 */
export function serviceFeeReceipt(
  order: {
    totalMinor: number;
    serviceFeeMinor: number;
    serviceFeeVatBps: number;
    currency: string;
  },
  locale: Locale,
) {
  if (order.serviceFeeMinor <= 0) return null;
  const e = env();
  const vatMinor = vatIncluded(order.serviceFeeMinor, order.serviceFeeVatBps);
  return {
    tickets: formatMoney(order.totalMinor, order.currency, locale),
    fee: formatMoney(order.serviceFeeMinor, order.currency, locale),
    seller: [e.EVOLY_LEGAL_NAME, e.EVOLY_LEGAL_ADDRESS, e.EVOLY_VAT_NUMBER]
      .filter(Boolean)
      .join(", "),
    vat: vatMinor > 0 ? formatMoney(vatMinor, order.currency, locale) : null,
    rate:
      vatMinor > 0
        ? `${(order.serviceFeeVatBps / 100).toLocaleString(locale)} %`
        : null,
  };
}
