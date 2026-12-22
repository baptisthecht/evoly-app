import "server-only";
import { getAuthenticatorName } from "@better-auth/passkey";
import { toLocale } from "@evoly/i18n";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { EVOLY_REPLY_TO, eventWhen } from "@/server/email/kit";
import { sendEmail } from "@/server/email/send";
import {
  passkeyAddedEmail,
  passkeyRemovedEmail,
} from "@/server/email/templates";

/**
 * RG-AUTH-13 : les clés d'accès d'un compte, vues et retirées dans Compte > Sécurité seulement (la page et son action
 * passent par la double authentification de qui l'a activée) ; un e-mail prévient à chaque ajout et à chaque retrait,
 * avec l'appareil d'où il a été fait (l'indice utile en cas d'intrusion).
 */

/** Le nom montré d'une clé : l'appareil de son ajout, sinon son gestionnaire (« Google Password Manager »), sinon rien. */
export const passkeyDevice = (key: {
  name: string | null;
  aaguid: string | null;
}): string | null =>
  key.name || getAuthenticatorName(key.aaguid ?? undefined) || null;

/** Les clés d'un compte, la plus récente d'abord. */
export async function listPasskeys(userId: string) {
  const keys = await db.passkey.findMany({
    where: { userId },
    select: { id: true, name: true, aaguid: true, createdAt: true },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
  });
  return keys.map((key) => ({
    id: key.id,
    device: passkeyDevice(key),
    createdAt: key.createdAt,
  }));
}

/**
 * Retire une clé du compte, jamais celle d'un autre, puis prévient par e-mail, avec l'appareil d'où elle a été retirée
 * (`device`, lu dans la requête). Une clé déjà retirée (ou d'un autre compte) ne change rien et n'envoie rien : false.
 */
export async function removePasskey(
  userId: string,
  passkeyId: string,
  device: string | null,
) {
  const key = await db.passkey.findFirst({
    where: { id: passkeyId, userId },
    select: { id: true },
  });
  if (!key) return false;
  const { count } = await db.passkey.deleteMany({
    where: { id: key.id, userId },
  });
  if (!count) return false;
  await notifyPasskeyChange("removed", userId, device);
  return true;
}

/**
 * L'e-mail d'un ajout ou d'un retrait, dans la langue et le fuseau du compte, avec l'appareil d'où il a été fait (null :
 * la ligne disparaît) et la date comme dans les autres e-mails ; un échec d'envoi n'annule rien.
 */
export async function notifyPasskeyChange(
  kind: "added" | "removed",
  userId: string,
  device: string | null,
  at = new Date(),
) {
  try {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { email: true, locale: true, timezone: true },
    });
    if (!user) return;
    const locale = toLocale(user.locale);
    const mail = {
      locale,
      device,
      when: eventWhen(at, user.timezone ?? "Europe/Brussels", locale),
      securityUrl: `${env().NEXT_PUBLIC_APP_URL}/compte/securite`,
    };
    await sendEmail({
      to: user.email,
      ...(kind === "added"
        ? passkeyAddedEmail(mail)
        : passkeyRemovedEmail(mail)),
      template: `account.passkey_${kind}`,
      category: "TRANSACTIONAL",
      locale,
      replyTo: EVOLY_REPLY_TO,
    });
  } catch (e) {
    console.error("e-mail de clé d'accès non envoyé", e);
  }
}
