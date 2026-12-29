import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import {
  CoreError,
  effectivePlan,
  normalizeShortCode,
  ratePercent,
  type RiskSignal,
  riskSignals,
  renewsWithMollie,
} from "@evoly/core";
import { toLocale } from "@evoly/i18n";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { audit } from "./audit";
import { organizationSuspendedEmail } from "./email/accountMails";
import { EVOLY_REPLY_TO } from "./email/kit";
import { sendEmail } from "./email/send";
import { eraseOrganization } from "./organization";
import { sendOrderConfirmation } from "./orders";
import { isTestAccount } from "./productAnalytics";
import { settleResale } from "./resale";
import { getSession } from "./session";
import { twoFactorSatisfied } from "./twoFactor";
export { decryptSecret, encryptSecret, totpFor } from "./twoFactor";

// -- accès : équipe Evoly, double authentification obligatoire (module commun twoFactor.ts) --

const SUPPORT_COOKIE = "evoly_support_view";
const sign = (purpose: string, value: string) =>
  createHmac("sha256", `${purpose}:${env().BETTER_AUTH_SECRET}`)
    .update(value)
    .digest("base64url");
const same = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const secure = () => env().NEXT_PUBLIC_APP_URL.startsWith("https");

/** Membre de l'équipe Evoly connecté, et si sa double authentification est validée pour cette session. */
export async function currentStaff() {
  const s = await getSession();
  if (!s?.user) return null;
  const user = await db.user.findUnique({
    where: { id: s.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      platformRole: true,
      twoFactorEnabled: true,
    },
  });
  if (!user || user.platformRole === "NONE") return null;
  return {
    user,
    sessionId: s.session.id,
    verified:
      user.twoFactorEnabled && (await twoFactorSatisfied(user, s.session.id)),
  };
}
export type Staff = NonNullable<Awaited<ReturnType<typeof currentStaff>>>;

/** Pages et actions du back-office : 404 hors équipe Evoly, double authentification exigée, ADMIN pour agir. */
export async function requireStaff(
  level: "SUPPORT" | "ADMIN" = "SUPPORT",
): Promise<Staff> {
  const st = await currentStaff();
  if (!st) notFound();
  if (!st.verified)
    redirect(st.user.twoFactorEnabled ? "/2fa?next=/admin" : "/admin/2fa");
  if (level === "ADMIN" && st.user.platformRole !== "ADMIN") notFound();
  return st;
}

// -- recherche, fiches, tableau de bord --

/** Recherche : organisations, utilisateurs, événements, commandes, billets, annonces de revente. */
export async function platformSearch(q: string) {
  const t = q.trim();
  if (t.length < 2) return null;
  const ci = { contains: t, mode: "insensitive" as const };
  const [organizations, users, events, orders, tickets, listings] =
    await Promise.all([
      db.organization.findMany({
        where: {
          OR: [
            { name: ci },
            { slug: ci },
            { subdomain: ci },
            { legalName: ci },
          ],
        },
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          createdAt: true,
        },
        take: 10,
      }),
      db.user.findMany({
        where: { OR: [{ email: ci }, { name: ci }] },
        select: {
          id: true,
          email: true,
          name: true,
          platformRole: true,
          memberships: {
            select: { organization: { select: { id: true, name: true } } },
          },
        },
        take: 10,
      }),
      db.event.findMany({
        where: { OR: [{ title: ci }, { publicCode: t.toUpperCase() }] },
        select: {
          id: true,
          title: true,
          startsAt: true,
          status: true,
          organization: { select: { id: true, name: true } },
        },
        take: 10,
      }),
      db.order.findMany({
        where: {
          OR: [
            { reference: { contains: t.toUpperCase() } },
            { buyerEmail: ci },
          ],
        },
        select: {
          id: true,
          reference: true,
          buyerEmail: true,
          status: true,
          totalMinor: true,
          currency: true,
          organization: { select: { id: true, name: true } },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 10,
      }),
      db.ticket.findMany({
        where: { shortCode: normalizeShortCode(t) },
        select: {
          id: true,
          shortCode: true,
          status: true,
          order: {
            select: {
              id: true,
              reference: true,
              organization: { select: { id: true, name: true } },
            },
          },
        },
        take: 5,
      }),
      db.resaleListing.findMany({
        where: { OR: [{ linkCode: ci }, { sellerEmail: ci }] },
        select: {
          id: true,
          linkCode: true,
          status: true,
          priceMinor: true,
          event: {
            select: {
              title: true,
              organization: { select: { id: true, name: true } },
            },
          },
        },
        take: 5,
      }),
    ]);
  return { organizations, users, events, orders, tickets, listings };
}

