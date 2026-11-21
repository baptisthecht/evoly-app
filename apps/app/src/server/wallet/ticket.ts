import "server-only";
import { createHash } from "node:crypto";
import { effectiveEnd } from "@evoly/core";
import { formatDateTime, toLocale, type Locale } from "@evoly/i18n";
import { db } from "@/lib/db";
import { findOrderIdByToken } from "../checkout";
import { walletIdentityFor, type WalletIdentity } from "./identity";

export interface WalletTicket {
  ticketId: string;
  code: string;
  shortCode: string;
  typeName: string;
  holder: string | null;
  seat: string | null;
  reference: string;
  eventId: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  when: string;
  place: string;
  address: {
    line: string | null;
    postalCode: string | null;
    city: string | null;
    country: string | null;
  };
  organizationId: string;
  locale: Locale;
  /** Nom, logo, icône et couleurs de l'organisateur, comme la page des billets et le PDF (RG-BRD-02). */
  brand: WalletIdentity;
  /** faux : billet désactivé, son pass est annulé (RG-POST-04) */
  valid?: boolean;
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
        },
      },
      event: {
        select: {
          id: true,
          title: true,
          startsAt: true,
          endsAt: true,
          timezone: true,
          locationName: true,
          city: true,
          addressLine1: true,
          postalCode: true,
          country: true,
        },
      },
    },
  });
  if (!t) return null;
  const brand = await walletIdentityFor(t.order.organizationId, t.event.id);
  const locale = toLocale(t.order.buyerLocale); // langue de l'acheteur, comme ses billets en PDF
  return {
    ticketId: t.id,
    code: t.code,
    shortCode: t.shortCode,
    typeName: t.ticketType.name,
    holder: t.holderFirstName
      ? `${t.holderFirstName} ${t.holderLastName ?? ""}`.trim()
      : null,
    seat: t.seat ? `${t.seat.row.name} · ${t.seat.label}` : null,
    reference: t.order.reference,
    eventId: t.event.id,
    title: t.event.title,
    startsAt: t.event.startsAt,
    endsAt: effectiveEnd(t.event.startsAt, t.event.endsAt),
    when: formatDateTime(t.event.startsAt, t.event.timezone, locale, "long"),
    place: [t.event.locationName, t.event.city].filter(Boolean).join(", "),
    address: {
      line: t.event.addressLine1,
      postalCode: t.event.postalCode,
      city: t.event.city,
      country: t.event.country,
    },
    organizationId: t.order.organizationId,
    locale,
    brand,
    valid:
      ["VALID", "CHECKED_IN"].includes(t.status) &&
      ["PAID", "PARTIALLY_REFUNDED"].includes(t.order.status),
  };
}

/** RG-POST-04 : empreinte de ce qu'affiche le pass (marque comprise) ; un passage à l'entrée ne la change pas. */
export function walletFingerprint(
  t: WalletTicket & { valid: boolean },
): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        t.title,
        t.startsAt.toISOString(),
        t.endsAt.toISOString(),
        t.when,
        t.place,
        t.address,
        t.typeName,
        t.holder,
        t.seat,
        t.brand,
        t.valid,
      ]),
    )
    .digest("hex");
}

export const rgb = (hex: string) =>
  `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;
