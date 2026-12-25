import "server-only";
import type { User } from "@evoly/db";
import { after } from "next/server";
import { db } from "@/lib/db";
import { POSTHOG_INGEST, posthogKey } from "@/lib/posthog";
import { safeError } from "@/lib/redact";

/**
 * Étapes du parcours d'un organisateur, de l'inscription au premier billet vendu, envoyées par le serveur à PostHog
 * (docs/TRACKING.md, RG-RGPD-05) : rien n'est lu ni déposé sur l'appareil, elles sont donc comptées pour tout le monde,
 * sauf les comptes de test (RG-RGPD-07).
 */
export type FunnelEvent =
  | "sign_up"
  | "email_verified"
  | "organization_created"
  | "event_created"
  | "event_published"
  | "payments_connected"
  | "payments_ready"
  | "first_ticket_sold";

function appHost(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL ?? "").hostname;
  } catch {
    return "";
  }
}

/** PostHog configuré pour cette application (production d'Evoly, ou clé fournie) ; sinon rien n'est calculé ni envoyé. */
export const productAnalyticsEnabled = () => !!posthogKey(appHost());

/** Ce qu'il faut lire d'un compte pour savoir s'il compte dans les statistiques. */
export const TEST_ACCOUNT = { isTest: true, platformRole: true } as const;
/** Compte de test (RG-RGPD-07) : marqué comme tel, ou de l'équipe Evoly. */
export const isTestAccount = (
  u: Pick<User, keyof typeof TEST_ACCOUNT>,
): boolean => u.isTest || u.platformRole !== "NONE";

/**
 * Étape envoyée au nom du compte (son identifiant interne, jamais son adresse e-mail), après la réponse : la page
 * n'attend jamais PostHog et une panne de PostHog ne bloque rien. Hors d'une requête (tâche, test) : envoi direct.
 */
export function captureFunnelEvent(
  event: FunnelEvent,
  userId: string | null | undefined,
  properties: Record<string, string | number | boolean | null> = {},
): void {
  const key = posthogKey(appHost());
  if (!key || !userId) return;
  const body = JSON.stringify({
    api_key: key,
    event,
    distinct_id: userId,
    properties,
    timestamp: new Date().toISOString(),
  });
  const send = async () => {
    try {
      // lu au moment de l'envoi : l'étape d'un webhook arrive bien après l'inscription, l'étiquette aussi
      const user = await db.user.findUnique({
        where: { id: userId },
        select: TEST_ACCOUNT,
      });
      if (user && isTestAccount(user)) return;
      const r = await fetch(`${POSTHOG_INGEST}/i/v0/e/`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        signal: AbortSignal.timeout(5000),
      });
      if (!r.ok) console.error("PostHog", event, r.status);
    } catch (err) {
      console.error("PostHog", event, safeError(err));
    }
  };
  try {
    after(send);
  } catch {
    void send();
  }
}

/** Créateur d'une organisation (son premier membre) : la personne suivie pour les étapes qui ne viennent pas d'un clic. */
export async function organizationCreator(
  organizationId: string,
): Promise<string | null> {
  if (!productAnalyticsEnabled()) return null;
  const m = await db.organizationMember.findFirst({
    where: { organizationId },
    orderBy: [{ joinedAt: "asc" }, { id: "asc" }],
    select: { userId: true },
  });
  return m?.userId ?? null;
}
