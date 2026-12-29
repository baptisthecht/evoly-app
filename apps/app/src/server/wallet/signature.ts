import {
  createHash,
  createPrivateKey,
  sign,
  X509Certificate,
  type KeyObject,
} from "node:crypto";

// Signature des pass Apple, sans bibliothèque : `node:crypto` signe, ce fichier écrit autour l'enveloppe PKCS#7
// (RFC 2315) en DER, octet pour octet celle qu'écrivait node-forge, retirée le 29 décembre 2026 (docs/MAINTENANCE.md).
// Ni `server-only` ni alias ici : le fichier s'importe seul dans un banc d'essai.

/** De quoi signer un pass : le certificat du type de pass, sa clé et le certificat intermédiaire d'Apple, en PEM. */
export interface PassSigner {
  certPem: string;
  keyPem: string;
  passphrase?: string;
  wwdrPem: string;
}

/**
 * PEM remis en lignes de 64 caractères, chaque marque seule sur la sienne, comme OpenSSL les veut. node-forge lisait un
 * bloc quelle que soit sa mise en page : retours à la ligne devenus des espaces dans une variable recopiée à la main,
 * signe collé après la fin. Les en-têtes d'une clé chiffrée à l'ancienne ne changent pas.
 */
const tidyPem = (pem: string) =>
  pem.replace(
    /(-----BEGIN [^-]+-----)(\s*Proc-Type:.+?\n\r?\n)?([^-]*)(-----END [^-]+-----)/gs,
    (_, begin: string, headers = "\n", body: string, end: string) => {
      const base64 = body.replace(/[^A-Za-z0-9+/=]/g, "");
      const lines = base64.match(/.{1,64}/g) ?? [];
      return `\n${begin}${headers}${lines.join("\n")}\n${end}\n`;
    },
  );

/** Un élément DER : son étiquette, la longueur de son contenu, son contenu. */
function der(tag: number, ...content: Uint8Array[]): Buffer {
  const body = Buffer.concat(content);
  const size: number[] = [];
  for (let n = body.length; n > 0; n >>>= 8) size.unshift(n & 0xff);
  const head =
    body.length < 0x80 ? [body.length] : [0x80 | size.length, ...size];
  return Buffer.concat([Buffer.from([tag, ...head]), body]);
}

const OCTET_STRING = 0x04;
const UTC_TIME = 0x17;
const SEQUENCE = 0x30;
const SET = 0x31;
const CONTEXT_0 = 0xa0; // [0], dont le sens dépend de la place

const VERSION_1 = der(0x02, Buffer.from([1]));
const NULL = der(0x05);
const oid = (hex: string) => der(0x06, Buffer.from(hex, "hex"));
const DATA = oid("2a864886f70d010701"); // 1.2.840.113549.1.7.1
const SIGNED_DATA = oid("2a864886f70d010702"); // 1.2.840.113549.1.7.2
const CONTENT_TYPE = oid("2a864886f70d010903"); // 1.2.840.113549.1.9.3
const MESSAGE_DIGEST = oid("2a864886f70d010904"); // 1.2.840.113549.1.9.4
const SIGNING_TIME = oid("2a864886f70d010905"); // 1.2.840.113549.1.9.5
const SHA256 = der(SEQUENCE, oid("608648016503040201"), NULL); // 2.16.840.1.101.3.4.2.1
const RSA = der(SEQUENCE, oid("2a864886f70d010101"), NULL); // 1.2.840.113549.1.1.1

const attribute = (type: Buffer, value: Buffer) =>
  der(SEQUENCE, type, der(SET, value));

/** Début et fin du contenu de l'élément DER placé à `at`. */
function bounds(bytes: Buffer, at: number) {
  const first = bytes[at + 1]!;
  const extra = first < 0x80 ? 0 : first & 0x7f; // au-delà de 127, la longueur tient sur les octets suivants
  const start = at + 2 + extra;
  const length = extra ? bytes.readUIntBE(at + 2, extra) : first;
  return { start, end: start + length };
}

/**
 * Émetteur et numéro de série du certificat, par lesquels l'iPhone retrouve le signataire : repris tels quels, car un
 * nom réencodé peut ne plus être reconnu.
 */
function issuerAndSerial(cert: Buffer): Buffer {
  const tbs = bounds(cert, bounds(cert, 0).start);
  const fields: Buffer[] = [];
  for (let at = tbs.start; at < tbs.end;) {
    const { end } = bounds(cert, at);
    fields.push(cert.subarray(at, end));
    at = end;
  }
  // sans la version, étiquetée [0], qu'un certificat de version 1 n'a pas
  const [serial, , issuer] = fields.filter((f) => f[0] !== CONTEXT_0);
  return der(SEQUENCE, issuer!, serial!);
}

/** Clé du certificat, chiffrée ou non. L'erreur n'en dit pas plus : ni clé ni phrase secrète dans un journal. */
function signingKey({ keyPem, passphrase }: PassSigner): KeyObject {
  try {
    const key = createPrivateKey({ key: tidyPem(keyPem), passphrase });
    if (key.asymmetricKeyType === "rsa") return key; // l'enveloppe annonce une signature RSA
  } catch {
    // phrase secrète fausse ou absente, fichier abîmé
  }
  throw new Error("clé du certificat Apple illisible");
}

/** Signature PKCS#7 détachée du manifeste, avec le certificat du type de pass et le certificat intermédiaire WWDR. */
export function signManifest(
  manifest: Uint8Array,
  signer: PassSigner,
): Uint8Array {
  const cert = new X509Certificate(tidyPem(signer.certPem)).raw;
  const wwdr = new X509Certificate(tidyPem(signer.wwdrPem)).raw;
  const digest = createHash("sha256").update(manifest).digest();
  const now = new Date().toISOString().slice(2, 19).replace(/\D/g, ""); // AAMMJJhhmmss, valable jusqu'en 2049
  const attributes = [
    attribute(CONTENT_TYPE, DATA),
    attribute(MESSAGE_DIGEST, der(OCTET_STRING, digest)),
    attribute(SIGNING_TIME, der(UTC_TIME, Buffer.from(`${now}Z`))),
  ];
  // la signature porte sur les attributs rangés dans un SET, et non sous le [0] qu'ils ont dans l'enveloppe
  const signed = der(SET, ...attributes);
  const signerInfo = der(
    SEQUENCE,
    VERSION_1,
    issuerAndSerial(cert),
    SHA256,
    der(CONTEXT_0, ...attributes),
    RSA,
    der(OCTET_STRING, sign("sha256", signed, signingKey(signer))),
  );
  const signedData = der(
    SEQUENCE,
    VERSION_1,
    der(SET, SHA256),
    der(SEQUENCE, DATA), // sans contenu : le manifeste est à côté, dans le pass
    der(CONTEXT_0, cert, wwdr),
    der(SET, signerInfo),
  );
  return der(SEQUENCE, SIGNED_DATA, der(CONTEXT_0, signedData));
}
