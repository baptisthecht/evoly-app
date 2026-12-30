-- Changement de date, d'heure ou de lieu d'un événement publié (RG-EVT-05, 30 décembre 2026) : ses acheteurs l'apprennent par
-- e-mail, dix minutes après la dernière modification. Chaque ligne est une annonce : ce que savaient les acheteurs, puis ce
-- qui leur a été dit, quand, et à combien ; chaque e-mail envoyé garde la sienne, et ne part donc qu'une fois.
-- Seulement des ajouts : une table nouvelle et une colonne facultative, que l'ancienne version ignore pendant le déploiement.
-- Rien de ce qui a été changé avant n'est annoncé.

-- AlterTable
ALTER TABLE "EmailMessage" ADD COLUMN     "eventChangeId" TEXT;

-- CreateTable
CREATE TABLE "EventChangeNotice" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "before" JSONB NOT NULL,
    "interim" JSONB NOT NULL DEFAULT '[]',
    "after" JSONB,
    "previousMajorChangeAt" TIMESTAMP(3),
    "changedAt" TIMESTAMP(3) NOT NULL,
    "startedAt" TIMESTAMP(3),
    "lockedUntil" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "buyers" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventChangeNotice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EventChangeNotice_eventId_createdAt_idx" ON "EventChangeNotice"("eventId", "createdAt");

-- CreateIndex
CREATE INDEX "EventChangeNotice_sentAt_changedAt_idx" ON "EventChangeNotice"("sentAt", "changedAt");

-- CreateIndex
CREATE INDEX "EmailMessage_eventChangeId_idx" ON "EmailMessage"("eventChangeId");

-- AddForeignKey
ALTER TABLE "EmailMessage" ADD CONSTRAINT "EmailMessage_eventChangeId_fkey" FOREIGN KEY ("eventChangeId") REFERENCES "EventChangeNotice"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventChangeNotice" ADD CONSTRAINT "EventChangeNotice_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Une seule annonce en attente par événement : les modifications qui se suivent n'en font qu'une
CREATE UNIQUE INDEX "EventChangeNotice_one_waiting_per_event"
  ON "EventChangeNotice" ("eventId")
  WHERE "startedAt" IS NULL;

-- Ce qui est annoncé est écrit avant le premier e-mail, et une annonce finie dit à combien d'acheteurs
ALTER TABLE "EventChangeNotice"
  ADD CONSTRAINT "EventChangeNotice_started_with_after" CHECK ("startedAt" IS NULL OR "after" IS NOT NULL),
  ADD CONSTRAINT "EventChangeNotice_interim_list" CHECK (jsonb_typeof("interim") = 'array'),
  ADD CONSTRAINT "EventChangeNotice_sent_after_start" CHECK ("sentAt" IS NULL OR ("startedAt" IS NOT NULL AND "buyers" IS NOT NULL)),
  ADD CONSTRAINT "EventChangeNotice_buyers_non_negative" CHECK ("buyers" IS NULL OR "buyers" >= 0);
