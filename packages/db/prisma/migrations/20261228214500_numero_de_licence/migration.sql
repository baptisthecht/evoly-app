-- Numéro de licence de spectacle (RG-ORG-09, RG-EVT-17, 28 décembre 2026) : en France, il figure sur les billets, les
-- pages et les e-mails de campagne. Ceux de l'organisation dans ses paramètres ; celui d'un producteur invité dans les
-- réglages de l'événement. Facultatifs : sans numéro, rien ne change.
-- Seulement des ajouts : l'ancienne version, qui tourne encore quelques secondes au déploiement, les ignore.

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "producerLicence" TEXT;

-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "licenceNumbers" TEXT;

-- Des numéros nettoyés, joints par « , » (packages/core/src/licences.ts) : jamais un texte vide, ni d'espace au bord
ALTER TABLE "Event" ADD CONSTRAINT "Event_producerLicence_clean"
  CHECK ("producerLicence" = btrim("producerLicence") AND char_length("producerLicence") BETWEEN 6 AND 200);
ALTER TABLE "Organization" ADD CONSTRAINT "Organization_licenceNumbers_clean"
  CHECK ("licenceNumbers" = btrim("licenceNumbers") AND char_length("licenceNumbers") BETWEEN 6 AND 200);