const COUNTED = ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] as const;

/** Fiche organisation : offre, compte Mollie, événements, volumes, frais de service, remboursements, litiges, journal d'audit. */
export async function organizationSheet(id: string, now = new Date()) {
  const org = await db.organization.findUnique({
    where: { id },
    include: {
      subscription: true,
      mollieAccount: true,
      featureFlags: true,
      brand: { select: { primaryColor: true } }, // la marque de l'organisation, en tête de sa fiche
      _count: { select: { members: true, events: true } },
    },
  });
  if (!org) return null;
  const [
    sales,
    refunds,
    refundedOrders,
    disputes,
    openDisputes,
    failedListings,
    auditLog,
    events,
    maxPrice,
  ] = await Promise.all([
    db.order.aggregate({
      where: { organizationId: id, status: { in: [...COUNTED] } },
      _count: true,
      _sum: { totalMinor: true, serviceFeeMinor: true },
    }),
    db.refund.aggregate({
      where: {
        order: { organizationId: id },
        status: { in: ["SUCCEEDED", "PROCESSING"] },
      },
      _count: true,
      _sum: { amountMinor: true },
    }),
    db.order.count({
      where: {
        organizationId: id,
        status: { in: ["REFUNDED", "PARTIALLY_REFUNDED"] },
      },
    }),
    org.mollieAccount
      ? db.dispute.count({
          where: { accountId: org.mollieAccount.mollieOrganizationId },
        })
      : 0,
    org.mollieAccount
      ? db.dispute.count({
          where: {
            accountId: org.mollieAccount.mollieOrganizationId,
            status: { in: ["NEEDS_RESPONSE", "UNDER_REVIEW"] },
          },
        })
      : 0,
    db.resaleListing.findMany({
      where: { event: { organizationId: id }, status: "FAILED" },
      select: {
        id: true,
        linkCode: true,
        failureReason: true,
        priceMinor: true,
        event: { select: { title: true } },
      },
    }),
    db.auditLog.findMany({
      where: { organizationId: id },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 50,
    }),
    db.event.findMany({
      where: { organizationId: id },
      select: { id: true, title: true, startsAt: true, status: true },
      orderBy: { startsAt: "desc" },
      take: 10,
    }),
    db.ticketType.aggregate({
      where: { event: { organizationId: id } },
      _max: { priceMinor: true },
    }),
  ]);
  const risks: RiskSignal[] = riskSignals(
    {
      createdAt: org.createdAt,
      maxTicketPriceMinor: maxPrice._max.priceMinor ?? 0,
      paidOrders: sales._count,
      disputes,
      refundedOrders,
    },
    now,
  );
  return {
    org,
    sales: {
      orders: sales._count,
      grossMinor: sales._sum.totalMinor ?? 0,
      serviceFeeMinor: sales._sum.serviceFeeMinor ?? 0,
    },
    refunds: {
      count: refunds._count,
      amountMinor: refunds._sum.amountMinor ?? 0,
    },
    disputes: { total: disputes, open: openDisputes },
    failedListings,
    auditLog,
    events,
    risks,
  };
}

/**
 * Tableau de bord : volumes, frais de service payés par les acheteurs (TVA comprise), organisations actives et celles
 * dont le compte Mollie est relié, taux de litiges et de remboursements.
 */
