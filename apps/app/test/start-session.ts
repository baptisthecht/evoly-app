import { readFile, readdir } from "node:fs/promises";
import { expect } from "vitest";
import * as authRoute from "@/app/api/auth/[...all]/route";
import { db } from "@/lib/db";

/**
 * Appels du site vitrine (evoly.me/start) vers l'app, rejoués tels quels dans les tests, sans navigateur (RG-AUTH-10).
 * Le fichier de test garde sa simulation de `next/headers`.
 */
export const APP = process.env.BETTER_AUTH_URL ?? "http://localhost:3001";
export const SITE = new URL(
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
).origin;
export const rid = () => Math.random().toString(36).slice(2, 10);
// une adresse IP au hasard par appel : la limite des demandes par IP (RG-AUTH-09) ne mélange ni les tests ni deux
// séries lancées dans le même quart d'heure
export const ip = () =>
  `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 256)).join(".")}`;

/** En-têtes qu'un navigateur ajoute : evoly.me et app.evoly.me sont le même site. */
export function browserHeaders(
  origin: string,
  locale = "nl",
  fetchSite = origin === SITE ? "same-site" : "cross-site",
): Record<string, string> {
  return {
    "content-type": "application/json",
    origin,
    "sec-fetch-site": fetchSite,
    "sec-fetch-mode": "cors",
    "sec-fetch-dest": "empty",
    "x-evoly-locale": locale,
    "x-forwarded-for": ip(),
  };
}

/** Un appel de la connexion (`/api/auth/…`), depuis le site par défaut ; `cookie` : ceux que l'appareil porte déjà. */
export const call = (
  path: string,
  body: unknown,
  origin = SITE,
  cookie?: string,
) =>
  authRoute.POST(
    new Request(`${APP}/api/auth${path}`, {
      method: "POST",
      headers: { ...browserHeaders(origin), ...(cookie && { cookie }) },
      body: JSON.stringify(body),
    }),
  );

/** Le dernier code envoyé à une adresse, lu dans la boîte d'envoi locale. */
export async function lastCode(to: string): Promise<string> {
  const msg = await db.emailMessage.findFirstOrThrow({
    where: { toEmail: to, template: "account.sign_in_code" },
    orderBy: { queuedAt: "desc" },
    select: { id: true, subject: true },
  });
  const dir = process.env.EMAIL_OUTBOX_DIR!;
  const file = (await readdir(dir)).find(
    (f) => f.includes(msg.id) && f.endsWith(".json"),
  )!;
  const mail = JSON.parse(await readFile(`${dir}/${file}`, "utf8")) as {
    text: string;
  };
  const m = /(\d{3})\s(\d{3})/.exec(mail.text)!; // une espace, insécable dans l'e-mail de la nouvelle charte
  expect(msg.subject).toMatch(new RegExp(`${m[1]}\\s${m[2]}`)); // l'objet aussi
  return m[1]! + m[2]!;
}

/** Un compte créé et connecté par un code reçu par e-mail : son cookie de session d'app.evoly.me. */
export async function signedIn(email = `start.${rid()}@exemple.be`) {
  expect(
    (await call("/email-otp/send-verification-otp", { email, type: "sign-in" }))
      .status,
  ).toBe(200);
  const res = await call("/sign-in/email-otp", {
    email,
    otp: await lastCode(email),
  });
  expect(res.status).toBe(200);
  const cookie = (res.headers.get("set-cookie") ?? "").split(";")[0]!;
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  return { email, cookie, user };
}
