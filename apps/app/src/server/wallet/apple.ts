import { pick } from "@evoly/i18n";
import "server-only";
import { createHash, createHmac } from "node:crypto";
import { strToU8, zipSync } from "fflate";
import forge from "node-forge";
import { env } from "@/lib/env";
import { ICON, ICON_2X, ICON_3X, LOGO, LOGO_2X } from "./assets";
import { appleIcon, appleLogo } from "./images";
import { rgb, type WalletTicket } from "./ticket";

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

const LABELS = {
  fr: {
    seat: "PLACE",
    date: "DATE",
    event: "ÉVÉNEMENT",
    when: "QUAND",
    where: "OÙ",
    type: "TARIF",
    holder: "TITULAIRE",
    order: "Commande",
    code: "Code du billet",
    info: "À savoir",
    infoText:
      "Présentez ce QR code à l’entrée. Il n’est valable qu’une fois : ne le partagez pas.",
    poweredBy: "Billetterie Evoly",
  },
  en: {
    seat: "SEAT",
    date: "DATE",
    event: "EVENT",
    when: "WHEN",
    where: "WHERE",
    type: "TICKET",
    holder: "HOLDER",
    order: "Order",
    code: "Ticket code",
    info: "Good to know",
    infoText:
      "Show this QR code at the entrance. It works only once: don't share it.",
    poweredBy: "Evoly ticketing",
  },
  es: {
    seat: "PLAZA",
    date: "FECHA",
    event: "EVENTO",
    when: "CUÁNDO",
    where: "DÓNDE",
    type: "TARIFA",
    holder: "TITULAR",
    order: "Pedido",
    code: "Código de la entrada",
    info: "Información",
    infoText:
      "Muestra este código QR en el acceso. Solo vale una vez: no lo compartas.",
    poweredBy: "Venta de entradas Evoly",
  },
  de: {
    seat: "PLATZ",
    date: "DATUM",
    event: "VERANSTALTUNG",
    when: "WANN",
    where: "WO",
    type: "TARIF",
    holder: "INHABER",
    order: "Bestellung",
    code: "Ticketcode",
    info: "Gut zu wissen",
    infoText:
      "Zeigen Sie diesen QR-Code am Eingang vor. Er gilt nur einmal: Geben Sie ihn nicht weiter.",
    poweredBy: "Ticketing von Evoly",
  },
  it: {
    seat: "POSTO",
    date: "DATA",
    event: "EVENTO",
    when: "QUANDO",
    where: "DOVE",
    type: "TARIFFA",
    holder: "TITOLARE",
    order: "Ordine",
    code: "Codice del biglietto",
    info: "Da sapere",
    infoText:
      "Mostra questo codice QR all’ingresso. Vale una sola volta: non condividerlo.",
    poweredBy: "Biglietteria Evoly",
  },
  pt: {
    seat: "LUGAR",
    date: "DATA",
    event: "EVENTO",
    when: "QUANDO",
    where: "ONDE",
    type: "TARIFA",
    holder: "TITULAR",
    order: "Encomenda",
    code: "Código do bilhete",
    info: "A saber",
    infoText:
      "Apresente este código QR à entrada. Só é válido uma vez: não o partilhe.",
    poweredBy: "Bilheteira Evoly",
  },
  nl: {
    seat: "PLAATS",
    date: "DATUM",
    event: "EVENEMENT",
    when: "WANNEER",
    where: "WAAR",
    type: "TARIEF",
    holder: "HOUDER",
    order: "Bestelling",
    code: "Ticketcode",
    info: "Goed om te weten",
    infoText:
      "Toon deze QR-code aan de ingang. Hij is maar één keer geldig: deel hem niet.",
    poweredBy: "Ticketverkoop door Evoly",
  },
} as const;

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