export async function platformDashboard(now = new Date()) {
  const d30 = new Date(now.getTime() - 30 * 86_400_000);
  const d90 = new Date(now.getTime() - 90 * 86_400_000);
  const [sales30, active, paid90, disputes90, refunded90] = await Promise.all([
    db.order.aggregate({
      where: { status: { in: [...COUNTED] }, paidAt: { gte: d30 } },
      _sum: { totalMinor: true, serviceFeeMinor: true },
      _count: true,
    }),
    db.order.groupBy({
      by: ["organizationId"],
      where: { status: { in: [...COUNTED] }, paidAt: { gte: d30 } },
    }),
    db.order.count({
      where: { status: { in: [...COUNTED] }, paidAt: { gte: d90 } },
    }),
    db.dispute.count({ where: { createdAt: { gte: d90 } } }),
    db.order.count({
      where: {
        status: { in: ["REFUNDED", "PARTIALLY_REFUNDED"] },
        paidAt: { gte: d90 },
      },
    }),
  ]);
  // compte Mollie relié (autorisation donnée, pas retirée) parmi les organisations actives
  const mollieLinked = await db.mollieAccount.count({
    where: {
      organizationId: { in: active.map((a) => a.organizationId) },
      disconnectedAt: null,
    },
  });
  // signaux de risque : candidats trouvés par requêtes ciblées (exhaustif), puis règles de riskSignals (source unique)
  const [newHighPrice, paidBy, refundedBy, disputesBy] = await Promise.all([
    db.organization.findMany({
      where: {
        createdAt: { gte: d30 },
        status: { not: "DELETED" },
        events: {
          some: { ticketTypes: { some: { priceMinor: { gte: 15_000 } } } },
        },
      },
      select: { id: true },
    }),
    db.order.groupBy({
      by: ["organizationId"],
      where: { status: { in: [...COUNTED] } },
      _count: { _all: true },
    }),
    db.order.groupBy({
      by: ["organizationId"],
      where: { status: { in: ["REFUNDED", "PARTIALLY_REFUNDED"] } },
      _count: { _all: true },
    }),
    db.dispute.groupBy({ by: ["accountId"], _count: { _all: true } }),
  ]);
  const accounts = await db.mollieAccount.findMany({
    where: { mollieOrganizationId: { in: disputesBy.map((d) => d.accountId) } },
    select: { mollieOrganizationId: true, organizationId: true },
  });
  const paid = new Map(paidBy.map((r) => [r.organizationId, r._count._all]));
  const refunded = new Map(
    refundedBy.map((r) => [r.organizationId, r._count._all]),
  );
  const disputesOf = new Map(
    accounts.map((a) => [
      a.organizationId,
      disputesBy.find((d) => d.accountId === a.mollieOrganizationId)?._count
        ._all ?? 0,
    ]),
  );
  const candidates = new Set<string>([
    ...newHighPrice.map((o) => o.id),
    ...[...disputesOf.keys()],
    ...[...refunded.keys()].filter((id) => (paid.get(id) ?? 0) >= 20),
  ]);
  const orgs = await db.organization.findMany({
    where: { id: { in: [...candidates] }, status: { not: "DELETED" } },
    select: {
      id: true,
      name: true,
      createdAt: true,
      brand: { select: { primaryColor: true } },
      events: {
        select: {
          ticketTypes: {
            select: { priceMinor: true },
            orderBy: { priceMinor: "desc" },
            take: 1,
          },
        },
      },
    },
  });
  const risky = orgs
    .map((o) => ({
      id: o.id,
      name: o.name,
      color: o.brand?.primaryColor ?? null,
      risks: riskSignals(
        {
          createdAt: o.createdAt,
          maxTicketPriceMinor: Math.max(
            0,
            ...o.events.flatMap((e) => e.ticketTypes.map((t) => t.priceMinor)),
          ),
          paidOrders: paid.get(o.id) ?? 0,
          disputes: disputesOf.get(o.id) ?? 0,
          refundedOrders: refunded.get(o.id) ?? 0,
        },
        now,
      ),
    }))
    .filter((r) => r.risks.length > 0);
  return {
    grossMinor: sales30._sum.totalMinor ?? 0,
    serviceFeeMinor: sales30._sum.serviceFeeMinor ?? 0,
    orders30: sales30._count,
    activeOrganizations: active.length,
    mollieLinked,
    disputeRate: ratePercent(disputes90, paid90),
    refundRate: ratePercent(refunded90, paid90),
    risky,
  };
}

/**
 * Liste des organisations du back-office (`/admin/organisations`) : les plus récentes d'abord, sans les supprimées
 * (1 000 au plus, triées et filtrées ensuite dans la page) ; pour chacune, sa couleur, son statut, son offre, son compte
 * Mollie, ses événements et ses ventes des 30 derniers jours.
 */
