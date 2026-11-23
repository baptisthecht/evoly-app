-- Offre payante (docs/OFFRES.md), décidée par le porteur le 23 novembre 2026 : le Pro offert reste aux associations,
-- les autres organisations ont 3 mois de Pro pour 1 €, payé une fois sur la page de Mollie. Le premier paiement d'un
-- client sur le compte Mollie d'Evoly lance la vérification de ce compte par Mollie.
--   Promotion.priceMinor : prix payé une fois pour toute la durée de l'offre (vide : offerte, comme avant)
--   Subscription.offerPromotionId : offre payante retenue à la création, en attente de paiement
--   SubscriptionPaymentKind.OFFER : paiement unique de l'offre, sans mandat
--   ProInvoice.interval facultatif : la facture d'une offre payante n'a pas de périodicité

-- AlterEnum
ALTER TYPE "SubscriptionPaymentKind" ADD VALUE 'OFFER';

-- AlterTable
ALTER TABLE "ProInvoice" ALTER COLUMN "interval" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Promotion" ADD COLUMN     "priceMinor" INTEGER;

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "offerPromotionId" TEXT;

-- CreateIndex
CREATE INDEX "Subscription_offerPromotionId_idx" ON "Subscription"("offerPromotionId");

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_offerPromotionId_fkey" FOREIGN KEY ("offerPromotionId") REFERENCES "Promotion"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Prix d'une offre payante : au moins 0,02, le minimum de Bancontact chez Mollie
ALTER TABLE "Promotion"
  ADD CONSTRAINT "Promotion_price_min" CHECK ("priceMinor" IS NULL OR "priceMinor" >= 2);
