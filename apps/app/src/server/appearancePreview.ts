import "server-only";
import {
  MESSAGES,
  formatDate,
  formatEventWhen,
  formatMoney,
  toLocale,
} from "@evoly/i18n";
import { inkOn } from "@evoly/ui";
import { createTranslator } from "next-intl";
import { orgInitials } from "@/components/shell/initials";
import { db } from "@/lib/db";
import type { LookDraft } from "./brand";
import type { OrgContext } from "./context";
import { emailBrandFor } from "./email/brand";
import { darkCover } from "./email/cover";
import { orderConfirmationEmail } from "./email/templates";
import { publicFileUrl } from "./storage";
import { buildTicketSvg, qrPath } from "./ticketsPdf";
import {
  groupCode,
  priceText,
  refundText,
  venueAddress,
  venueShort,
} from "./ticketDesign/model";
import { pdfBrand } from "./ticketDesign/pdfBrand";
import { passImages, passJson } from "./wallet/apple";
import { walletBrandInput, walletIdentity } from "./wallet/identity";
import { logoPixels, pdfLogo } from "./wallet/images";
import type { WalletTicket } from "./wallet/ticket";

/*
 * Les aperçus de l'Apparence (maquette `UIUX/appli-charte`, « Aperçu » : Page, E-mail, Billet, Wallet) : l'e-mail de
 * commande, le billet PDF et le pass Apple d'un événement avec les réglages pas encore enregistrés, faits par le code de
 * l'envoi (le gabarit des e-mails, le plan du PDF, le contenu et les images du pass). Rien n'est enregistré ni envoyé.
 */

/** Les réglages de l'Apparence que suivent l'e-mail, le billet et le pass. */
export interface PreviewLook {
  layout: string | null;
  colorStyle: string | null;
  primaryColor: string | null;
  accentColor: string | null;
  backgroundColor: string | null;
  radius: string | null;
  headingFont: string | null;
}

export interface AppearancePreviewInput {
  kind: "email" | "ticket" | "wallet";
  /** La marque (ses réglages valent pour chaque événement) ou un événement (ses réglages, ceux de la marque compris). */
  mode: "brand" | "event";
  /** L'événement de l'aperçu ; null : un exemple. */
  eventId: string | null;
  look: PreviewLook;
  /** La marque : son nom affiché et son logo, pas encore enregistrés. */
  displayName?: string | null;
  logoUrl?: string | null;
  /** L'événement : sa photo et son affiche, pas encore enregistrées. */
  coverImageUrl?: string | null;
  posterImageUrl?: string | null;
}

type PassField = {
  key: string;
  label?: string;
  value: string;
  textAlignment?: string;
};

export type AppearancePreviewResult =
  | {
      kind: "email";
      html: string;
      subject: string;
      fromName: string;
      replyTo: string | null;
      /** L'expéditeur dans la messagerie : le logo, sinon les initiales sur la couleur de la marque. */
      mark: {
        initials: string;
        color: string | null;
        ink: string | null;
        logoUrl: string | null;
      };
      attachments: string[];
      time: string;
    }
  /** La première page du PDF, en image SVG (adresse data:). */
  | { kind: "ticket"; src: string }
  | {
      kind: "wallet";
      colors: { background: string; foreground: string; label: string };
      logoText: string | null;
      images: { logo: string | null; thumbnail: string; background: string };
      header: PassField[];
      primary: PassField[];
      secondary: PassField[];
      auxiliary: PassField[];
      qr: { d: string; size: number };
      altText: string;
    };

const EVENT = {
  id: true,
  slug: true,
  title: true,
  startsAt: true,
  endsAt: true,
  doorsOpenAt: true,
  timezone: true,
  currency: true,
  locationType: true,
  onlineUrl: true,
  locationName: true,
  addressLine1: true,
  postalCode: true,
  city: true,
  country: true,
  refundPolicy: true,
  refundDeadlineAt: true,
  refundFeeMode: true,
  ticketEmailContent: true,
  coverImageUrl: true,
  posterImageUrl: true,
  ticketTypes: {
    orderBy: { sortOrder: "asc" },
    take: 1,
    select: { name: true, priceMinor: true },
  },
} as const;

/**
 * Une image de l'aperçu : un fichier importé dans Evoly (ou celle déjà enregistrée), jamais une adresse quelconque, que
 * le serveur irait chercher.
 */
export function ownImage(
  url: string | null | undefined,
  stored: string | null | undefined,
): string | null {
  if (!url) return null;
  if (url === stored) return url;
  const prefix = publicFileUrl("");
  return prefix && url.startsWith(prefix) && !url.includes("..") ? url : null;
}