export async function platformOrganizations(now = new Date()) {
  const orgs = await db.organization.findMany({
    where: { status: { not: "DELETED" } },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    take: 1000,
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
      country: true,
      currency: true,
      timezone: true,
      createdAt: true,
      brand: { select: { primaryColor: true } },
      mollieAccount: { select: { disconnectedAt: true } },
      subscription: true,
      _count: { select: { events: true } },
    },
  });
  const sales = await db.order.groupBy({
    by: ["organizationId"],
    where: {
      organizationId: { in: orgs.map((o) => o.id) },
      status: { in: [...COUNTED] },
      paidAt: { gte: new Date(now.getTime() - 30 * 86_400_000) },
    },
    _sum: { totalMinor: true },
  });
  const sold = new Map(
    sales.map((r) => [r.organizationId, r._sum.totalMinor ?? 0]),
  );
  return orgs.map((o) => ({
    id: o.id,
    name: o.name,
    slug: o.slug,
    status: o.status,
    country: o.country,
    currency: o.currency,
    timezone: o.timezone,
    createdAt: o.createdAt,
    color: o.brand?.primaryColor ?? null,
    // relié : autorisation donnée, pas retirée (comme le tableau de bord)
    mollieLinked: !!o.mollieAccount && !o.mollieAccount.disconnectedAt,
    partner: effectivePlan(o.subscription, now) === "partner",
    events: o._count.events,
    sales30Minor: sold.get(o.id) ?? 0,
  }));
}

const SIGN_UP_METHODS: Record<string, string> = {
  google: "Google",
  apple: "Apple",
  credential: "Mot de passe",
};
/** Moyen d'inscription : le premier rattaché au compte ; sans aucun, un code reçu par e-mail (RG-AUTH-09). */
export const signUpMethodName = (provider: string | undefined) =>
  provider ? (SIGN_UP_METHODS[provider] ?? provider) : "Code par e-mail";

/**
 * Les personnes inscrites, les plus récentes d'abord (RG-ADM-04) : qui s'est inscrit, comment, et qui s'est arrêté avant
 * de créer son organisation.
 */
export async function platformAccounts() {
  const users = await db.user.findMany({
    where: { deletedAt: null },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    take: 1000,
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      platformRole: true,
      isTest: true,
      createdAt: true,
      lastLoginAt: true,
      accounts: {
        select: { providerId: true },
        orderBy: { createdAt: "asc" },
        take: 1,
      },
      // une connexion par Google ne met pas « lastLoginAt » à jour : la session, elle, suit chaque visite
      sessions: {
        select: { updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 1,
      },
      memberships: {
        where: {
          status: "ACTIVE",
          organization: { status: { not: "DELETED" } },
        },
        select: { organization: { select: { id: true, name: true } } },
        orderBy: { joinedAt: "asc" },
      },
    },
  });
  return users.map((u) => {
    const seen = [u.sessions[0]?.updatedAt, u.lastLoginAt]
      .filter((d): d is Date => !!d)
      .sort((a, b) => b.getTime() - a.getTime());
    const provider = u.accounts[0]?.providerId;
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      verified: u.emailVerified,
      staff: u.platformRole !== "NONE",
      test: isTestAccount(u),
      method: signUpMethodName(provider),
      createdAt: u.createdAt,
      lastSeenAt: seen[0] ?? null,
      organizations: u.memberships.map((m) => m.organization),
    };
  });
}

// -- actions (ADMIN), toutes journalisées --

const log = (
  st: Staff,
  action: string,
  organizationId: string | null,
  metadata?: Record<string, string | number | boolean | null>,
) =>
  audit({
    action,
    organizationId,
    actorType: "ADMIN",
    actorUserId: st.user.id,
    targetType: "Organization",
    targetId: organizationId ?? st.user.id,
    metadata,
  });

export async function suspendOrganization(
  st: Staff,
  id: string,
  reason: string,
) {
  const org = await db.organization.update({
    where: { id },
    data: { status: "SUSPENDED" },
  });
  await log(st, "platform.organization_suspended", id, { reason });
  const owner = await db.organizationMember.findFirst({
    where: { organizationId: id, role: { systemKey: "OWNER" } },
    include: { user: { select: { email: true } } },
  });
  const locale = toLocale(org.locale);
  if (owner)
    await sendEmail({
      to: owner.user.email,
      ...organizationSuspendedEmail({
        locale,
        organizationName: org.name,
        reason,
      }),
      template: "platform.suspended",
      category: "SERVICE",
      organizationId: id,
      replyTo: EVOLY_REPLY_TO,
      locale,
    }).catch(() => undefined);
}

