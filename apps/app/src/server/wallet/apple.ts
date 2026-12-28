import "server-only";
import { createHash, createHmac } from "node:crypto";
import { strToU8, zipSync } from "fflate";
import forge from "node-forge";
import { env } from "@/lib/env";
import { buyerSiteLink } from "@/lib/siteLinks";
import { PHOTO_VEIL } from "../ticketDesign/art";
import {
  appleRgb,
  grayColors,
  photoColors,
  type TicketColors,
} from "../ticketDesign/colors";
import { ticketCopy, voidLabel } from "../ticketDesign/copy";
import { ticketDayMonth, ticketTime, ticketWhen } from "../ticketDesign/format";
import {
  groupCode,
  priceText,
  seatLong,
  seatShort,
  venueAddress,
  venueShort,
} from "../ticketDesign/model";
import { evolyIcon } from "./assets";
import { appleIcon } from "./images";
import {
  appleBackground,
  appleChip,
  applePhotoBackground,
  appleThumbnail,
  type Chip,
} from "./passArt";
import type { WalletTicket } from "./ticket";

export interface AppleCredentials {
  passTypeIdentifier: string;
  teamIdentifier: string;
  certPem: string;
  keyPem: string;
  passphrase?: string;
  wwdrPem: string;
}

const b64 = (v: string) => Buffer.from(v, "base64").toString("utf8");

/** Identifiants Apple lus depuis l'environnement ; null tant qu'ils ne sont pas tous fournis. */
export function appleCredentials(): AppleCredentials | null {
  const e = env();
  if (
    !e.APPLE_PASS_TYPE_ID ||
    !e.APPLE_TEAM_ID ||
    !e.APPLE_PASS_CERT_PEM ||
    !e.APPLE_PASS_KEY_PEM ||
    !e.APPLE_WWDR_PEM
  )
    return null;
  return {
    passTypeIdentifier: e.APPLE_PASS_TYPE_ID,
    teamIdentifier: e.APPLE_TEAM_ID,
    certPem: b64(e.APPLE_PASS_CERT_PEM),
    keyPem: b64(e.APPLE_PASS_KEY_PEM),
    passphrase: e.APPLE_PASS_KEY_PASSPHRASE,
    wwdrPem: b64(e.APPLE_WWDR_PEM),
  };
}

/** Contenu du pass (format Apple « eventTicket »). */
/** Jeton du service de mise à jour d'un pass (RG-POST-04) : dérivé du billet, rien à stocker. */
export function applePassToken(ticketId: string): string {
  return createHmac(
    "sha256",
    env().ORDER_TOKEN_SECRET ?? env().BETTER_AUTH_SECRET,
  )
    .update(`apple-pass:${ticketId}`)
    .digest("hex");
}

/**
 * Couleurs du pass : grisées pour un billet qui ne vaut plus ; sur la photo de l'événement, le texte reste lisible même
 * là où elle serait blanche (RG-BRD-05).
 */
function passColors(t: WalletTicket): TicketColors {
  const c = t.brand.photo
    ? photoColors(t.brand.colors, PHOTO_VEIL.apple)
    : t.brand.colors;
  return t.valid !== false ? c : grayColors(c);
}

