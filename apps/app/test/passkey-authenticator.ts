import {
  createHash,
  generateKeyPairSync,
  randomBytes,
  sign,
} from "node:crypto";

/**
 * Un authentificateur logiciel (ES256), comme le trousseau d'un téléphone : il crée la clé, puis signe (RG-AUTH-11).
 * Partagé par les tests de la clé d'accès du parcours de création et de la page de connexion de l'app.
 */

const b64u = (b: Uint8Array) => Buffer.from(b).toString("base64url");
const sha256 = (b: Uint8Array | string) =>
  createHash("sha256").update(b).digest();

/** CBOR (RFC 8949), juste ce qu'une attestation « none » demande : entiers, octets, textes et tables. */
function cbor(v: unknown): Buffer {
  const head = (major: number, n: number) =>
    n < 24
      ? Buffer.from([(major << 5) | n])
      : n < 256
        ? Buffer.from([(major << 5) | 24, n])
        : Buffer.from([(major << 5) | 25, n >> 8, n & 255]);
  if (typeof v === "number") return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (typeof v === "string") {
    const b = Buffer.from(v, "utf8");
    return Buffer.concat([head(3, b.length), b]);
  }
  if (v instanceof Uint8Array)
    return Buffer.concat([head(2, v.length), Buffer.from(v)]);
  if (v instanceof Map)
    return Buffer.concat([
      head(5, v.size),
      ...[...v].flatMap(([k, x]) => [cbor(k), cbor(x)]),
    ]);
  throw new Error("type CBOR non prévu");
}

/** `rpId` : le domaine de la clé ; `origine` : la page qui la crée ou s'en sert, sauf mention contraire. */
export function authentificateurLogiciel(rpId: string, origine: string) {
  const { privateKey, publicKey } = generateKeyPairSync("ec", {
    namedCurve: "P-256",
  });
  const jwk = publicKey.export({ format: "jwk" });
  const id = randomBytes(32);
  let compteur = 0;
  const donnees = (flags: number, attestee?: Buffer) => {
    const c = Buffer.alloc(4);
    c.writeUInt32BE(compteur);
    return Buffer.concat([
      sha256(rpId),
      Buffer.from([flags]),
      c,
      ...(attestee ? [attestee] : []),
    ]);
  };
  const client = (type: string, challenge: string, origin: string) =>
    Buffer.from(
      JSON.stringify({ type, challenge, origin, crossOrigin: false }),
    );
  return {
    id: b64u(id),
    /** La réponse de `navigator.credentials.create()`, telle que la page l'envoie. */
    creer(challenge: string, origin = origine) {
      const cose = new Map<number, unknown>([
        [1, 2],
        [3, -7],
        [-1, 1],
        [-2, Buffer.from(jwk.x!, "base64url")],
        [-3, Buffer.from(jwk.y!, "base64url")],
      ]);
      const attestee = Buffer.concat([
        Buffer.alloc(16),
        Buffer.from([id.length >> 8, id.length & 255]),
        id,
        cbor(cose),
      ]);
      // présence, vérification de la personne, clé sauvegardée (trousseau), données de la clé
      const authData = donnees(0x01 | 0x04 | 0x08 | 0x10 | 0x40, attestee);
      return {
        id: b64u(id),
        rawId: b64u(id),
        type: "public-key" as const,
        response: {
          clientDataJSON: b64u(client("webauthn.create", challenge, origin)),
          attestationObject: b64u(
            cbor(
              new Map<string, unknown>([
                ["fmt", "none"],
                ["attStmt", new Map()],
                ["authData", authData],
              ]),
            ),
          ),
          transports: ["internal" as const],
        },
        clientExtensionResults: {},
        authenticatorAttachment: "platform" as const,
      };
    },
    /** La réponse de `navigator.credentials.get()`. */
    signer(challenge: string, origin = origine) {
      compteur++;
      const authData = donnees(0x01 | 0x04 | 0x08 | 0x10);
      const clientData = client("webauthn.get", challenge, origin);
      return {
        id: b64u(id),
        rawId: b64u(id),
        type: "public-key" as const,
        response: {
          clientDataJSON: b64u(clientData),
          authenticatorData: b64u(authData),
          signature: b64u(
            sign(
              "sha256",
              Buffer.concat([authData, sha256(clientData)]),
              privateKey,
            ),
          ),
        },
        clientExtensionResults: {},
        authenticatorAttachment: "platform" as const,
      };
    },
  };
}

/** Les cookies qu'une réponse pose, comme le navigateur les renverrait (« nom=valeur »). */
export const cookiesDe = (res: Response) =>
  res.headers.getSetCookie().map((c) => c.split(";")[0]!);