/**
 * RG-ADM-03 : suppression d'une organisation depuis le back-office (organisations de test, demande d'un organisateur),
 * après saisie de son nom. Mêmes garde-fous et même effacement que pour le propriétaire (RG-ORG-06). Sur demande, les
 * comptes de ses membres qui n'appartiennent plus à aucune organisation sont supprimés aussi : identité effacée,
 * connexion impossible, adresse e-mail libérée. Jamais un compte du back-office, ni celui qui agit.
 */
export async function deleteOrganizationAsStaff(
  st: Staff,
  id: string,
  confirmation: string,
  opts: { withAccounts?: boolean } = {},
  now = new Date(),
): Promise<{ accounts: number }> {
  const org = await db.organization.findUnique({
    where: { id },
    select: {
      name: true,
      status: true,
      members: { select: { userId: true } },
    },
  });
  if (!org || org.status === "DELETED")
    throw new CoreError("ORGANIZATION_NOT_FOUND");
  if (confirmation.trim() !== org.name.trim())
    throw new CoreError("DELETE_CONFIRMATION_MISMATCH");
  await eraseOrganization(id, now);
  await log(st, "platform.organization_deleted", id, { name: org.name });
  if (!opts.withAccounts) return { accounts: 0 };
  const orphans = await db.user.findMany({
    where: {
      id: { in: org.members.map((m) => m.userId), not: st.user.id },
      platformRole: "NONE",
      deletedAt: null,
      memberships: { none: {} },
    },
    select: { id: true },
  });
  for (const u of orphans) {
    await db.$transaction([
      db.session.deleteMany({ where: { userId: u.id } }),
      db.account.deleteMany({ where: { userId: u.id } }),
      // la ligne du compte reste (anonymisée) : sans cela, une clé d'accès le reconnecterait (RG-AUTH-11)
      db.passkey.deleteMany({ where: { userId: u.id } }),
      db.user.update({
        where: { id: u.id },
        data: {
          name: "Compte supprimé",
          email: `supprime+${u.id}@evoly.invalid`,
          emailVerified: false,
          image: null,
          twoFactorSecret: null,
          twoFactorEnabled: false,
          twoFactorBackupCodes: [],
          deletedAt: now,
        },
      }),
    ]);
    await audit({
      action: "platform.account_deleted",
      organizationId: id,
      actorType: "ADMIN",
      actorUserId: st.user.id,
      targetType: "User",
      targetId: u.id,
    });
  }
  return { accounts: orphans.length };
}

/** RG-RGPD-07 : l'étiquette « Test » d'un compte, mise ou enlevée à la main ; elle vaut pour la suite. */
export async function setTestAccount(st: Staff, id: string, isTest: boolean) {
  const { count } = await db.user.updateMany({
    where: { id, isTest: !isTest, deletedAt: null },
    data: { isTest },
  });
  if (!count) return; // déjà fait (deux envois au même instant)
  await audit({
    action: isTest
      ? "platform.account_test_marked"
      : "platform.account_test_unmarked",
    actorType: "ADMIN",
    actorUserId: st.user.id,
    targetType: "User",
    targetId: id,
  });
}

export async function reactivateOrganization(st: Staff, id: string) {
  await db.organization.update({
    where: { id, status: "SUSPENDED" },
    data: { status: "ACTIVE" },
  });
  await log(st, "platform.organization_reactivated", id);
}

/**
 * Prolonger l'essai Pro. Abonnement payé par Mollie : le prochain prélèvement recule d'autant. Offre gérée par Evoly : la
 * fin en cours recule (essai ou offre datée), sans changer de formule ; en Free, un essai Pro commence, qui expire
 * vraiment ; une offre sans limite n'a rien à prolonger.
 */