export function passJson(
  t: WalletTicket,
  creds: Pick<AppleCredentials, "passTypeIdentifier" | "teamIdentifier">,
  o: { webService?: boolean } = {},
) {
  const c = ticketCopy(t.locale);
  const valid = t.valid !== false;
  const col = passColors(t);
  const { day, month } = ticketDayMonth(t.startsAt, t.timezone, t.locale);
  const price = priceText(t.priceMinor, t.currency, t.locale);
  const city =
    t.venue.locationType === "ONLINE"
      ? null
      : (t.venue.city ?? t.venue.locationName);
  const doors = t.doorsOpenAt
    ? ticketTime(t.doorsOpenAt, t.timezone, t.locale)
    : null;
  type Field = {
    key: string;
    label?: string;
    value: string;
    attributedValue?: string;
    textAlignment?: string;
  };
  const f = (key: string, label: string, value: string | null): Field[] =>
    value ? [{ key, label, value }] : [];
  // comme la maquette : sur une rangée, le dernier champ calé à droite
  const row = (fields: Field[]) =>
    fields.map((x, i) =>
      i === fields.length - 1 && i > 0
        ? { ...x, textAlignment: "PKTextAlignmentRight" }
        : x,
    );
  const state = t.void ? voidLabel(t.void, t.locale) : null;
  const organizer = t.brand.licence?.organizer ?? t.brand.name;
  const barcode = {
    format: "PKBarcodeFormatQR",
    message: t.code,
    messageEncoding: "iso-8859-1",
    altText: groupCode(t.shortCode),
  };
  return {
    formatVersion: 1,
    passTypeIdentifier: creds.passTypeIdentifier,
    teamIdentifier: creds.teamIdentifier,
    serialNumber: t.ticketId,
    // RG-POST-04 : service de mise à jour du pass ; un billet désactivé donne un pass annulé
    ...(o.webService === false
      ? {}
      : {
          webServiceURL: `${env().NEXT_PUBLIC_APP_URL}/api/wallet/apple`,
          authenticationToken: applePassToken(t.ticketId),
        }),
    ...(valid ? {} : { voided: true }),
    // RG-BRD-02 : nom, pastille et couleurs de l'organisateur ; le nom n'est pas répété à côté du logo de la marque
    organizationName: t.brand.name,
    description: `${t.title} · ${t.typeName}`,
    ...(t.brand.logo ? {} : { logoText: t.brand.name }),
    backgroundColor: appleRgb(col.from),
    foregroundColor: appleRgb(col.text),
    labelColor: appleRgb(col.labelSolid),
    relevantDate: t.startsAt.toISOString(),
    expirationDate: new Date(t.endsAt.getTime() + 24 * 3_600_000).toISOString(),
    // un billet qui ne vaut plus n'a plus de code : son état à la place
    ...(valid ? { barcodes: [barcode], barcode } : {}),
    eventTicket: {
      // la date en tête : seule visible quand les pass sont empilés
      headerFields: [
        { key: "date", label: c.date, value: `${day}\u00a0${month}` },
      ],
      primaryFields: [{ key: "event", value: t.title }],
      secondaryFields: row([
        ...f("time", c.time, ticketTime(t.startsAt, t.timezone, t.locale)),
        ...f("venue", c.venue, city),
        ...f("seat", c.seat, t.seat ? seatShort(t.seat) : null),
      ]),
      auxiliaryFields: row(
        valid
          ? [
              ...f("type", c.type, t.typeName),
              ...f("price", c.price, price),
              ...f("holder", c.holder, t.holder),
            ]
          : f("state", c.state, state),
      ),
      // le dos : tout ce que la face peut couper, en entier
      backFields: [
        ...f("state-back", c.state, state),
        ...f("event-back", c.event, t.title),
        ...f("when", c.dateTime, ticketWhen(t.startsAt, t.timezone, t.locale)),
        ...f("doors", c.doorsOpening, doors),
        ...f(
          "address",
          c.address,
          venueAddress(t.venue) ?? venueShort(t.venue),
        ),
        ...f("seat-back", c.seat, t.seat ? seatLong(t.seat, t.locale) : null),
        ...f("table", c.table, t.table),
        ...f("type-back", c.type, `${t.typeName} · ${price}`),
        ...f("holder-back", c.holder, t.holder),
        ...f("code", c.code, groupCode(t.shortCode)),
        ...f("order", c.order, t.reference),
        ...(valid ? f("entrance", c.entrance, c.entranceShort) : []),
        ...(valid && t.priceMinor > 0 ? f("refund", c.refund, t.refund) : []),
        {
          key: "organizer",
          label: c.organizer,
          // sur une ligne, comme le PDF : Apple ne lit que le lien dans attributedValue
          value: t.brand.contact
            ? `${organizer} · ${t.brand.contact}`
            : organizer,
          ...(t.brand.contact
            ? {
                attributedValue: `${escapeHtml(organizer)} · <a href="mailto:${escapeHtml(t.brand.contact)}">${escapeHtml(t.brand.contact)}</a>`,
              }
            : {}),
        },
        ...f("licence", c.licence, t.brand.licence?.numbers ?? null),
        // RG-BRD-03 : mention d'Evoly quand la page et le PDF l'affichent
        ...(t.brand.poweredBy
          ? [
              {
                key: "evoly",
                label: c.ticketing,
                value: `${c.poweredBy} · evoly.me`,
                attributedValue: `${escapeHtml(c.poweredBy)} · <a href="${escapeHtml(buyerSiteLink("pass", t.locale))}">evoly.me</a>`,
              },
            ]
          : []),
      ],
    },
  };
}

const escapeHtml = (v: string) =>
  v
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const sha1 = (data: Uint8Array) =>
  createHash("sha1").update(data).digest("hex");

