import "server-only";
import { pick, toLocale } from "@evoly/i18n";
import type { Locale } from "@evoly/i18n";
import { createSign } from "node:crypto";
import { env } from "@/lib/env";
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

/** Mention d'Evoly dans le détail du billet (mêmes mots que les billets en PDF et le pass Apple). */
const POWERED_BY: Record<Locale, string> = {
  fr: "Billetterie Evoly",
  en: "Evoly ticketing",
  es: "Venta de entradas Evoly",
  de: "Ticketing von Evoly",
  it: "Biglietteria Evoly",
  pt: "Bilheteira Evoly",
  nl: "Ticketverkoop door Evoly",
};

/**
 * Images de la carte, servies par Evoly aux tailles de Google (api/wallet/images) : logo rond (favicon de la marque,
 * sinon Evoly) et, en Pro avec un logo, logo large à la place du logo rond et du nom en haut de la carte.
 */
export function googleImages(
  t: Pick<WalletTicket, "organizationId" | "brand">,
) {
  const base = `${env().NEXT_PUBLIC_APP_URL}/api/wallet/images`;
  return {
    logo: t.brand.iconUrl
      ? `${base}/${t.organizationId}-logo-${imageVersion(t.brand.iconUrl)}.png`
      : `${base}/evoly.png`,
    wideLogo: t.brand.logoUrl
      ? `${base}/${t.organizationId}-wide-${imageVersion(t.brand.logoUrl)}.png`
      : null,
  };
}

/** Contenu du jeton « Enregistrer dans Google Wallet » : classe de l'événement et billet (format eventTicket). */
export function googleWalletClaims(
  t: WalletTicket,
  creds: Pick<GoogleCredentials, "issuerId" | "serviceAccountEmail">,
  origin: string,
  now = new Date(),
) {
  const lang = toLocale(t.locale); // étiquette de langue des textes de l'événement
  const classId = `${creds.issuerId}.evoly_event_${t.eventId}`;
  const images = googleImages(t);
  const image = (uri: string) => ({
    sourceUri: { uri },
    contentDescription: text(t.brand.name, lang),
  });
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
          // RG-BRD-02 : nom, logo et couleur de l'organisateur (style propre de l'événement en Pro)
          issuerName: t.brand.name,
          logo: image(images.logo),
          ...(images.wideLogo ? { wideLogo: image(images.wideLogo) } : {}),
          reviewStatus: "UNDER_REVIEW",
          eventName: text(t.title, lang),
          ...(t.place
            ? {
                venue: {
                  name: text(t.place, lang),
                  address: text(
                    [
                      t.address.line,
                      [t.address.postalCode, t.address.city]
                        .filter(Boolean)
                        .join(" "),
                      t.address.country,
                    ]
                      .filter(Boolean)
                      .join(", ") || t.place,
                    lang,
                  ),
                },
              }
            : {}),
          dateTime: {
            start: t.startsAt.toISOString(),
            end: t.endsAt.toISOString(),
          },
          hexBackgroundColor: t.brand.background,
        },
      ],
      eventTicketObjects: [
        {
          id: `${creds.issuerId}.evoly_ticket_${t.ticketId}`,
          classId,
          state: "ACTIVE",
          barcode: {
            type: "QR_CODE",
            value: t.code,
            alternateText: t.shortCode,
          },
          ticketType: text(t.typeName, lang),
          ...(t.holder ? { ticketHolderName: t.holder } : {}),
          ...(t.seat ? { seatInfo: { seat: text(t.seat, lang) } } : {}), // comme sur la carte Apple : la place numérotée sur le billet
          reservationInfo: { confirmationCode: t.reference },
          // RG-BRD-03 : mention d'Evoly quand la page et le PDF l'affichent (liste vide sinon : retirée à la mise à jour)
          linksModuleData: {
            uris: t.brand.poweredBy
              ? [
                  {
                    id: "evoly",
                    uri: "https://evoly.me",
                    description: pick(POWERED_BY, t.locale),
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
