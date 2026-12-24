-- AlterTable
ALTER TABLE "Proveedor" ADD COLUMN     "retencionFuenteId" INTEGER,
ADD COLUMN     "retencionIvaId" INTEGER,
ADD COLUMN     "tipoContribuyente" TEXT;

-- AddForeignKey
ALTER TABLE "Proveedor" ADD CONSTRAINT "Proveedor_retencionFuenteId_fkey" FOREIGN KEY ("retencionFuenteId") REFERENCES "TipoRetencion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Proveedor" ADD CONSTRAINT "Proveedor_retencionIvaId_fkey" FOREIGN KEY ("retencionIvaId") REFERENCES "TipoRetencion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Normaliza el sustento tributario histórico al catálogo de 14 opciones del SRI.
UPDATE "Proveedor"
SET "sustento" = '01 - Crédito Tributario Para Declaraciones De IVA (Servicios Y Bienes Distintos De Inventarios Y Activos Fijos)'
WHERE "sustento" = '01 - Crédito tributario';

UPDATE "Compra"
SET "sustento" = '01 - Crédito Tributario Para Declaraciones De IVA (Servicios Y Bienes Distintos De Inventarios Y Activos Fijos)'
WHERE "sustento" = '01 - Crédito tributario';
