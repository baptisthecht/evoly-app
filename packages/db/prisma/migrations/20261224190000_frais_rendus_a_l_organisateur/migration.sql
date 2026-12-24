-- Frais de service rendus à l'organisateur (RG-FEE-42, 24 décembre 2026) : quand un paiement est remboursé automatiquement
-- en entier (arrivé trop tard, carte bloquée, réservation annulée), Mollie reprend tout à l'organisateur alors que les frais
-- sont allés à Evoly. La commande remboursée garde ce qu'Evoly lui doit ; ses ventes suivantes le lui rendent, en frais
-- d'application plus bas. Seulement des ajouts : l'ancienne version, qui tourne encore quelques secondes au déploiement,
-- les ignore.

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "feeOwedMinor" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "feeReturnedMinor" INTEGER NOT NULL DEFAULT 0;

-- Des montants dus ou rendus, jamais négatifs
ALTER TABLE "Order"
  ADD CONSTRAINT "Order_fee_return_valid" CHECK ("feeOwedMinor" >= 0 AND "feeReturnedMinor" >= 0);
