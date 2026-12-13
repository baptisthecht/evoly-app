import type { PricedLine } from "./cart";
import { CoreError } from "./errors";
import type { FeeTerms } from "./fees";
import { isEuCountry, VAT_RATES_BPS, vatIncluded } from "./finance";
import {
  applyBps,
  assertNonNegative,
  sum,
  type Bps,
  type Minor,
} from "./money";

/**
 * Frais de service payés par l'acheteur (docs/FRAIS_DE_SERVICE.md, modèle du 13 décembre 2026) : Evoly est gratuit pour
 * l'organisateur, l'acheteur paie des frais en plus du prix du billet. Ces règles remplacent la commission de `fees.ts`
 * à partir du lot 2 (achat) ; d'ici là, rien ne les appelle dans le parcours d'achat.
 */

/**
 * Grille de référence en euros (décembre 2026, RG-FEE-05) : 0,49 € + 3 % du prix payé, plafond 1,49 € par billet.
 * Offre Partenaire : aucun frais de service pour ses acheteurs.
 */
export const SERVICE_FEE_EUR_TERMS: Readonly<
  Record<"free" | "partner", FeeTerms>
> = {
  free: {
    planId: "free",
    currency: "EUR",
    fixedMinor: 49,
    rateBps: 300,
    capMinor: 149,
  },
  partner: {
    planId: "partner",
    currency: "EUR",
    fixedMinor: 0,
    rateBps: 0,
    capMinor: 0,
  },
};

/**
 * Frais de service d'un billet (RG-FEE-01 à 03) : arrondi(part fixe + prix payé × taux), plafonnés ; le prix payé est
 * le prix après palier et code promo. Billet gratuit : aucun frais.
 */
export function ticketServiceFee(
  pricePaidMinor: Minor,
  terms: FeeTerms,
): Minor {
  assertNonNegative(pricePaidMinor, "prix");
  if (pricePaidMinor === 0) return 0;
  return Math.min(
    terms.capMinor,
    applyBps(pricePaidMinor, terms.rateBps, terms.fixedMinor),
  );
}

/** Régime de TVA des frais de service : déclaration belge, guichet unique (OSS), ou pays hors de l'Union. */
export type ServiceFeeVatMention = "BE_VAT" | "OSS" | "OUTSIDE_EU";

export interface ServiceFeeVat {
  /** Pays dont la TVA s'applique : celui de l'événement. */
  country: string;
  rateBps: Bps;
  mention: ServiceFeeVatMention;
}

/**
 * TVA des frais de service (RG-FEE-32 et 33). Evoly vend le billet au nom de l'organisateur : ses frais suivent le
 * pays où l'événement a lieu, au taux normal de ce pays. Belgique : déclaration belge ; autre pays de l'Union :
 * guichet unique, dès le premier euro. Un événement sans pays (en ligne) prend le pays de l'organisation.
 * Pays hors de l'Union : non étudiés, aucune TVA calculée (aucun événement payant n'y est ouvert avant de l'avoir fait).
 */
export function serviceFeeVat(input: {
  eventCountry?: string | null;
  organizationCountry: string;
}): ServiceFeeVat {
  const country = (
    input.eventCountry?.trim() || input.organizationCountry
  ).toUpperCase();
  if (!isEuCountry(country))
    return { country, rateBps: 0, mention: "OUTSIDE_EU" };
  const rateBps = VAT_RATES_BPS[country];
  // un taux inconnu ne se devine pas : mieux vaut refuser la vente que déclarer une TVA fausse
  if (rateBps == null)
    throw new CoreError(
      "UNKNOWN_VAT_RATE",
      `taux de TVA inconnu pour le pays ${country}`,
    );
  return { country, rateBps, mention: country === "BE" ? "BE_VAT" : "OSS" };
}

/** Grille et TVA figées dans la commande à la réservation (RG-FEE-04, RG-FEE-33). */
export interface ServiceFeeSnapshot {
  planId: string;
  currency: string;
  fixedMinor: Minor;
  rateBps: Bps;
  capMinor: Minor;
  vatCountry: string;
  vatRateBps: Bps;
  vatMention: ServiceFeeVatMention;
}

export interface ServiceFeeLine {
  ticketTypeId: string;
  tierId: string | null;
  quantity: number;
  unitFeeMinor: Minor;
  lineFeeMinor: Minor;
}

export interface OrderServiceFees {
  lines: ServiceFeeLine[];
  /** Prix des billets, ce que l'organisateur a vendu. */
  ticketsMinor: Minor;
  /** Frais de service de la commande, TVA comprise : la somme des frais de ses billets. */
  serviceFeeMinor: Minor;
  /** TVA comprise dans les frais de service. */
  vatMinor: Minor;
  exclVatMinor: Minor;
  /** Ce que l'acheteur paie, en un seul paiement : billets + frais de service. */
  buyerTotalMinor: Minor;
  snapshot: ServiceFeeSnapshot;
}

/**
 * Frais de service d'une commande (RG-FEE-06) : la somme des frais de ses billets, ajoutée au prix des billets pour
 * donner le total payé par l'acheteur. La TVA est extraite du montant des frais, affichés toutes taxes comprises.
 * Les lignes sont celles de `priceOrder` (prix payé par billet, après palier et code promo).
 */
export function orderServiceFees(
  lines: readonly Pick<
    PricedLine,
    "ticketTypeId" | "tierId" | "quantity" | "unitPaidMinor"
  >[],
  terms: FeeTerms,
  vat: ServiceFeeVat,
): OrderServiceFees {
  const feeLines = lines.map((line) => {
    const unitFeeMinor = ticketServiceFee(line.unitPaidMinor, terms);
    return {
      ticketTypeId: line.ticketTypeId,
      tierId: line.tierId,
      quantity: line.quantity,
      unitFeeMinor,
      lineFeeMinor: unitFeeMinor * line.quantity,
    };
  });
  const ticketsMinor = sum(lines.map((l) => l.unitPaidMinor * l.quantity));
  const serviceFeeMinor = sum(feeLines.map((l) => l.lineFeeMinor));
  const vatMinor = vatIncluded(serviceFeeMinor, vat.rateBps);
  return {
    lines: feeLines,
    ticketsMinor,
    serviceFeeMinor,
    vatMinor,
    exclVatMinor: serviceFeeMinor - vatMinor,
    buyerTotalMinor: ticketsMinor + serviceFeeMinor,
    snapshot: {
      planId: terms.planId,
      currency: terms.currency,
      fixedMinor: terms.fixedMinor,
      rateBps: terms.rateBps,
      capMinor: terms.capMinor,
      vatCountry: vat.country,
      vatRateBps: vat.rateBps,
      vatMention: vat.mention,
    },
  };
}