export async function extendTrial(
  st: Staff,
  id: string,
  days: number,
  now = new Date(),
) {
  if (!Number.isInteger(days) || days < 1 || days > 90)
    throw new CoreError("TRIAL_DAYS_INVALID");
  const sub = await db.subscription.findUnique({
    where: { organizationId: id },
  });
  // abonnement payé par Mollie (docs/MOLLIE.md, lot 6) : le prochain prélèvement recule d'autant, l'abonnement continue
  // (résilié, il le reste ; impayé, la période est remise à jour)
  if (
    sub?.billingProvider === "MOLLIE" &&
    sub.mollieMandateId &&
    (sub.status === "ACTIVE" || sub.status === "PAST_DUE")
  ) {
    const from =
      sub.currentPeriodEnd && sub.currentPeriodEnd > now
        ? sub.currentPeriodEnd
        : now;
    const until = new Date(from.getTime() + days * 86_400_000);
    await db.subscription.update({
      where: { organizationId: id },
      data: {
        currentPeriodEnd: until,
        status: "ACTIVE",
        pastDueSince: null,
        renewalNoticeFor: null,
      },
    });
    await log(st, "platform.trial_extended", id, {
      days,
      until: until.toISOString(),
      mollie: true,
    });
    return;
  }
  const paid =
    sub &&
    (sub.planId === "pro" || sub.planId === "partner") &&
    effectivePlan(sub, now) !== "free"
      ? sub
      : null;
  if (paid && paid.status === "ACTIVE" && !paid.currentPeriodEnd)
    throw new CoreError("PLAN_UNLIMITED");
  const running = paid
    ? [
        paid.status === "TRIALING" ? paid.trialEndsAt : null,
        paid.currentPeriodEnd,
      ].filter((d): d is Date => !!d && d > now)
    : [];
  const base =
    running.length > 0
      ? new Date(Math.max(...running.map((d) => d.getTime())))
      : now;
  const end = new Date(base.getTime() + days * 86_400_000);
  const data =
    paid && paid.status === "ACTIVE"
      ? { currentPeriodEnd: end } // offre datée : sa fin recule, même formule
      : {
          planId: paid ? paid.planId : "pro",
          status: "TRIALING" as const,
          trialEndsAt: end,
          currentPeriodEnd: end,
        };
  await db.subscription.upsert({
    where: { organizationId: id },
    create: {
      organizationId: id,
      planId: "pro",
      status: "TRIALING",
      trialEndsAt: end,
      currentPeriodEnd: end,
    },
    update: {
      ...data,
      billingProvider: null, // offre désormais gérée par Evoly : aucun prélèvement Mollie
      cancelAtPeriodEnd: false,
      pastDueSince: null,
    },
  });
  await log(st, "platform.trial_extended", id, {
    days,
    until: end.toISOString(),
  });
}

/** Offre attribuée par un administrateur : Free, Pro offert, ou Partenaire (Pro sans commission), avec date de fin facultative. */
export async function assignPlan(
  st: Staff,
  id: string,
  planId: "pro" | "free" | "partner",
  until: Date | null,
  /** resilier : résilier l'abonnement payé par Mollie en cours (Evoly cesse de prélever) */
  opts: { resilier?: boolean } = {},
  now = new Date(),
) {
  if (until && Number.isNaN(until.getTime()))
    throw new CoreError("PLAN_UNTIL_INVALID");
  if (until && until.getTime() <= now.getTime())
    throw new CoreError("PLAN_UNTIL_PAST");
  const sub = await db.subscription.findUnique({
    where: { organizationId: id },
  });
  // abonnement payé par Mollie (docs/MOLLIE.md, lot 6) : même règle, jamais remplacé en silence ; résilié, Evoly cesse
  // simplement de prélever (plus de mandat retenu)
  const mollieResilie = renewsWithMollie(sub);
  if (mollieResilie && !opts.resilier)
    throw new CoreError("PLAN_MANAGED_BY_MOLLIE");
  // l'offre est désormais gérée par Evoly : plus aucun mandat ni ancien essai ; à sa date de fin, retour en Free
  const clean = {
    billingProvider: null,
    mollieMandateId: null,
    paymentMethodLabel: null,
    nextInterval: null,
    renewalNoticeFor: null,
    cancelAtPeriodEnd: false,
    pastDueSince: null,
    trialEndsAt: null,
    ...(mollieResilie ? { canceledAt: now } : {}),
  };
  const data =
    planId === "free"
      ? { planId: "free", status: "NONE" as const, currentPeriodEnd: null }
      : { planId, status: "ACTIVE" as const, currentPeriodEnd: until };
  await db.subscription.upsert({
    where: { organizationId: id },
    create: { organizationId: id, ...data, ...clean },
    update: { ...data, ...clean },
  });
  await log(st, "platform.plan_assigned", id, {
    planId,
    until: until?.toISOString() ?? null,
    mollieResilie,
  });
}

