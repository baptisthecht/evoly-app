-- Clés d'accès (RG-AUTH-11, 22 décembre 2026) : WebAuthn, module passkey de Better Auth. Proposée une fois après
-- la publication sur evoly.me/start aux comptes créés par un code ; seule la clé publique est gardée, supprimée avec
-- le compte. Seulement un ajout : l'ancienne version, qui tourne encore quelques secondes au déploiement, l'ignore.

-- CreateTable
CREATE TABLE "Passkey" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "publicKey" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "credentialID" TEXT NOT NULL,
    "counter" INTEGER NOT NULL,
    "deviceType" TEXT NOT NULL,
    "backedUp" BOOLEAN NOT NULL,
    "transports" TEXT,
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "aaguid" TEXT,

    CONSTRAINT "Passkey_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Passkey_credentialID_key" ON "Passkey"("credentialID");

-- CreateIndex
CREATE INDEX "Passkey_userId_idx" ON "Passkey"("userId");

-- AddForeignKey
ALTER TABLE "Passkey" ADD CONSTRAINT "Passkey_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Le compteur de signatures ne recule jamais sous zéro
ALTER TABLE "Passkey" ADD CONSTRAINT "Passkey_counter_non_negative" CHECK ("counter" >= 0);
