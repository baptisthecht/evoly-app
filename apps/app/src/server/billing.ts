import "server-only";
import { notify } from "./notifications";
import { daysBeforeDowngrade, effectivePlan, trialEligible } from "@evoly/core";
import { db } from "@/lib/db";
import { audit } from "./audit";
import type { OrgContext } from "./context";
import { proBillingProvider, proBillingView } from "./proBilling";
import { pendingPaidOffer } from "./promotions";

/**
 * Page Abonnement (section 9.21) : offre, statut, prix, droit à l'essai, délai avant rétrogradation, paiements et
 * factures. L'offre Pro se paie par Mollie, sur le compte d'Evoly (docs/MOLLIE.md, lot 6).
 */
export async function billingState(ctx: OrgContext, now = new Date()) {
  const [sub, terms, trialDays] = await Promise.all([
    db.subscription.findUnique({
      where: { organizationId: ctx.organization.id },
    }),
    db.planCurrencyTerms.findMany({
      where: { currency: ctx.organization.currency },
    }),
    db.plan.findUnique({ where: { id: "pro" }, select: { trialDays: true } }),
  ]);
  const pro = terms.find((t) => t.planId === "pro");
  const free = terms.find((t) => t.planId === "free");
  const plan = effectivePlan(sub, now);
  // offre payante retenue à la création (docs/OFFRES.md) : elle remplace l'essai tant qu'elle court
  const offer = plan === "free" ? await pendingPaidOffer(sub, now) : null;
  const offerPaid =
    !!sub &&
    plan === "pro" &&
    !!sub.currentPeriodEnd &&
    sub.billingProvider !== "MOLLIE" &&
    !!(await db.subscriptionPayment.findFirst({
      where: {
        subscriptionId: sub.id,
        kind: "OFFER",
        status: "PAID",
        periodEnd: sub.currentPeriodEnd,
      },
      select: { id: true },
    }));
  return {
    plan,
    sub,
    trialEligible:
      trialEligible(sub) && (trialDays?.trialDays ?? 14) > 0 && !offer,
    /** offre payante en attente : son prix, payé une fois, et sa durée, à la place de l'essai */
    paidOffer: offer
      ? {
          priceMinor: offer.priceMinor,
          durationValue: offer.durationValue,
          durationUnit: offer.durationUnit,
        }
      : null,
    /** Pro ouvert par une offre payante, jusqu'à la fin de l'offre */
    offerPaid,
    daysBeforeDowngrade: sub ? daysBeforeDowngrade(sub, now) : null,
    currency: ctx.organization.currency,
    prices: {
      MONTH: pro?.monthlyPriceMinor ?? 2900,
      YEAR: pro?.yearlyPriceMinor ?? 29580,
    },
    caps: { free: free?.feeCapMinor ?? 100, pro: pro?.feeCapMinor ?? 70 },
    /** l'offre Pro peut se payer : clé Mollie d'Evoly configurée */
    provider: proBillingProvider(),
    /** abonnement payé par Mollie (renouvelé, résilié ou impayé) */
    mollieBilled: sub?.billingProvider === "MOLLIE" && !!sub.mollieMandateId,
    ...(await proBillingView(ctx.organization.id, now)),
  };
}

/**
 * RG-SUB-03 : Pro attribué par Evoly (offre de lancement, parrainage, geste commercial) ou essai sans carte : le
 * propriétaire est prévenu par une notification 3 jours avant la fin, une seule fois par période, avec l'invitation à
 * s'abonner (plus d'e-mail depuis le 22 décembre 2026, avec ceux de l'ancien modèle). Un abonnement payé par Mollie n'est
 * pas concerné. Tâche arrêtée depuis le 13 décembre 2026 (plus d'abonnement), code gardé.
 */
export async function notifyGrantedProEnding(now = new Date()) {
  const soon = await db.subscription.findMany({
    where: {
      planId: "pro",
      status: { in: ["ACTIVE", "TRIALING"] },
      billingProvider: null,
      currentPeriodEnd: {
        gt: now,
        lte: new Date(now.getTime() + 3 * 86_400_000),
      },
    },
    select: {
      id: true,
      organizationId: true,
      currentPeriodEnd: true,
      status: true,
    },
    orderBy: [{ currentPeriodEnd: "asc" }, { id: "asc" }],
  });
  let sent = 0;
  for (const s of soon) {
    const marker = `${s.id}:${s.currentPeriodEnd!.toISOString()}`;
    if (
      await db.auditLog.findFirst({
        where: {
          action: "subscription.granted_ending_notified",
          targetId: marker,
        },
        select: { id: true },
      })
    )
      continue;
    await notify(
      s.organizationId,
      "TRIAL_ENDING",
      s.status === "TRIALING"
        ? {
            title: "Fin de votre essai Pro",
            body: "Votre essai Pro se termine dans 3 jours : abonnez-vous pour garder Pro, sinon vous repasserez en Free, sans rien perdre.",
            link: "/billing",
          }
        : {
            title: "Fin de votre Pro offert",
            body: "Votre Pro offert se termine dans 3 jours : abonnez-vous pour le garder, sinon vous repasserez en Free, sans rien perdre.",
            link: "/billing",
          },
      { email: false },
    );
    await audit({
      action: "subscription.granted_ending_notified",
      organizationId: s.organizationId,
      targetType: "Subscription",
      targetId: marker,
    });
    sent += 1;
  }
  return sent;
}
