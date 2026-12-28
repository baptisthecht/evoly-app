import "server-only";
import { toLocale } from "@evoly/i18n";
import { createSign } from "node:crypto";
import { env } from "@/lib/env";
import { buyerSiteLink } from "@/lib/siteLinks";
import { googleBackground, gray } from "../ticketDesign/colors";
import { ticketCopy, voidLabel } from "../ticketDesign/copy";
import {
  groupCode,
  priceText,
  venueAddress,
  venueShort,
} from "../ticketDesign/model";
import { imageVersion } from "./images";
import type { WalletTicket } from "./ticket";

export interface GoogleCredentials {
  issuerId: string;
  serviceAccountEmail: string;
  privateKeyPem: string;
}

export function googleCredentials(): GoogleCredentials | null {
  const e = env();
  if (
    !e.GOOGLE_WALLET_ISSUER_ID ||
    !e.GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL ||
    !e.GOOGLE_WALLET_PRIVATE_KEY
  )
    return null;
  return {
    issuerId: e.GOOGLE_WALLET_ISSUER_ID,
    serviceAccountEmail: e.GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL,
    privateKeyPem: Buffer.from(e.GOOGLE_WALLET_PRIVATE_KEY, "base64").toString(
      "utf8",
    ),
  };
}

const b64url = (v: string | Buffer) => Buffer.from(v).toString("base64url");
const text = (value: string, language: string) => ({
  defaultValue: { language, value },
});

/**
 * Logo rond de la carte, servi par Evoly à la taille de Google (api/wallet/images) : le favicon de la marque, sinon son
 * logo dans le disque, comme sur sa pastille (blanc ; l'aplat de la carte pour un logo blanc ; son propre fond pour un
 * logo opaque), sinon la pastille de la maquette (l'initiale sur un disque blanc, l'anneau d'Evoly sans marque).
 */
export function googleImages(
  t: Pick<WalletTicket, "organizationId" | "eventId" | "brand">,
) {
  const base = `${env().NEXT_PUBLIC_APP_URL}/api/wallet/images`;
  const b = t.brand;
  const l = b.logo;
  const disc = !l
    ? null
    : l.opaque
      ? "fond"
      : l.chip
        ? "ffffff"
        : l.onGoogle
          ? b.colors.google.background.slice(1).toLowerCase()
          : null;
  return {
    logo: b.iconUrl
      ? `${base}/${t.organizationId}-logo-${imageVersion(b.iconUrl)}.png`
      : l && disc
        ? `${base}/${t.organizationId}-disque-${imageVersion(l.url)}-${disc}.png`
        : b.evoly || !b.initial
          ? `${base}/evoly.png`
          : `${base}/${initialImageName(b.initial, b.colors.chipInk)}`,
    // la photo de l'événement en bandeau (RG-BRD-05), quand sa page l'a en bannière ou en plein écran
    hero: b.photo
      ? `${base}/${t.organizationId}-photo-${t.eventId}-${imageVersion(b.photo)}.jpg`
      : null,
  };
}

/** Nom de l'image d'une initiale : son point de code et la couleur de la lettre, rien d'autre à retrouver. */
export const initialImageName = (initial: string, ink: string) =>
  `initial-${initial.codePointAt(0)!.toString(16)}-${ink.slice(1).toLowerCase()}.png`;

