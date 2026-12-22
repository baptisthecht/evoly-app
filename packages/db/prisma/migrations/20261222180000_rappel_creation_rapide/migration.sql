-- Rappel de la création rapide (evoly.me/start, RG-ONB-07, 22 décembre 2026) : « Me le rappeler demain à 18 h » sur
-- la page publiée d'un événement payant dont la vente attend Mollie. Un seul e-mail, sur demande, annulable jusqu'à
-- l'envoi, à l'adresse du compte qui l'a demandé ; la ligne est supprimée 30 jours après l'heure dite.
-- Seulement un ajout : une table nouvelle, que l'ancienne version ignore pendant le déploiement.

-- CreateTable
CREATE TABLE "StartReminder" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'fr',
    "dueAt" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "doneAt" TIMESTAMP(3),
    "sent" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "StartReminder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StartReminder_token_key" ON "StartReminder"("token");

-- CreateIndex
CREATE INDEX "StartReminder_doneAt_dueAt_idx" ON "StartReminder"("doneAt", "dueAt");

-- CreateIndex
CREATE UNIQUE INDEX "StartReminder_eventId_userId_key" ON "StartReminder"("eventId", "userId");

-- AddForeignKey
ALTER TABLE "StartReminder" ADD CONSTRAINT "StartReminder_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StartReminder" ADD CONSTRAINT "StartReminder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Un rappel envoyé a une heure de traitement
ALTER TABLE "StartReminder"
  ADD CONSTRAINT "StartReminder_sent_is_done" CHECK (NOT "sent" OR "doneAt" IS NOT NULL);
