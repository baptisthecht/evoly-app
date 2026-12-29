-- Nouveautés pour l'équipe (RG-ADM-05, 29 décembre 2026) : chaque compte, organisation et événement créé est annoncé par
-- e-mail aux administrateurs, en une minute environ. Cette ligne retient jusqu'où ils ont été prévenus ; elle part de
-- maintenant : rien de ce qui existe déjà n'est annoncé.
-- Seulement un ajout : une table nouvelle, que l'ancienne version ignore pendant le déploiement.

-- CreateTable
CREATE TABLE "TeamNewsCursor" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "seenUntil" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeamNewsCursor_pkey" PRIMARY KEY ("id")
);

-- Une seule ligne, posée ici
ALTER TABLE "TeamNewsCursor"
  ADD CONSTRAINT "TeamNewsCursor_single" CHECK ("id" = 1);

INSERT INTO "TeamNewsCursor" ("id", "seenUntil") VALUES (1, CURRENT_TIMESTAMP);
