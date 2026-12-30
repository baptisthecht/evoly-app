import "server-only";
import type { PlanFeature, PlanId } from "@evoly/core";
import {
  PLAN_FEATURES,
  noCommissionTerms,
  SERVICE_FEE_EUR_TERMS,
  type FeeTerms,
} from "@evoly/core";
import { effectivePlan } from "@evoly/core";
import { db } from "@/lib/db";
import { PLAN_SUBSCRIPTION_SELECT } from "./planSelect";

interface PlanRecord {
  id: PlanId;
  features: PlanFeature[];
  /**
   * Commission prélevée à l'organisateur, par devise : nulle depuis les frais de service (docs/FRAIS_DE_SERVICE.md).
   * Gardée pour les calculs qui la lisent encore ; les commandes d'avant gardent leurs montants.
   */
  terms: Record<string, FeeTerms>;
  /** Grille des frais de service payés par l'acheteur, par devise (RG-FEE-05). */
  serviceTerms: Record<string, FeeTerms>;
}

/** Grille des frais de service, telle qu'envoyée à la page publique pour annoncer les frais avant la réservation. */
export interface PublicServiceFee {
  fixedMinor: number;
  rateBps: number;
  capMinor: number;
}

let cache: { at: number; plans: Record<PlanId, PlanRecord> } | null = null;

/** Grille modifiée en administration : les offres sont relues à la prochaine demande (sur ce serveur). */
export function resetPlansCache() {
  cache = null;
}

/** Offres chargées depuis la base, gardées une minute en mémoire. */
export async function getPlans(): Promise<Record<PlanId, PlanRecord>> {
  if (cache && Date.now() - cache.at < 60_000) return cache.plans;
  const rows = await db.plan.findMany({ include: { currencyTerms: true } });
  const plans = {} as Record<PlanId, PlanRecord>;
  for (const id of ["free", "pro", "partner"] as const) {
    const row = rows.find((r) => r.id === id);
    const terms: Record<string, FeeTerms> = {};
    const serviceTerms: Record<string, FeeTerms> = {};
    for (const t of row?.currencyTerms ?? []) {
      terms[t.currency] = noCommissionTerms(id, t.currency);
      serviceTerms[t.currency] = {
        planId: id,
        currency: t.currency,
        fixedMinor: t.serviceFeeFixedMinor,
        rateBps: row!.serviceFeeRateBps,
        capMinor: t.serviceFeeCapMinor,
      };
    }
    if (!terms.EUR) terms.EUR = noCommissionTerms(id, "EUR");
    if (!serviceTerms.EUR)
      serviceTerms.EUR = {
        ...SERVICE_FEE_EUR_TERMS[id === "partner" ? "partner" : "free"],
        planId: id,
      };
    // formule unique (docs/FRAIS_DE_SERVICE.md) : toutes les fonctions sont ouvertes à toutes les organisations,
    // quelle que soit leur offre ; seule la grille des frais de service distingue encore l'offre Partenaire
    plans[id] = { id, features: [...PLAN_FEATURES], terms, serviceTerms };
  }
  cache = { at: Date.now(), plans };
  return plans;
}

/**
 * Grille des frais de service d'une organisation dans une devise (RG-FEE-04, RG-FEE-22) : celle de son offre du moment,
 * nulle pour l'offre Partenaire. Null si la devise n'est pas gérée.
 */
export async function serviceFeeFor(
  organizationId: string,
  currency: string,
  now = new Date(),
): Promise<PublicServiceFee | null> {
  const org = await db.organization.findUnique({
    where: { id: organizationId },
    select: { subscription: { select: PLAN_SUBSCRIPTION_SELECT } },
  });
  if (!org) return null;
  return serviceFeeOfPlan(effectivePlan(org.subscription, now), currency);
}

/** Les mêmes frais, quand l'offre de l'organisation est déjà connue (page publique) : aucune lecture de plus. */
export async function serviceFeeOfPlan(
  plan: PlanId,
  currency: string,
): Promise<PublicServiceFee | null> {
  const terms = (await getPlans())[plan].serviceTerms[currency];
  return terms
    ? {
        fixedMinor: terms.fixedMinor,
        rateBps: terms.rateBps,
        capMinor: terms.capMinor,
      }
    : null;
}
