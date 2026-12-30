-- Rappels d'un événement resté en brouillon (RG-EVT-19, 30 décembre 2026) : trois heures après le dernier changement, puis
-- trois jours plus tard, un e-mail à la personne qui l'a créé, tant qu'elle n'a rien publié. Une ligne par personne : un seul
-- événement à la fois, jamais deux fois le même rappel, et « Ne plus recevoir de rappels » retenu pour toujours.
-- Seulement un ajout : une table nouvelle, que l'ancienne version ignore pendant le déploiement.

-- CreateTable
CREATE TABLE "DraftReminder" (
    "userId" TEXT NOT NULL,
    "since" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "eventId" TEXT,
    "firstAt" TIMESTAMP(3),
    "lastAt" TIMESTAMP(3),
    "stoppedAt" TIMESTAMP(3),
    "token" TEXT NOT NULL,

    CONSTRAINT "DraftReminder_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "DraftReminder_token_key" ON "DraftReminder"("token");

-- AddForeignKey
ALTER TABLE "DraftReminder" ADD CONSTRAINT "DraftReminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DraftReminder" ADD CONSTRAINT "DraftReminder_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Le dernier rappel ne part jamais sans le premier
ALTER TABLE "DraftReminder"
  ADD CONSTRAINT "DraftReminder_order" CHECK ("lastAt" IS NULL OR "firstAt" IS NOT NULL);

-- Les brouillons d'avant cette version ne reçoivent rien : pour qui en a un, seul un événement créé ensuite comptera
INSERT INTO "DraftReminder" ("userId", "token")
SELECT "createdById", gen_random_uuid()::text
FROM "Event"
WHERE "status" = 'DRAFT' AND "deletedAt" IS NULL AND "createdById" IS NOT NULL
GROUP BY "createdById";
