-- Frais de service payés par l'acheteur (docs/FRAIS_DE_SERVICE.md), décidés par le porteur le 13 décembre 2026 :
-- Evoly devient gratuit pour l'organisateur, l'acheteur paie des frais de service en plus du prix du billet.
-- Seulement des ajouts : l'ancienne version, qui tourne quelques secondes pendant le déploiement, garde ses colonnes.
--   Plan.serviceFeeRateBps, PlanCurrencyTerms.serviceFeeFixedMinor et serviceFeeCapMinor : grille des frais de service
--     par offre et par devise (0,49 € + 3 %, plafond 1,49 € ; offre Partenaire : aucun frais)
--   Order.serviceFeeMinor : frais payés par l'acheteur en plus de totalMinor, qui reste le prix des billets
--   Order.serviceFeeVatBps, serviceFeeVatCountry, serviceFeeSnapshot : TVA et grille figées à la réservation
--   OrderItem.unitServiceFeeMinor, OrderOption.unitServiceFeeMinor : frais par billet et par option

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "serviceFeeMinor" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "serviceFeeSnapshot" JSONB,
ADD COLUMN     "serviceFeeVatBps" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "serviceFeeVatCountry" CHAR(2);

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "unitServiceFeeMinor" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "OrderOption" ADD COLUMN     "unitServiceFeeMinor" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Plan" ADD COLUMN     "serviceFeeRateBps" INTEGER NOT NULL DEFAULT 300;

-- AlterTable
ALTER TABLE "PlanCurrencyTerms" ADD COLUMN     "serviceFeeCapMinor" INTEGER NOT NULL DEFAULT 149,
ADD COLUMN     "serviceFeeFixedMinor" INTEGER NOT NULL DEFAULT 49;

-- Offre Partenaire : aucun frais de service pour ses acheteurs
UPDATE "Plan" SET "serviceFeeRateBps" = 0 WHERE "id" = 'partner';
UPDATE "PlanCurrencyTerms" SET "serviceFeeFixedMinor" = 0, "serviceFeeCapMinor" = 0 WHERE "planId" = 'partner';

-- Livre sterling : équivalent de la grille en euros (1 € ≈ 0,855 £)
UPDATE "PlanCurrencyTerms" SET "serviceFeeFixedMinor" = 42, "serviceFeeCapMinor" = 127
  WHERE "currency" = 'GBP' AND "planId" <> 'partner';

-- Frais de service jamais négatifs
ALTER TABLE "Order"
  ADD CONSTRAINT "Order_service_fee_non_negative" CHECK ("serviceFeeMinor" >= 0 AND "serviceFeeVatBps" >= 0);
