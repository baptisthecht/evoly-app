import {
  CONSENT_COOKIE,
  EVENT_COOKIE,
  parseAcquisition,
  parseConsent,
  parseEvents,
  SOURCE_COOKIE,
  type Acquisition,
  type TrackedEvent,
} from "@evoly/core";
import { Prisma } from "@evoly/db";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

/** Source de la première visite, lue dans le cookie (bornée, champs connus seulement) ; aucune si absente ou illisible. */
export async function readAcquisition(): Promise<Acquisition | null> {
  return parseAcquisition((await cookies()).get(SOURCE_COOKIE)?.value);
}

/**
 * Depuis evoly.me/start, l'accord aux cookies vient parfois après la création : l'origine, connue à une étape suivante,
 * complète l'organisation née le jour même sans elle, si la visite est celle de son propriétaire (un membre invité est
 * arrivé autrement). Une origine déjà gardée ne change jamais (RG-RGPD-08).
 */
export async function completeAcquisition(
  organizationId: string,
  userId: string,
) {
  const acquisition = await readAcquisition();
  if (!acquisition) return;
  await db.organization.updateMany({
    where: {
      id: organizationId,
      acquisition: { equals: Prisma.DbNull },
      createdAt: { gt: new Date(Date.now() - 24 * 3600_000) },
      members: { some: { userId, role: { systemKey: "OWNER" } } },
    },
    data: { acquisition: acquisition as unknown as Prisma.InputJsonValue },
  });
}

/**
 * Un compte que la connexion en cours vient de faire naître sur evoly.me/start (code, Google ou Apple) : son inscription
 * est à transmettre avec sa première organisation. Un compte inscrit dans l'application s'est connecté plus tard qu'il
 * n'est né, et elle l'a déjà transmise.
 */
export async function justSignedUp(user: {
  id: string;
  createdAt: Date;
  signedInAt: Date;
}) {
  const born = user.createdAt.getTime();
  if (born < Date.now() - 15 * 60_000) return false;
  if (user.signedInAt.getTime() - born > 5_000) return false;
  return (
    (await db.organizationMember.count({ where: { userId: user.id } })) === 0
  );
}

/**
 * Événement confirmé par le serveur, transmis à la page suivante par un cookie de dix minutes : elle l'envoie à Google
 * Analytics et Google Ads seulement si l'internaute y a consenti, puis l'efface.
 */
export async function queueTrackedEvent(event: TrackedEvent) {
  const jar = await cookies();
  const consent = parseConsent(jar.get(CONSENT_COOKIE)?.value);
  if (!consent?.analytics && !consent?.ads) return; // sans consentement, aucun cookie de mesure
  const events = [
    ...new Set([...parseEvents(jar.get(EVENT_COOKIE)?.value), event]),
  ];
  jar.set(EVENT_COOKIE, events.join(","), {
    maxAge: 600,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: false,
  });
}