/** Les réglages pas encore enregistrés, posés sur ceux de la base : de la marque, ou de l'événement. */
function draftOf(
  d: AppearancePreviewInput,
  stored: {
    brand: { logoUrl: string | null } | null;
    event: {
      coverImageUrl: string | null;
      posterImageUrl: string | null;
    } | null;
  },
): LookDraft {
  const look: Record<string, string | null> = { ...d.look };
  if (d.mode === "brand")
    return {
      brand: {
        ...look,
        ...(d.displayName !== undefined
          ? { displayName: d.displayName?.trim() || null }
          : {}),
        ...(d.logoUrl !== undefined
          ? { logoUrl: ownImage(d.logoUrl, stored.brand?.logoUrl) }
          : {}),
      },
      // l'événement de l'exemple suit la marque entière, comme l'aperçu de la page
      event: Object.fromEntries(Object.keys(look).map((k) => [k, null])),
    };
  return {
    event: {
      ...look,
      ...(d.coverImageUrl !== undefined
        ? {
            coverImageUrl: ownImage(
              d.coverImageUrl,
              stored.event?.coverImageUrl,
            ),
          }
        : {}),
      ...(d.posterImageUrl !== undefined
        ? {
            posterImageUrl: ownImage(
              d.posterImageUrl,
              stored.event?.posterImageUrl,
            ),
          }
        : {}),
    },
  };
}

