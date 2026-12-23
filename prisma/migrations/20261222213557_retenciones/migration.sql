-- CreateEnum
CREATE TYPE "ImpuestoRetencion" AS ENUM ('RENTA', 'IVA');

-- AlterTable
ALTER TABLE "Compra" ADD COLUMN     "retIvaPct" DECIMAL(5,2),
ADD COLUMN     "retIvaTipoId" INTEGER,
ADD COLUMN     "retRentaPct" DECIMAL(5,2),
ADD COLUMN     "retRentaTipoId" INTEGER;

-- AlterTable
ALTER TABLE "Venta" ADD COLUMN     "retIvaPct" DECIMAL(5,2),
ADD COLUMN     "retIvaTipoId" INTEGER,
ADD COLUMN     "retRentaPct" DECIMAL(5,2),
ADD COLUMN     "retRentaTipoId" INTEGER;

-- CreateTable
CREATE TABLE "TipoRetencion" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "codigo" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "impuesto" "ImpuestoRetencion" NOT NULL,
    "porcentaje" DECIMAL(5,2) NOT NULL,
    "vigenciaDesde" DATE,
    "vigenciaHasta" DATE,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "esBase" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TipoRetencion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TipoRetencion_empresaId_impuesto_idx" ON "TipoRetencion"("empresaId", "impuesto");

-- CreateIndex
CREATE INDEX "TipoRetencion_empresaId_activo_idx" ON "TipoRetencion"("empresaId", "activo");

-- CreateIndex
CREATE UNIQUE INDEX "TipoRetencion_empresaId_codigo_key" ON "TipoRetencion"("empresaId", "codigo");

-- CreateIndex
CREATE INDEX "Compra_retRentaTipoId_idx" ON "Compra"("retRentaTipoId");

-- CreateIndex
CREATE INDEX "Compra_retIvaTipoId_idx" ON "Compra"("retIvaTipoId");

-- CreateIndex
CREATE INDEX "Venta_retRentaTipoId_idx" ON "Venta"("retRentaTipoId");

-- CreateIndex
CREATE INDEX "Venta_retIvaTipoId_idx" ON "Venta"("retIvaTipoId");

-- AddForeignKey
ALTER TABLE "Venta" ADD CONSTRAINT "Venta_retRentaTipoId_fkey" FOREIGN KEY ("retRentaTipoId") REFERENCES "TipoRetencion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Venta" ADD CONSTRAINT "Venta_retIvaTipoId_fkey" FOREIGN KEY ("retIvaTipoId") REFERENCES "TipoRetencion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Compra" ADD CONSTRAINT "Compra_retRentaTipoId_fkey" FOREIGN KEY ("retRentaTipoId") REFERENCES "TipoRetencion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Compra" ADD CONSTRAINT "Compra_retIvaTipoId_fkey" FOREIGN KEY ("retIvaTipoId") REFERENCES "TipoRetencion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TipoRetencion" ADD CONSTRAINT "TipoRetencion_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;