/** Date et heure locales de l'événement avec leur décalage : Google les affiche telles quelles (« 20:00 »). */
export function localIso(date: Date, timeZone: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
      timeZoneName: "longOffset",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  const offset = /GMT([+-]\d{2}:\d{2})/.exec(parts.timeZoneName ?? "")?.[1];
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}${offset ?? "Z"}`;
}

/** Contenu du jeton « Enregistrer dans Google Wallet » : classe de l'événement et billet (format eventTicket). */
export function googleWalletClaims(
  t: WalletTicket,
  creds: Pick<GoogleCredentials, "issuerId" | "serviceAccountEmail">,
  origin: string,
  now = new Date(),
) {
  const lang = toLocale(t.locale); // étiquette de langue des textes de l'événement
  const c = ticketCopy(t.locale);
  const valid = t.valid !== false;
  const classId = `${creds.issuerId}.evoly_event_${t.eventId}`;
  const images = googleImages(t);
  const image = (uri: string) => ({
    sourceUri: { uri },
    contentDescription: text(t.brand.name, lang),
  });
  const venue = venueShort(t.venue);
  const address = venueAddress(t.venue);
  const price = priceText(t.priceMinor, t.currency, t.locale);
  const module = (id: string, header: string, body: string | null) =>
    body ? [{ id, header, body }] : [];
  return {
    iss: creds.serviceAccountEmail,
    aud: "google",
    typ: "savetowallet",
    iat: Math.floor(now.getTime() / 1000),
    origins: [origin],
    payload: {
      eventTicketClasses: [
        {
          id: classId,
          // RG-BRD-02 : nom, logo et couleur de l'organisateur (style propre de l'événement)
          issuerName: t.brand.name,
          logo: image(images.logo),
          ...(images.hero
            ? {
                heroImage: {
                  sourceUri: { uri: images.hero },
                  contentDescription: text(t.title, lang),
                },
              }
            : {}),
          reviewStatus: "UNDER_REVIEW",
          eventName: text(t.title, lang),
          ...(venue
            ? {
                venue: {
                  name: text(venue, lang),
                  address: text(address ?? venue, lang),
                },
              }
            : {}),
          dateTime: {
            start: localIso(t.startsAt, t.timezone),
            end: localIso(t.endsAt, t.timezone),
            ...(t.doorsOpenAt
              ? { doorsOpen: localIso(t.doorsOpenAt, t.timezone) }
              : {}),
          },
          // Google n'accepte qu'un aplat : la couleur exacte, ajustée si ses libellés passaient sous 4,5:1
          hexBackgroundColor: t.brand.colors.google.background,
        },
      ],
      eventTicketObjects: [
        {
          id: `${creds.issuerId}.evoly_ticket_${t.ticketId}`,
          classId,
          // un billet qui ne vaut plus : Google le range dans ses passes expirées
          state: valid ? "ACTIVE" : "INACTIVE",
          ...(valid
            ? {
                barcode: {
                  type: "QR_CODE",
                  value: t.code,
                  alternateText: groupCode(t.shortCode),
                },
              }
            : {
                // billet qui ne vaut plus : la carte en gris, son état en tête des détails
                hexBackgroundColor: googleBackground(
                  gray(t.brand.colors.google.background),
                ),
              }),
          ticketType: text(t.typeName, lang),
          ...(t.holder ? { ticketHolderName: t.holder } : {}),
          ...(t.seat
            ? {
                seatInfo: {
                  row: text(t.seat.row, lang),
                  seat: text(t.seat.label, lang),
                },
              }
            : {}),
          reservationInfo: { confirmationCode: t.reference },
          // les détails sous la carte : tout ce qu'elle peut couper, en entier, prix compris
          textModulesData: [
            ...module(
              "state",
              c.state,
              t.void ? voidLabel(t.void, t.locale) : null,
            ),
            ...module("type", c.type, `${t.typeName} · ${price}`),
            ...module("table", c.table, t.table),
            ...(valid ? module("entrance", c.entrance, c.entranceShort) : []),
            ...(valid && t.priceMinor > 0
              ? module("refund", c.refund, t.refund)
              : []),
            ...module(
              "organizer",
              c.organizer,
              [t.brand.licence?.organizer ?? t.brand.name, t.brand.contact]
                .filter(Boolean)
                .join(" · "),
            ),
            ...module("licence", c.licence, t.brand.licence?.numbers ?? null),
          ],
          // RG-BRD-03 : mention d'Evoly quand la page et le PDF l'affichent (liste vide sinon : retirée à la mise à jour)
          linksModuleData: {
            uris: t.brand.poweredBy
              ? [
                  {
                    id: "evoly",
                    uri: buyerSiteLink("pass", t.locale),
                    description: `${c.poweredBy} · evoly.me`,
                  },
                ]
              : [],
          },
          validTimeInterval: {
            end: {
              date: new Date(t.endsAt.getTime() + 24 * 3_600_000).toISOString(),
            },
          },
        },
      ],
    },
  };
}

/** US-POST-03 : lien d'enregistrement Google Wallet (jeton RS256 signé par le compte de service). */
export function googleSaveUrl(
  t: WalletTicket,
  creds: GoogleCredentials,
  origin: string,
  now = new Date(),
): string {
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const body = b64url(
    JSON.stringify(googleWalletClaims(t, creds, origin, now)),
  );
  const sig = createSign("RSA-SHA256")
    .update(`${head}.${body}`)
    .sign(creds.privateKeyPem);
  return `https://pay.google.com/gp/v/save/${head}.${body}.${b64url(sig)}`;
}
