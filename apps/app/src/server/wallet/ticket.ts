import "server-only";
import { createHash } from "node:crypto";
import { effectiveEnd } from "@evoly/core";
import { toLocale, type Locale } from "@evoly/i18n";
import { db } from "@/lib/db";
import { findOrderIdByToken } from "../checkout";
import type { VoidReason } from "../ticketDesign/copy";
import {
  holderName,
  refundText,
  voidReasonOf,
  type Seat,
  type Venue,
} from "../ticketDesign/model";
import { walletIdentityFor, type WalletIdentity } from "./identity";

export interface WalletTicket {
  ticketId: string;
  code: string;
  shortCode: string;
  typeName: string;
  /** Prix payé pour le billet, sans frais de service ; 0 : gratuit. */
  priceMinor: number;
  currency: string;
  holder: string | null;
  seat: Seat | null;
  table: string | null;
  reference: string;
  eventId: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  doorsOpenAt: Date | null;
  timezone: string;
  venue: Venue & { country: string | null };
  /** Conditions de remboursement de l'événement, comme sa page les annonce. */
  refund: string | null;
  organizationId: string;
  locale: Locale;
  /** Nom, logo, icône et couleurs de l'organisateur, comme la page des billets et le PDF (RG-BRD-02). */
  brand: WalletIdentity;
  /** faux : billet désactivé, son pass est annulé (RG-POST-04) */
  valid?: boolean;
  /** Raison pour laquelle le billet ne vaut plus (celle du scanner). */
  void?: VoidReason | null;
}

/** US-POST-03 : données d'un billet valable, trouvé par le lien personnel de l'acheteur (jamais par son seul identifiant). */
export async function walletTicket(
  token: string,
  ticketId: string,
): Promise<WalletTicket | null> {
  const orderId = await findOrderIdByToken(token);
  if (!orderId) return null;
  const t = await walletTicketById(ticketId, orderId);
  return t && t.valid ? t : null;
}

/** Côté serveur seulement (mise à jour des passes, RG-POST-04) : y compris un billet désactivé, signalé par valid. */
export async function walletTicketById(
  ticketId: string,
  orderId?: string,
): Promise<(WalletTicket & { valid: boolean }) | null> {
  const t = await db.ticket.findFirst({
    where: { id: ticketId, ...(orderId ? { orderId } : {}) },
    include: {
      ticketType: { select: { name: true } },
      seat: { select: { label: true, row: { select: { name: true } } } },
      order: {
        select: {
          reference: true,
          buyerLocale: true,
          organizationId: true,
          status: true,
          currency: true,
        },
      },
      event: {
        select: {
          id: true,
          title: true,
          startsAt: true,
          endsAt: true,
          doorsOpenAt: true,
          timezone: true,
          locationType: true,
          locationName: true,
          city: true,
          addressLine1: true,
          postalCode: true,
          country: true,
          refundPolicy: true,
          refundDeadlineAt: true,
        },
      },
    },
  });
  if (!t) return null;
  const brand = await walletIdentityFor(t.order.organizationId, t.event.id);
  const locale = toLocale(t.order.buyerLocale); // langue de l'acheteur, comme ses billets en PDF
  const valid =
    ["VALID", "CHECKED_IN"].includes(t.status) &&
    ["PAID", "PARTIALLY_REFUNDED"].includes(t.order.status);
  const e = t.event;
  return {
    ticketId: t.id,
    code: t.code,
    shortCode: t.shortCode,
    typeName: t.ticketType.name,
    priceMinor: t.faceValueMinor,
    currency: t.order.currency,
    holder: holderName(t.holderFirstName, t.holderLastName),
    seat: t.seat ? { row: t.seat.row.name, label: t.seat.label } : null,
    table: t.tableLabel ?? null,
    reference: t.order.reference,
    eventId: e.id,
    title: e.title,
    startsAt: e.startsAt,
    endsAt: effectiveEnd(e.startsAt, e.endsAt),
    doorsOpenAt: e.doorsOpenAt,
    timezone: e.timezone,
    venue: {
      locationType: e.locationType,
      locationName: e.locationName,
      addressLine1: e.addressLine1,
      postalCode: e.postalCode,
      city: e.city,
      country: e.country,
    },
    refund: refundText(e.refundPolicy, e.refundDeadlineAt, e.timezone, locale),
    organizationId: t.order.organizationId,
    locale,
    brand,
    valid,
    void: valid
      ? null
      : (voidReasonOf(t.status, t.voidReason, t.faceValueMinor === 0) ??
        "OTHER"),
  };
}

/** RG-POST-04 : empreinte de ce qu'affiche le pass (marque comprise) ; un passage à l'entrée ne la change pas. */
export function walletFingerprint(
  t: WalletTicket & { valid: boolean },
): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        2, // version du dessin : la nouvelle charte (22 décembre 2026) renvoie chaque pass une fois
        t.title,
        t.startsAt.toISOString(),
        t.endsAt.toISOString(),
        t.doorsOpenAt?.toISOString() ?? null,
        t.timezone,
        t.venue,
        t.typeName,
        t.priceMinor,
        t.currency,
        t.holder,
        t.seat,
        t.table,
        t.refund,
        t.locale,
        t.brand,
        t.valid,
        t.void ?? null,
      ]),
    )
    .digest("hex");
}

export const rgb = (hex: string) =>
  `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;
