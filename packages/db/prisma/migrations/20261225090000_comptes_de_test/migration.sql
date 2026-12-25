-- Comptes de test (RG-RGPD-07, 25 décembre 2026) : un compte créé sur un appareil d'Evoly, ou marqué dans
-- /admin/comptes, ne compte dans aucune statistique (étapes envoyées à PostHog, acquisition, export pour Google Ads).
-- Seulement un ajout : l'ancienne version, qui tourne encore quelques secondes au déploiement, l'ignore.

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "isTest" BOOLEAN NOT NULL DEFAULT false;
