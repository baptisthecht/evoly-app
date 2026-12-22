import "server-only";
import { effectivePlan, humanCode } from "@evoly/core";
import { toLocale } from "@evoly/i18n";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { audit } from "./audit";
import { EVOLY_REPLY_TO } from "./email/kit";
import { referralRewardedEmail } from "./email/legacyMails";
import { sendEmail } from "./email/send";

export const REFERRAL_COOKIE = "evoly_ref";
const REWARD_DAYS = 30;

const ownerOf = async (organizationId: string) =>
  (
    await db.organizationMember.findFirst({
      where: { organizationId, role: { systemKey: "OWNER" } },
      select: { userId: true },
    })
  )?.userId ?? null;

/** Section 9.22 : lien de parrainage de l'organisation (créé à la première demande). */
export async function referralLink(organizationId: string) {
  let link = await db.referral.findFirst({
    where: {
      referrerOrgId: organizationId,
      referredOrgId: null,
      status: "PENDING",
    },
  });
  if (!link)
    link = await db.referral.create({
      data: { code: humanCode(8).toLowerCase(), referrerOrgId: organizationId },
    });
  const sent = await db.referral.findMany({
    where: { referrerOrgId: organizationId, referredOrgId: { not: null } },
    select: { status: true },
  });
  return {
    code: link.code,
    url: `${env().NEXT_PUBLIC_APP_URL}/register?ref=${link.code}`,
    signedUp: sent.length,
    qualified: sent.filter(
      (r) => r.status === "QUALIFIED" || r.status === "REWARDED",
    ).length,
    rewarded: sent.filter((r) => r.status === "REWARDED").length,
  };
}

/** À la création d'une organisation : rattachement au parrain (jamais le même propriétaire, une seule fois). */
export async function attachReferral(
  newOrganizationId: string,
  ownerUserId: string,
  code: string | null | undefined,
) {
  const clean = (code ?? "").trim().toLowerCase().slice(0, 20);
  if (!clean) return;
  const link = await db.referral.findFirst({
    where: { code: clean, referredOrgId: null },
  });
  if (!link || link.referrerOrgId === newOrganizationId) return;
  if ((await ownerOf(link.referrerOrgId)) === ownerUserId) return; // RG-PAR-01 : pas pour une organisation du même propriétaire
  if (
    await db.referral.findUnique({
      where: { referredOrgId: newOrganizationId },
    })
  )
    return;
  await db.referral.create({
    data: {
      code: `${clean}-${humanCode(6).toLowerCase()}`,
      referrerOrgId: link.referrerOrgId,
      referredOrgId: newOrganizationId,
      status: "SIGNED_UP",
    },
  });
  await audit({
    action: "referral.signed_up",
    organizationId: link.referrerOrgId,
    actorType: "SYSTEM",
    targetType: "Organization",
    targetId: newOrganizationId,
  });
}

/**
 * Première vente payante de l'organisation parrainée : un mois de Pro au parrain (RG-PAR-01 : serveur uniquement,
 * une seule fois) : abonnement payé par Mollie, le prochain prélèvement recule de 30 jours ; sinon 30 jours de Pro
 * ajoutés.
 */
export async function qualifyReferral(
  referredOrganizationId: string,
  now = new Date(),
) {
  const claimed = await db.referral.updateMany({
    where: { referredOrgId: referredOrganizationId, status: "SIGNED_UP" },
    data: { status: "QUALIFIED", qualifiedAt: now },
  });
  if (claimed.count === 0) return false; // déjà qualifiée ou sans parrain : aucune récompense en double
  const r = await db.referral.findUniqueOrThrow({
    where: { referredOrgId: referredOrganizationId },
    include: {
      referrerOrg: {
        select: {
          id: true,
          name: true,
          locale: true,
          status: true,
          subscription: true,
        },
      },
      referredOrg: { select: { name: true } },
    },
  });
  if (r.referrerOrg.status !== "ACTIVE") return false;
  const sub = r.referrerOrg.subscription;
  let how = "PRO_DAYS";
  // abonnement payé par Mollie (docs/MOLLIE.md, lot 6) : le prochain prélèvement recule d'un mois, l'abonnement continue
  if (
    sub?.billingProvider === "MOLLIE" &&
    sub.mollieMandateId &&
    (sub.status === "ACTIVE" || sub.status === "PAST_DUE")
  ) {
    const from =
      sub.currentPeriodEnd && sub.currentPeriodEnd > now
        ? sub.currentPeriodEnd
        : now;
    await db.subscription.update({
      where: { organizationId: r.referrerOrgId },
      data: {
        currentPeriodEnd: new Date(from.getTime() + REWARD_DAYS * 86_400_000),
        renewalNoticeFor: null,
      },
    });
    how = "MOLLIE_DAYS";
  }
  if (how === "PRO_DAYS") {
    const from =
      sub &&
      sub.planId === "pro" &&
      sub.currentPeriodEnd &&
      sub.currentPeriodEnd > now &&
      ["ACTIVE", "TRIALING", "CANCELED"].includes(sub.status)
        ? sub.currentPeriodEnd
        : now;
    const until = new Date(from.getTime() + REWARD_DAYS * 86_400_000);
    // Pro sans limite déjà actif (offre attribuée) : rien à ajouter. Offre Partenaire en cours (Pro sans commission, attribuée
    // par Evoly) : rien à ajouter non plus, et surtout rien à remplacer (avant le 17 novembre 2026 : remplacée par 30 jours de Pro)
    if (
      !(
        sub?.planId === "pro" &&
        sub.status === "ACTIVE" &&
        !sub.currentPeriodEnd
      ) &&
      !(sub && effectivePlan(sub, now) === "partner")
    )
      await db.subscription.upsert({
        where: { organizationId: r.referrerOrgId },
        create: {
          organizationId: r.referrerOrgId,
          planId: "pro",
          status: "CANCELED",
          currentPeriodEnd: until,
          cancelAtPeriodEnd: true,
        },
        update: {
          planId: "pro",
          status: "CANCELED",
          currentPeriodEnd: until,
          cancelAtPeriodEnd: true,
        },
      });
  }
  await db.referral.update({
    where: { id: r.id },
    data: { status: "REWARDED", rewardGrantedAt: now },
  });
  await audit({
    action: "referral.rewarded",
    organizationId: r.referrerOrgId,
    actorType: "SYSTEM",
    targetType: "Referral",
    targetId: r.id,
    metadata: { how },
  });
  const owner = await db.organizationMember.findFirst({
    where: { organizationId: r.referrerOrgId, role: { systemKey: "OWNER" } },
    include: { user: { select: { email: true } } },
  });
  if (owner) {
    // dans la langue du parrain ; une réponse arrive au support
    const locale = toLocale(r.referrerOrg.locale);
    await sendEmail({
      ...referralRewardedEmail({
        locale,
        organizationName: r.referrerOrg.name,
        referredName: r.referredOrg?.name ?? null,
      }),
      to: owner.user.email,
      template: "referral.rewarded",
      category: "SERVICE",
      organizationId: r.referrerOrgId,
      locale,
      replyTo: EVOLY_REPLY_TO,
    }).catch(() => undefined);
  }
  return true;
}