export async function resendOrderEmail(st: Staff, orderId: string) {
  const order = await db.order.findUniqueOrThrow({
    where: { id: orderId },
    select: { id: true, organizationId: true },
  });
  await sendOrderConfirmation(order.id);
  await log(st, "platform.order_email_resent", order.organizationId, {
    orderId,
  });
}

/** RG-RSL-06 : revente dont le remboursement du vendeur a échoué, relancée après correction. */
export async function retryFailedResale(st: Staff, listingId: string) {
  const listing = await db.resaleListing.findUniqueOrThrow({
    where: { id: listingId },
    include: { event: { select: { organizationId: true } } },
  });
  if (listing.status !== "FAILED") throw new CoreError("RESALE_NOT_FAILED");
  const buyerOrder = await db.order.findFirst({
    where: { resaleListing: { is: { id: listing.id } }, source: "RESALE" },
    select: { id: true },
  });
  if (!buyerOrder) throw new CoreError("NOT_FOUND");
  await db.resaleListing.update({
    where: { id: listing.id },
    data: { status: "SOLD", failureReason: null },
  });
  await settleResale(buyerOrder.id);
  const after = await db.resaleListing.findUniqueOrThrow({
    where: { id: listing.id },
    select: { status: true },
  });
  await log(st, "platform.resale_retried", listing.event.organizationId, {
    listingId,
    outcome: after.status,
  });
  return after.status;
}

/** Activation progressive (FeatureFlag) : pour une organisation, ou pour toutes (organisation vide). */
export async function setFeatureFlag(
  st: Staff,
  key: string,
  organizationId: string | null,
  enabled: boolean,
) {
  const k = key
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, "")
    .slice(0, 60);
  if (!k) throw new CoreError("FLAG_KEY_INVALID");
  const existing = await db.featureFlag.findFirst({
    where: { key: k, organizationId },
  });
  if (existing)
    await db.featureFlag.update({
      where: { id: existing.id },
      data: { enabled },
    });
  else
    await db.featureFlag.create({ data: { key: k, organizationId, enabled } });
  await log(st, "platform.feature_flag", organizationId, { key: k, enabled });
}

/** Fonctionnalité activée pour une organisation (réglage propre à l'organisation, sinon réglage global). */
export async function featureEnabled(
  key: string,
  organizationId: string,
): Promise<boolean> {
  const flags = await db.featureFlag.findMany({
    where: { key, OR: [{ organizationId }, { organizationId: null }] },
  });
  return (
    (
      flags.find((f) => f.organizationId === organizationId) ??
      flags.find((f) => f.organizationId === null)
    )?.enabled ?? false
  );
}

// -- consultation en lecture seule de l'app d'un organisateur, journalisée --

export async function startSupportView(
  st: Staff,
  organizationId: string,
): Promise<string> {
  const org = await db.organization.findUniqueOrThrow({
    where: { id: organizationId },
    select: { id: true, slug: true },
  });
  await log(st, "platform.support_view_started", org.id);
  (await cookies()).set(
    SUPPORT_COOKIE,
    `${org.id}.${sign("support", `${org.id}:${st.user.id}:${st.sessionId}`)}`,
    {
      httpOnly: true,
      sameSite: "strict",
      secure: secure(),
      path: "/",
      maxAge: 3600,
    },
  );
  return org.slug;
}

export async function stopSupportView() {
  (await cookies()).delete(SUPPORT_COOKIE);
}

/** Pour le contexte d'organisation : consultation support ouverte pour cette organisation, par ce membre d'Evoly. */
export async function supportViewAllowed(
  organizationSlug: string,
): Promise<boolean> {
  const st = await currentStaff();
  if (!st?.verified) return false;
  const [orgId, sig] = (
    (await cookies()).get(SUPPORT_COOKIE)?.value ?? ""
  ).split(".");
  if (
    !orgId ||
    !sig ||
    !same(sig, sign("support", `${orgId}:${st.user.id}:${st.sessionId}`))
  )
    return false;
  return !!(await db.organization.findFirst({
    where: { id: orgId, slug: organizationSlug },
    select: { id: true },
  }));
}
