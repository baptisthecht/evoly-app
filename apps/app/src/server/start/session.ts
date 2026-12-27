import "server-only";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { twoFactorSatisfied } from "@/server/twoFactor";

export type StartUser = {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
  /** Début de la connexion en cours. */
  signedInAt: Date;
};

/**
 * Compte connecté pour un appel du parcours de création : adresse vérifiée (le code, Google et Apple la vérifient), et
 * double authentification faite si elle est activée (US-AUTH-06) : un code reçu par e-mail ne la remplace pas.
 */
export async function startUser(
  request: Request,
): Promise<
  | { ok: true; user: StartUser }
  | { ok: false; error: "UNAUTHENTICATED" | "TWO_FACTOR_REQUIRED" }
> {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session || !session.user.emailVerified)
    return { ok: false, error: "UNAUTHENTICATED" };
  const u = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, twoFactorEnabled: true, createdAt: true },
  });
  if (!u) return { ok: false, error: "UNAUTHENTICATED" };
  if (!(await twoFactorSatisfied(u, session.session.id)))
    return { ok: false, error: "TWO_FACTOR_REQUIRED" };
  return {
    ok: true,
    user: {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      createdAt: u.createdAt,
      signedInAt: new Date(session.session.createdAt),
    },
  };
}

/** Organisations où le compte peut créer un événement, la plus ancienne d'abord. */
export async function organizationsForStart(userId: string) {
  const members = await db.organizationMember.findMany({
    where: {
      userId,
      status: "ACTIVE",
      organization: { status: "ACTIVE", deletedAt: null },
    },
    orderBy: { joinedAt: "asc" },
    select: {
      role: { select: { permissions: true } },
      organization: {
        select: {
          id: true,
          slug: true,
          name: true,
          _count: { select: { events: { where: { deletedAt: null } } } },
        },
      },
    },
  });
  return members
    .filter((m) => m.role.permissions.includes("EVENTS_CREATE"))
    .map((m) => ({
      id: m.organization.id,
      slug: m.organization.slug,
      name: m.organization.name,
      events: m.organization._count.events,
    }));
}
