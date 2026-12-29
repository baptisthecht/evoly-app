import { execFileSync, spawnSync } from "node:child_process";
import {
  createHash,
  createPrivateKey,
  generateKeyPairSync,
  verify,
  X509Certificate,
} from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signManifest } from "@/server/wallet/signature";

const rid = () => Math.random().toString(36).slice(2, 10);
const dir = mkdtempSync(join(tmpdir(), "wallet-signature-"));
const openssl = (command: string, subject: string[] = []) =>
  execFileSync("openssl", [...command.split(" "), ...subject], {
    cwd: dir,
    stdio: "ignore",
  });
const read = (name: string) => readFileSync(join(dir, name), "utf8");

// une autorité et un certificat qu'elle signe, comme WWDR et celui du type de pass ; des noms accentués et un numéro de
// série dont le premier bit est à 1, là où un réencodage se trompe
openssl(
  "req -x509 -newkey rsa:2048 -nodes -keyout ca.key -out ca.pem -days 1 -utf8",
  ["-subj", "/CN=Autorité d’essai/OU=Essais/O=Évoly/C=FR"],
);
openssl("req -new -newkey rsa:2048 -nodes -keyout key.pem -out csr.pem -utf8", [
  "-subj",
  "/CN=Pass Type ID: pass.me.evoly.test/O=Société d’essai",
]);
openssl(
  "x509 -req -in csr.pem -CA ca.pem -CAkey ca.key -set_serial 0xF1A2B3C4D5E6F708 -days 1 -out cert.pem",
);
const signer = {
  certPem: read("cert.pem"),
  keyPem: read("key.pem"),
  wwdrPem: read("ca.pem"),
};
const cert = new X509Certificate(signer.certPem);
const manifest = Buffer.from('{"pass.json":"é"}\n');
const sign = (over: Partial<Parameters<typeof signManifest>[1]> = {}) =>
  Buffer.from(signManifest(manifest, { ...signer, ...over }));

/** Les éléments DER placés bout à bout : lecteur propre au test, sans rien reprendre du code vérifié. */
function elements(bytes: Buffer) {
  const list: Array<{ tag: number; raw: Buffer; content: Buffer }> = [];
  for (let at = 0; at < bytes.length;) {
    let start = at + 2;
    let length = bytes[at + 1]!;
    if (length > 0x7f) {
      start += length - 0x80;
      length = Number(`0x${bytes.toString("hex", at + 2, start)}`);
    }
    list.push({
      tag: bytes[at]!,
      raw: bytes.subarray(at, start + length),
      content: bytes.subarray(start, start + length),
    });
    at = start + length;
  }
  return list;
}

