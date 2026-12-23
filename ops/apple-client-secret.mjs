#!/usr/bin/env node
// Connexion avec Apple (docs/DEPLOIEMENT.md) : génère AUTH_APPLE_SECRET, le « client secret » qu'Apple exige à la
// place d'un mot de passe fixe. C'est un jeton JWT signé en ES256 avec la clé privée .p8 de « Sign in with Apple » :
// iss = Team ID, sub = Services ID (AUTH_APPLE_ID), aud = https://appleid.apple.com, kid = Key ID ; Apple le refuse
// au-delà de 6 mois, d'où 180 jours au plus. À renouveler avant son expiration (rappel dans docs/A_FAIRE.md).
//
// Usage :
//   node ops/apple-client-secret.mjs --team-id ABCDE12345 --key-id XYZ987WVU6 \
//     --services-id me.evoly.app.signin --key ~/Downloads/AuthKey_XYZ987WVU6.p8 [--days 180] [--copier]
// Affiche le secret (à mettre dans AUTH_APPLE_SECRET) et sa date d'expiration. Avec --copier (Mac) : le demande d'abord à
// Apple, puis met les deux lignes du .env dans le presse-papiers sans les afficher. Aucune dépendance : Node seul.
import { execFileSync } from "node:child_process";
import { createPrivateKey, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { pathToFileURL } from "node:url";

/** Durée maximale acceptée par Apple : 6 mois ; Evoly s'arrête à 180 jours. */
export const MAX_DAYS = 180;

const b64url = (data) =>
  Buffer.from(typeof data === "string" ? data : JSON.stringify(data)).toString(
    "base64url",
  );

/**
 * Jeton signé ES256 (signature JOSE : r || s, 64 octets). `now` en secondes depuis l'époque Unix.
 * Renvoie le jeton et sa date d'expiration.
 */
export function appleClientSecret({
  teamId,
  keyId,
  servicesId,
  privateKeyPem,
  days = MAX_DAYS,
  now = Math.floor(Date.now() / 1000),
}) {
  for (const [name, value, pattern] of [
    ["Team ID", teamId, /^[A-Z0-9]{10}$/],
    ["Key ID", keyId, /^[A-Z0-9]{10}$/],
    ["Services ID", servicesId, /^[A-Za-z0-9.-]+$/],
  ])
    if (typeof value !== "string" || !pattern.test(value))
      throw new Error(`${name} invalide : ${value ?? "(absent)"}`);
  if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS)
    throw new Error(`Durée invalide : ${days} jours (de 1 à ${MAX_DAYS})`);
  const key = createPrivateKey(privateKeyPem);
  if (key.asymmetricKeyType !== "ec")
    throw new Error(
      "La clé .p8 attendue est une clé EC (P-256) de « Sign in with Apple »",
    );
  const exp = now + days * 86_400;
  const header = { alg: "ES256", kid: keyId, typ: "JWT" };
  const payload = {
    iss: teamId,
    iat: now,
    exp,
    aud: "https://appleid.apple.com",
    sub: servicesId,
  };
  const signingInput = `${b64url(header)}.${b64url(payload)}`;
  const signature = sign("sha256", Buffer.from(signingInput), {
    key,
    dsaEncoding: "ieee-p1363",
  }).toString("base64url");
  return {
    token: `${signingInput}.${signature}`,
    expiresAt: new Date(exp * 1000),
  };
}

/**
 * Apple reconnaît-il ce secret ? On lui présente un jeton de renouvellement inventé : il le refuse toujours, par
 * « invalid_client » si le secret est faux (vérifié avec une clé inventée), par « invalid_grant » s'il l'a reconnu. Un
 * code de connexion inventé ne prouverait rien : Apple répond « invalid_grant » sans regarder le secret. Renvoie null
 * quand le secret est accepté, sinon la raison donnée par Apple.
 */
export async function appleRefusal({ servicesId, token }) {
  const res = await fetch("https://appleid.apple.com/auth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: servicesId,
      client_secret: token,
      grant_type: "refresh_token",
      refresh_token: `r${"a".repeat(32)}.0.rtxz.${"b".repeat(22)}`,
    }),
  });
  const { error } = await res.json().catch(() => ({}));
  return error === "invalid_grant" ? null : (error ?? `HTTP ${res.status}`);
}

const FLAGS = new Set(["copier"]);

function args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const [k, inline] = a.slice(2).split("=", 2);
    out[k] = FLAGS.has(k) ? true : (inline ?? argv[++i]);
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const a = args(process.argv.slice(2));
  const keyPath = (a.key ?? "").replace(/^~(?=\/)/, homedir());
  if (!a["team-id"] || !a["key-id"] || !a["services-id"] || !keyPath) {
    console.error(
      "Usage : node ops/apple-client-secret.mjs --team-id <Team ID> --key-id <Key ID> --services-id <Services ID> --key <AuthKey_….p8> [--days 180] [--copier]",
    );
    process.exit(1);
  }
  try {
    const { token, expiresAt } = appleClientSecret({
      teamId: a["team-id"],
      keyId: a["key-id"],
      servicesId: a["services-id"],
      privateKeyPem: readFileSync(keyPath, "utf8"),
      days: a.days ? Number(a.days) : MAX_DAYS,
    });
    if (a.copier) {
      const refusal = await appleRefusal({
        servicesId: a["services-id"],
        token,
      });
      if (refusal)
        throw new Error(
          `Apple refuse ce secret (${refusal}) : vérifiez le Services ID, le Key ID et le Team ID, et que la clé et le Services ID portent bien « Sign in with Apple ». Rien n'a été copié.`,
        );
      execFileSync("pbcopy", {
        input: `AUTH_APPLE_ID=${a["services-id"]}\nAUTH_APPLE_SECRET=${token}\n`,
      });
      console.log(
        "Apple accepte ce secret. Les deux lignes du .env sont dans le presse-papiers (elles ne s'affichent pas ici).",
      );
    } else console.log(`AUTH_APPLE_SECRET=${token}`);
    console.log(
      `Expire le ${expiresAt.toISOString().slice(0, 10)} (${expiresAt.toUTCString()}) : à renouveler avant, puis redéployer.`,
    );
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
