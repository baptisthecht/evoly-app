import "server-only";
import { createHash } from "node:crypto";
import { notifyNewOrder, notifySalesMilestone } from "./notifications";
import { qualifyReferral } from "./referrals";
import { effectiveEnd, optionLineName, vatIncluded } from "@evoly/core";
import { env } from "@/lib/env";
import { toLocale } from "@evoly/i18n";
import {
  formatDate,
  formatDateTime,
  formatEventWhen,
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
import { orderConfirmationEmail } from "./email/templates";
import { ticketsLookupEmail } from "./email/afterSaleMails";
import { eventIcs } from "./calendar";
import { settleResale } from "./resale";
import { buildTicketsPdf, type TicketsPdfInput } from "./ticketsPdf";
import { ticketColors } from "./ticketDesign/colors";
import type { RefundPolicy } from "./ticketDesign/copy";
import {
  holderName,
  initialOf,
  priceText,
  refundText,
  venueAddress,
  venueShort,
  voidReasonOf,
  type Venue,
} from "./ticketDesign/model";
import { logoPlacement, walletBrandInput } from "./wallet/identity";
import { logoPixels, pdfLogo } from "./wallet/images";
import { brandImageBytes, emailBrandFor } from "./email/brand";
import { eventImage } from "./email/cover";
import { organizationPublicUrl } from "./urls";
import { safeError } from "@/lib/redact";
import { markWaitlistPurchased } from "./waitlist";
import { flagIfNameMatches } from "./blockedBuyers";
import { createBytesCache } from "@/lib/bytesCache";
import {
  captureFunnelEvent,
  organizationCreator,
  productAnalyticsEnabled,
} from "./productAnalytics";

/** Formats de la photo d'un événement, en haut du billet PDF. */
const PHOTO_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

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
  const brand = await emailBrandFor(order.organizationId, e.id);
  const email = orderConfirmationEmail({
    brand,
    custom: e.ticketEmailContent,
    locale,
    organizationName: order.organization.name,
    eventTitle: e.title,
    eventColor: e.accentColor ?? e.primaryColor,
    image: eventImage(e),
    when: formatEventWhen(e.startsAt, e.timezone, locale),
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
    ticketCount: order.items.reduce((n, i) => n + i.quantity, 0),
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

/** PDF des billets d'une commande : une page par billet, et la page de retrait des options achetées sans billet. */
export async function ticketsPdfFor(
  order: {
    reference: string;
    currency: string;
    /** Style propre à l'événement appliqué aux billets. */
    eventId?: string;
    organizationId?: string;
    organization: { name: string };
    event: Venue & {
      title: string;
      startsAt: Date;
      timezone: string;
      doorsOpenAt?: Date | null;
      refundPolicy?: RefundPolicy;
      refundDeadlineAt?: Date | null;
    };
    tickets: Array<{
      code: string;
      shortCode: string;
      holderFirstName: string | null;
      holderLastName: string | null;
      ticketType: { name: string };
      /** Prix payé pour le billet, sans frais de service. */
      faceValueMinor: number;
      tableLabel?: string | null;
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
  const b = order.organizationId
    ? await walletBrandInput(order.organizationId, order.eventId ?? null)
    : null;
  const name = b?.name ?? order.organization.name;
  const color = b?.primary ?? null;
  const accent = b?.accent ?? null;
  // le logo de la marque, sur sa pastille blanche, à même la couleur (logo blanc) ou en pastille lui-même (logo
  // opaque) ; illisible : l'initiale
  const logoFile = b?.logoUrl ? await pdfLogo(b.logoUrl) : null;
  const placement =
    logoFile && b?.logoUrl
      ? await logoPixels(b.logoUrl).then((px) =>
          px ? logoPlacement(px, ticketColors(color, accent).from) : null,
        )
      : null;
  const nb = "\u00a0";
  const input: TicketsPdfInput = {
    locale,
    brand: {
      name,
      color,
      accent,
      logo: logoFile && placement ? { ...logoFile, ...placement } : null,
      initial: initialOf(name),
      // aucune marque réglée : le thème d'Evoly et son anneau dans la pastille (RG-BRD-03)
      evoly: !b?.custom,
      headingFont: b?.headingFont ?? null,
      photo: b?.photo
        ? ((await brandImageBytes(b.photo, PHOTO_TYPES))?.bytes ?? null)
        : null,
      poweredBy: b?.poweredBy ?? true,
      contact: b?.contact ?? null,
    },
    event: {
      title: e.title,
      startsAt: e.startsAt,
      timezone: e.timezone,
      doorsOpenAt: e.doorsOpenAt ?? null,
      venue: venueShort(e),
      address: venueAddress(e),
      refund: e.refundPolicy
        ? refundText(
            e.refundPolicy,
            e.refundDeadlineAt ?? null,
            e.timezone,
            locale,
          )
        : null,
    },
    reference: order.reference,
    pages: [
      ...order.tickets.map((t, i, all) => ({
        kind: "ticket" as const,
        code: t.code,
        shortCode: t.shortCode,
        type: `${t.ticketType.name} · ${priceText(t.faceValueMinor, order.currency, locale)}`,
        free: t.faceValueMinor === 0,
        holder: holderName(t.holderFirstName, t.holderLastName),
        seat: t.seat ? { row: t.seat.row.name, label: t.seat.label } : null,
        table: t.tableLabel ?? null,
        void: voidReasonOf(t.status, t.voidReason),
        index: [i + 1, all.length] as [number, number],
      })),
      ...(order.optionsCode
        ? [
            {
              kind: "options" as const,
              code: order.optionsCode,
              shortCode: order.optionsShortCode ?? "",
              options: (order.options ?? [])
                .map(
                  (o) =>
                    `${o.quantity}${nb}× ${optionLineName(o.option.name, o.variantLabel)}`,
                )
                .join(", "),
              holder: holderName(order.buyerFirstName, order.buyerLastName),
            },
          ]
        : []),
    ],
  };
  // RG-FILE-02 : PDF gardé en mémoire, indexé par l'empreinte de tout ce qui le compose (marque, logo, photo,
  // événement, billets, langue) : un billet revendu, un titulaire changé ou un événement déplacé donnent un nouveau PDF
  const key = createHash("sha256")
    .update(
      JSON.stringify({
        ...input,
        brand: {
          ...input.brand,
          photo: input.brand.photo
            ? createHash("sha256").update(input.brand.photo).digest("hex")
            : null,
          logo: input.brand.logo
            ? {
                ...input.brand.logo,
                png: createHash("sha256")
                  .update(input.brand.logo.png)
                  .digest("hex"),
              }
            : null,
        },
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
      when: formatEventWhen(o.event.startsAt, o.event.timezone, locale),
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
