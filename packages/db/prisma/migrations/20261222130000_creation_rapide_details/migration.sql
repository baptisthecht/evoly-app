-- Création rapide (evoly.me/start, RG-ONB-06, 22 décembre 2026) : les détails laissés à plus tard. Le nom de
-- l'organisation reste à confirmer, l'heure de début et le lieu de l'événement restent à donner ; la publication
-- attend qu'ils le soient. Seulement des ajouts, à faux par défaut : rien ne change pour l'existant.

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "placePending" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "startTimePending" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "namePending" BOOLEAN NOT NULL DEFAULT false;