const svgSrc = (svg: string) =>
  `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

const png = (bytes: Uint8Array | undefined) =>
  bytes
    ? `data:image/png;base64,${Buffer.from(bytes).toString("base64")}`
    : null;

/** L'e-mail de commande, le billet PDF ou le pass Apple, avec les réglages pas encore enregistrés. */
export async function appearancePreview(
  ctx: OrgContext,
  d: AppearancePreviewInput,
): Promise<AppearancePreviewResult> {
  const orgId = ctx.organization.id;
  const locale = toLocale(ctx.organization.locale);
  const t = createTranslator({
    locale,
    messages: MESSAGES[locale],
    namespace: "appearance",
  });
  const [e, storedBrand] = await Promise.all([
    d.eventId
      ? db.event.findFirst({
          where: { id: d.eventId, organizationId: orgId, deletedAt: null },
          select: EVENT,
        })
      : null,
    db.organizationBrand.findUnique({
      where: { organizationId: orgId },
      select: { logoUrl: true },
    }),
  ]);
  const draft = draftOf(d, { brand: storedBrand, event: e });
  // l'événement, sinon l'exemple de l'aperçu de la page
  const startsAt = e?.startsAt ?? new Date(Date.UTC(2027, 2, 20, 19));
  const timezone = e?.timezone ?? "Europe/Brussels";
  const venue = e ?? {
    locationType: "PHYSICAL",
    locationName: t("samplePlace"),
    addressLine1: null,
    postalCode: null,
    city: null,
    country: null,
  };
  const title = e?.title ?? t("sampleTitle");
  const tier = e?.ticketTypes[0] ?? { name: t("sampleTier"), priceMinor: 1500 };
  const currency = e?.currency ?? "EUR";
  const holder = ctx.user.name.trim() || null;
  const reference = "EVO-KQW8-M2PA";
  const code = "EVO-APERCU-KQW8M2PA";
  const shortCode = "KQW8M2PA";
  const refund = e
    ? refundText(e.refundPolicy, e.refundDeadlineAt, timezone, locale)
    : null;

  if (d.kind === "email") {
    let brand = await emailBrandFor(orgId, e?.id ?? null, draft);
    // la photo de l'en-tête, assombrie comme dans l'e-mail envoyé, mais dans l'aperçu même : celle pas encore
    // enregistrée n'a pas encore d'adresse publique
    const photo =
      draft.event && "coverImageUrl" in draft.event
        ? draft.event.coverImageUrl
        : (e?.coverImageUrl ?? null);
    const dark = photo ? await darkCover(photo) : null;
    const image = dark
      ? {
          dark: `data:image/jpeg;base64,${Buffer.from(dark).toString("base64")}`,
        }
      : null;
    if (brand.look?.image) brand = { ...brand, look: { ...brand.look, image } };
    // le logo aussi, dans l'aperçu même : l'e-mail y est isolé de la page (sandbox), sans rien à charger
    const logo = brand.logoUrl ? await pdfLogo(brand.logoUrl) : null;
    brand = { ...brand, logoUrl: logo ? png(logo.png) : null };
    const paid = tier.priceMinor > 0;
    // comme l'e-mail envoyé (`sendOrderConfirmation`), sans les frais de service, jamais montrés à l'organisateur
    const mail = orderConfirmationEmail({
      brand,
      custom: e?.ticketEmailContent,
      locale,
      organizationName: ctx.organization.name,
      eventTitle: title,
      eventColor: draft.event?.accentColor ?? draft.event?.primaryColor ?? null,
      image,
      when: formatEventWhen(startsAt, timezone, locale),
      where:
        venue.locationType === "ONLINE"
          ? null
          : [
              venue.locationName,
              venue.addressLine1,
              [venue.postalCode, venue.city].filter(Boolean).join(" "),
            ]
              .filter(Boolean)
              .join(", ") || null,
      online: e && e.locationType !== "PHYSICAL" ? e.onlineUrl : null,
      lines: [{ name: tier.name, quantity: 2 }],
      total: paid ? formatMoney(2 * tier.priceMinor, currency, locale) : null,
      reference,
      url: "https://evoly.me",
      firstName: holder?.split(/\s+/)[0] ?? "",
      refund:
        e && paid
          ? {
              policy: e.refundPolicy,
              deadline: e.refundDeadlineAt
                ? formatDate(e.refundDeadlineAt, timezone, locale)
                : null,
              feeMode: e.refundFeeMode,
            }
          : null,
    });
    const mark = brand.accent ?? brand.primary;
    return {
      kind: "email",
      html: mail.html,
      subject: mail.subject,
      fromName: brand.fromName,
      replyTo: brand.replyTo ?? null,
      mark: {
        initials: orgInitials(brand.fromName),
        color: mark,
        ink: mark ? inkOn(mark) : null,
        logoUrl: brand.logoUrl,
      },
      attachments: [
        `billets-${reference}.pdf`,
        `${e?.slug ?? "evenement"}.ics`,
      ],
      time: new Intl.DateTimeFormat(locale, {
        hour: "numeric",
        minute: "2-digit",
        timeZone: "UTC",
      }).format(new Date(Date.UTC(2027, 0, 9, 21, 14))),
    };
  }

  const input = await walletBrandInput(orgId, e?.id ?? null, draft);
  if (d.kind === "ticket")
    return {
      kind: "ticket",
      src: svgSrc(
        await buildTicketSvg({
          locale,
          brand: await pdfBrand(input, ctx.organization.name),
          event: {
            title,
            startsAt,
            timezone,
            doorsOpenAt: e?.doorsOpenAt ?? null,
            venue: venueShort(venue),
            address: venueAddress(venue),
            refund,
          },
          reference,
          pages: [
            {
              kind: "ticket",
              code,
              shortCode,
              type: `${tier.name} · ${priceText(tier.priceMinor, currency, locale)}`,
              free: tier.priceMinor === 0,
              holder,
              seat: null,
              table: null,
              void: null,
              index: [1, 2],
            },
          ],
        }),
      ),
    };

  const ticket: WalletTicket = {
    ticketId: "apercu",
    code,
    shortCode,
    typeName: tier.name,
    priceMinor: tier.priceMinor,
    currency,
    holder,
    seat: null,
    table: null,
    reference,
    eventId: e?.id ?? "apercu",
    title,
    startsAt,
    endsAt: e?.endsAt ?? new Date(startsAt.getTime() + 4 * 3_600_000),
    doorsOpenAt: e?.doorsOpenAt ?? null,
    timezone,
    venue,
    refund,
    organizationId: orgId,
    locale,
    brand: walletIdentity(
      input,
      input.logoUrl ? await logoPixels(input.logoUrl) : null,
    ),
    valid: true,
  };
  const { files, brandLogo } = await passImages(ticket);
  // comme le pass : un logo illisible laisse la place à la pastille et au nom
  const brand =
    ticket.brand.logo && !brandLogo
      ? { ...ticket.brand, logo: null }
      : ticket.brand;
  const json = passJson(
    { ...ticket, brand },
    { passTypeIdentifier: "", teamIdentifier: "" },
    { webService: false },
  );
  return {
    kind: "wallet",
    colors: {
      background: json.backgroundColor,
      foreground: json.foregroundColor,
      label: json.labelColor,
    },
    logoText: "logoText" in json ? (json.logoText ?? null) : null,
    images: {
      logo: png(files["logo@2x.png"]),
      thumbnail: png(files["thumbnail@2x.png"])!,
      background: png(files["background@2x.png"])!,
    },
    header: json.eventTicket.headerFields,
    primary: json.eventTicket.primaryFields,
    secondary: json.eventTicket.secondaryFields,
    auxiliary: json.eventTicket.auxiliaryFields,
    qr: (({ d, n }) => ({ d, size: n }))(qrPath(code)),
    altText: groupCode(shortCode),
  };
}