/** Les mêmes en clair, une ligne par élément : étiquette et valeur en hexadécimal, décalées selon la profondeur. */
const outline = (bytes: Buffer, depth = 0): string[] =>
  elements(bytes).flatMap(({ tag, content }) => {
    const line = `${"  ".repeat(depth)}${tag.toString(16).padStart(2, "0")}`;
    return tag & 0x20
      ? [line, ...outline(content, depth + 1)]
      : [`${line} ${content.toString("hex")}`.trimEnd()];
  });

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["Date"],
    now: new Date("2027-01-02T03:04:05.678Z"),
  });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("signature du manifeste d'un pass Apple (US-POST-03)", () => {
  it("enveloppe PKCS#7 champ par champ : pas de manifeste, les certificats tels quels, les attributs dans l'ordre", () => {
    const hex = (v: string) => Buffer.from(v).toString("hex");
    const digest = createHash("sha256").update(manifest).digest("hex");
    const wwdr = new X509Certificate(signer.wwdrPem);
    const lines = outline(sign());
    expect(lines.pop()).toMatch(/^ {10}04 [0-9a-f]{512}$/); // la signature, vérifiée au test suivant
    expect(lines).toEqual([
      "30",
      "  06 2a864886f70d010702", // signedData
      "  a0",
      "    30",
      "      02 01",
      "      31",
      "        30",
      "          06 608648016503040201", // sha256
      "          05",
      "      30",
      "        06 2a864886f70d010701", // data, sans contenu : signature détachée
      "      a0",
      ...outline(cert.raw, 4),
      ...outline(wwdr.raw, 4),
      "      31",
      "        30",
      "          02 01",
      "          30",
      "            30", // le nom de l'autorité comme dans le certificat, chaque accent encodé une seule fois
      "              31",
      "                30",
      "                  06 550403",
      `                  0c ${hex("Autorité d’essai")}`,
      "              31",
      "                30",
      "                  06 55040b",
      `                  0c ${hex("Essais")}`,
      "              31",
      "                30",
      "                  06 55040a",
      `                  0c ${hex("Évoly")}`,
      "              31",
      "                30",
      "                  06 550406",
      `                  13 ${hex("FR")}`,
      "            02 00f1a2b3c4d5e6f708",
      "          30",
      "            06 608648016503040201",
      "            05",
      "          a0",
      "            30",
      "              06 2a864886f70d010903", // contentType
      "              31",
      "                06 2a864886f70d010701",
      "            30",
      "              06 2a864886f70d010904", // messageDigest
      "              31",
      `                04 ${digest}`,
      "            30",
      "              06 2a864886f70d010905", // signingTime
      "              31",
      `                17 ${hex("270102030405Z")}`,
      "          30",
      "            06 2a864886f70d010101", // rsaEncryption
      "            05",
    ]);
  });

  it("signature des attributs, rangés dans un SET, vérifiée par la clé publique du certificat", () => {
    let signerInfo: Buffer = sign();
    for (const i of [0, 1, 0, 4, 0])
      signerInfo = elements(signerInfo)[i]!.content;
    const [, , , attributes, , signature] = elements(signerInfo);
    const signed = Buffer.from(attributes!.raw);
    signed[0] = 0x31;
    const valid = () =>
      verify("sha256", signed, cert.publicKey, signature!.content);
    expect(valid()).toBe(true);
    signed[signed.length - 2]! ^= 1; // une seconde de plus ou de moins
    expect(valid()).toBe(false);
  });

  it("acceptée par OpenSSL jusqu'à l'autorité, refusée dès qu'un octet du manifeste change", () => {
    writeFileSync(join(dir, "signature"), sign());
    const accepted = (content: Buffer) => {
      writeFileSync(join(dir, "manifest"), content);
      const args =
        "smime -verify -binary -inform DER -in signature -content manifest -CAfile ca.pem";
      return spawnSync("openssl", args.split(" "), { cwd: dir }).status === 0;
    };
    expect(accepted(manifest)).toBe(true);
    const altered = Buffer.from(manifest);
    altered[5]! ^= 1;
    expect(accepted(altered)).toBe(false);
  });

  it("clé chiffrée, au format actuel comme à l'ancien : la même signature qu'avec la clé nue", () => {
    for (const type of ["pkcs8", "pkcs1"] as const) {
      const passphrase = rid();
      const keyPem = createPrivateKey(signer.keyPem)
        .export({ type, format: "pem", cipher: "aes-256-cbc", passphrase })
        .toString();
      expect(keyPem).toContain("ENCRYPTED");
      expect(sign({ keyPem, passphrase })).toEqual(sign());
    }
    expect(sign({ passphrase: "" })).toEqual(sign()); // variable présente mais vide dans le .env
  });

  it("PEM recopié à la main, retours à la ligne perdus ou signe collé à la fin : la même signature", () => {
    for (const copy of [
      (pem: string) => pem.replace(/\n/g, " "),
      (pem: string) => `${pem.trimEnd()}%`,
    ])
      expect(
        sign({
          certPem: copy(signer.certPem),
          keyPem: copy(signer.keyPem),
          wwdrPem: copy(signer.wwdrPem),
        }),
      ).toEqual(sign());
  });

  it("clé illisible : toujours la même erreur, sans rien de la clé ni de la phrase secrète", () => {
    const passphrase = rid();
    const pem = { type: "pkcs8", format: "pem" } as const;
    const keyPem = createPrivateKey(signer.keyPem)
      .export({ ...pem, cipher: "aes-256-cbc", passphrase })
      .toString();
    const ec = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey;
    const failure = (wrong: Parameters<typeof sign>[0]) => {
      try {
        sign(wrong);
      } catch (error) {
        return error;
      }
    };
    for (const wrong of [
      { keyPem, passphrase: `${passphrase}x` },
      { keyPem, passphrase: "" },
      { keyPem },
      { keyPem: signer.keyPem.slice(0, 400) },
      { keyPem: signer.certPem },
      { keyPem: ec.export(pem).toString() }, // lisible, mais l'enveloppe annonce une signature RSA
    ]) {
      const error = failure(wrong);
      expect(error).toEqual(new Error("clé du certificat Apple illisible"));
      expect(error).not.toHaveProperty("cause"); // celle d'OpenSSL n'a rien à faire dans un journal
    }
  });
});
