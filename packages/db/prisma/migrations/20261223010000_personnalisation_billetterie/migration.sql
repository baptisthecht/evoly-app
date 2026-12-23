-- Personnalisation de la billetterie dans la nouvelle charte (RG-BRD-04 à RG-BRD-07, 23 décembre 2026) : un seul jeu
-- de réglages par organisation (sa marque), que chaque événement peut changer réglage par réglage. Haut de la page
-- (disposition), style de couleurs prêt, ordre et choix des sections ; pour un événement, son affiche, ses photos en
-- plus et la photo floutée derrière la page ; les polices importées. Vide : Evoly, ou les réglages d'avant, qui gardent
-- leur rendu. Seulement des ajouts : l'ancienne version, qui tourne encore quelques secondes au déploiement, les ignore.

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "colorStyle" TEXT,
ADD COLUMN     "galleryImageUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "layout" TEXT,
ADD COLUMN     "pageBackground" TEXT,
ADD COLUMN     "pageSections" JSONB,
ADD COLUMN     "posterImageUrl" TEXT;

-- AlterTable
ALTER TABLE "OrganizationBrand" ADD COLUMN     "colorStyle" TEXT,
ADD COLUMN     "layout" TEXT,
ADD COLUMN     "pageSections" JSONB;

-- CreateTable
CREATE TABLE "BrandFont" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BrandFont_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BrandFont_organizationId_idx" ON "BrandFont"("organizationId");

-- AddForeignKey
ALTER TABLE "BrandFont" ADD CONSTRAINT "BrandFont_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Valeurs permises (@evoly/core, appearance.ts)
ALTER TABLE "OrganizationBrand"
  ADD CONSTRAINT "OrganizationBrand_layout_known" CHECK ("layout" IS NULL OR "layout" IN ('color', 'banner', 'poster', 'full')),
  ADD CONSTRAINT "OrganizationBrand_colorStyle_known" CHECK ("colorStyle" IS NULL OR "colorStyle" IN ('evoly', 'night', 'cobalt', 'yellow', 'wine', 'sky'));

ALTER TABLE "Event"
  ADD CONSTRAINT "Event_layout_known" CHECK ("layout" IS NULL OR "layout" IN ('color', 'banner', 'poster', 'full')),
  ADD CONSTRAINT "Event_colorStyle_known" CHECK ("colorStyle" IS NULL OR "colorStyle" IN ('evoly', 'night', 'cobalt', 'yellow', 'wine', 'sky')),
  ADD CONSTRAINT "Event_pageBackground_known" CHECK ("pageBackground" IS NULL OR "pageBackground" IN ('none', 'photo')),
  ADD CONSTRAINT "Event_gallery_max_12" CHECK (cardinality("galleryImageUrls") <= 12);

ALTER TABLE "BrandFont"
  ADD CONSTRAINT "BrandFont_format_known" CHECK ("format" IN ('woff2', 'otf', 'ttf'));