/** Signature PKCS#7 détachée du manifeste, avec le certificat du type de pass et le certificat intermédiaire WWDR. */
function signManifest(
  manifest: Uint8Array,
  creds: AppleCredentials,
): Uint8Array {
  const cert = forge.pki.certificateFromPem(creds.certPem);
  const key = creds.passphrase
    ? forge.pki.decryptRsaPrivateKey(creds.keyPem, creds.passphrase)
    : forge.pki.privateKeyFromPem(creds.keyPem);
  if (!key) throw new Error("clé du certificat Apple illisible");
  const p7 = forge.pkcs7.createSignedData();
  p7.content = forge.util.createBuffer(
    Buffer.from(manifest).toString("binary"),
  );
  p7.addCertificate(cert);
  p7.addCertificate(forge.pki.certificateFromPem(creds.wwdrPem));
  p7.addSigner({
    key,
    certificate: cert,
    digestAlgorithm: forge.pki.oids.sha256!,
    authenticatedAttributes: [
      { type: forge.pki.oids.contentType!, value: forge.pki.oids.data! },
      { type: forge.pki.oids.messageDigest! },
      { type: forge.pki.oids.signingTime!, value: new Date().toISOString() },
    ],
  });
  p7.sign({ detached: true });
  return Uint8Array.from(
    Buffer.from(forge.asn1.toDer(p7.toAsn1()).getBytes(), "binary"),
  );
}

/**
 * Images du pass (maquette `UIUX/billets-wallet.html`) : le fond en couleur profonde, la date en grand à côté du nom, la
 * pastille (logo de la marque, initiale ou anneau d'Evoly), l'icône (favicon de la marque, sinon celle d'Evoly).
 */
export async function passImages(
  t: WalletTicket,
): Promise<{ files: Record<string, Uint8Array>; brandLogo: boolean }> {
  const scales = [1, 2, 3];
  const suffix = (s: number) => (s === 1 ? "" : `@${s}x`);
  const valid = t.valid !== false;
  const col = passColors(t);
  const { day, month } = ticketDayMonth(t.startsAt, t.timezone, t.locale);
  const files: Record<string, Uint8Array> = {};
  const icon = t.brand.iconUrl ? await appleIcon(t.brand.iconUrl) : null;
  for (const s of scales) {
    files[`icon${suffix(s)}.png`] = icon?.[s - 1] ?? (await evolyIcon(29 * s));
    // la photo de l'événement sous la teinte profonde (bannière ou plein écran), sinon le dégradé
    files[`background${suffix(s)}.png`] =
      (t.brand.photo
        ? await applePhotoBackground(t.brand.photo, col, s, !valid)
        : null) ?? (await appleBackground(col, s));
    files[`thumbnail${suffix(s)}.png`] = await appleThumbnail(
      day,
      month,
      col,
      s,
    );
  }
  const chips: Chip[] = [
    ...(t.brand.logo
      ? [
          {
            kind: "logo" as const,
            url: t.brand.logo.url,
            chip: t.brand.logo.chip,
            opaque: t.brand.logo.opaque,
          },
        ]
      : []),
    t.brand.evoly || !t.brand.initial
      ? { kind: "evoly" as const }
      : {
          kind: "initial" as const,
          initial: t.brand.initial,
          ink: col.chipInk,
        },
  ];
  // logo de la marque devenu illisible entre-temps : l'initiale (ou l'anneau), jamais un pass sans pastille
  for (const chip of chips) {
    const logo = await Promise.all(scales.map((s) => appleChip(chip, s)));
    if (logo.every(Boolean)) {
      scales.forEach((s, i) => (files[`logo${suffix(s)}.png`] = logo[i]!));
      return { files, brandLogo: chip.kind === "logo" };
    }
  }
  return { files, brandLogo: false };
}

/** US-POST-03 : fichier .pkpass (archive signée : pass.json, images, manifest.json, signature). */
export async function buildPkpass(
  t: WalletTicket,
  creds: AppleCredentials,
  options: { webService?: boolean } = {},
): Promise<Uint8Array> {
  const { files: images, brandLogo } = await passImages(t);
  // logo de la marque devenu illisible entre-temps : la pastille de l'initiale, avec le nom à côté
  const brand =
    t.brand.logo && !brandLogo ? { ...t.brand, logo: null } : t.brand;
  const files: Record<string, Uint8Array> = {
    "pass.json": strToU8(
      JSON.stringify(passJson({ ...t, brand }, creds, options)),
    ),
    ...images,
  };
  const manifest = strToU8(
    JSON.stringify(
      Object.fromEntries(
        Object.entries(files).map(([name, data]) => [name, sha1(data)]),
      ),
    ),
  );
  return zipSync(
    {
      ...files,
      "manifest.json": manifest,
      signature: signManifest(manifest, creds),
    },
    { level: 6 },
  );
}