export function passJson(
  t: WalletTicket,
  creds: Pick<AppleCredentials, "passTypeIdentifier" | "teamIdentifier">,
) {
  const L = pick(LABELS, t.locale);
  return {
    formatVersion: 1,
    passTypeIdentifier: creds.passTypeIdentifier,
    teamIdentifier: creds.teamIdentifier,
    serialNumber: t.ticketId,
    // RG-POST-04 : service de mise à jour du pass ; un billet désactivé donne un pass annulé
    webServiceURL: `${env().NEXT_PUBLIC_APP_URL}/api/wallet/apple`,
    authenticationToken: applePassToken(t.ticketId),
    ...(t.valid === false ? { voided: true } : {}),
    // RG-BRD-02 : nom, logo et couleurs de l'organisateur ; le nom n'est pas répété à côté d'un logo de marque
    organizationName: t.brand.name,
    description: `${t.title} - ${t.typeName}`,
    ...(t.brand.logoText ? { logoText: t.brand.logoText } : {}),
    backgroundColor: rgb(t.brand.background),
    foregroundColor: rgb(t.brand.foreground),
    labelColor: rgb(t.brand.label),
    relevantDate: t.startsAt.toISOString(),
    expirationDate: new Date(t.endsAt.getTime() + 24 * 3_600_000).toISOString(),
    barcodes: [
      {
        format: "PKBarcodeFormatQR",
        message: t.code,
        messageEncoding: "iso-8859-1",
        altText: t.shortCode,
      },
    ],
    barcode: {
      format: "PKBarcodeFormatQR",
      message: t.code,
      messageEncoding: "iso-8859-1",
      altText: t.shortCode,
    },
    eventTicket: {
      primaryFields: [{ key: "event", label: L.event, value: t.title }],
      secondaryFields: [
        { key: "when", label: L.when, value: t.when },
        ...(t.place ? [{ key: "where", label: L.where, value: t.place }] : []),
      ],
      auxiliaryFields: [
        { key: "type", label: L.type, value: t.typeName },
        ...(t.seat ? [{ key: "seat", label: L.seat, value: t.seat }] : []),
        ...(t.holder
          ? [{ key: "holder", label: L.holder, value: t.holder }]
          : []),
      ],
      backFields: [
        { key: "order", label: L.order, value: t.reference },
        { key: "code", label: L.code, value: t.shortCode },
        { key: "info", label: L.info, value: L.infoText },
        // RG-BRD-03 : mention d'Evoly quand la page et le PDF l'affichent
        ...(t.brand.poweredBy
          ? [
              {
                key: "evoly",
                value: `${L.poweredBy} · evoly.me`,
                attributedValue: `${L.poweredBy} · <a href="https://evoly.me">evoly.me</a>`,
              },
            ]
          : []),
      ],
    },
  };
}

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

/** Images du pass : logo et favicon de la marque (Pro), sinon logo et icône d'Evoly ; Pro sans logo : le nom seul. */
async function passImages(
  t: WalletTicket,
): Promise<Record<string, Uint8Array>> {
  const scale = ["", "@2x", "@3x"];
  const icon: Uint8Array[] = (t.brand.iconUrl &&
    (await appleIcon(t.brand.iconUrl))) || [ICON, ICON_2X, ICON_3X];
  const logo: Uint8Array[] | null = t.brand.logoUrl
    ? await appleLogo(t.brand.logoUrl)
    : t.brand.evolyLogo
      ? [LOGO, LOGO_2X]
      : null;
  const files: Record<string, Uint8Array> = {};
  icon.forEach((b, i) => (files[`icon${scale[i]}.png`] = new Uint8Array(b)));
  logo?.forEach((b, i) => (files[`logo${scale[i]}.png`] = new Uint8Array(b)));
  return files;
}

/** US-POST-03 : fichier .pkpass (archive signée : pass.json, images, manifest.json, signature). */
export async function buildPkpass(
  t: WalletTicket,
  creds: AppleCredentials,
): Promise<Uint8Array> {
  const images = await passImages(t);
  // logo de la marque devenu illisible entre-temps : le nom à sa place, jamais un pass sans nom ni logo
  const brand =
    t.brand.logoUrl && !images["logo.png"]
      ? { ...t.brand, logoUrl: null, logoText: t.brand.name }
      : t.brand;
  const files: Record<string, Uint8Array> = {
    "pass.json": strToU8(JSON.stringify(passJson({ ...t, brand }, creds))),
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
