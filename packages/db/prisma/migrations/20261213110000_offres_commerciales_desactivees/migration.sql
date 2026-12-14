-- Nouveau modèle économique (docs/FRAIS_DE_SERVICE.md, 13 décembre 2026) : Evoly est gratuit pour l'organisateur et
-- l'offre Pro n'apporte plus rien. Les offres commerciales (docs/OFFRES.md), dont l'offre payante à 1 € (RG-SUB-09),
-- sont désactivées : plus aucune n'est proposée ni accordée à l'inscription. Les offres déjà accordées et les
-- paiements reçus restent tels quels. Données seulement, aucun changement de structure.
UPDATE "Promotion" SET "active" = false, "updatedAt" = CURRENT_TIMESTAMP WHERE "active" = true;
