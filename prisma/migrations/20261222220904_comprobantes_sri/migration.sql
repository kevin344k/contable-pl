-- CreateEnum
CREATE TYPE "DireccionComprobante" AS ENUM ('RECIBIDO', 'EMITIDO');

-- CreateEnum
CREATE TYPE "TipoComprobanteSri" AS ENUM ('FACTURA', 'NOTA_CREDITO', 'NOTA_DEBITO', 'COMPROBANTE_RETENCION', 'GUIA_REMISION', 'LIQUIDACION_COMPRA', 'NOTA_VENTA');

-- CreateEnum
CREATE TYPE "EstadoSri" AS ENUM ('AUTORIZADO', 'ANULADO', 'NO_AUTORIZADO');

-- CreateEnum
CREATE TYPE "FaseComprobante" AS ENUM ('RECIBIDO', 'PROCESADO', 'CONTABILIZADO');

-- CreateTable
CREATE TABLE "ComprobanteSri" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "direccion" "DireccionComprobante" NOT NULL,
    "tipo" "TipoComprobanteSri" NOT NULL,
    "claveAcceso" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "fechaEmision" TIMESTAMP(3) NOT NULL,
    "rucEmisor" TEXT NOT NULL,
    "razonSocialEmisor" TEXT NOT NULL,
    "rucReceptor" TEXT NOT NULL,
    "razonSocialReceptor" TEXT NOT NULL,
    "baseImponible" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "iva" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "estadoSri" "EstadoSri" NOT NULL DEFAULT 'AUTORIZADO',
    "fase" "FaseComprobante" NOT NULL DEFAULT 'RECIBIDO',
    "documentoRelacionado" TEXT,
    "xml" TEXT,
    "compraId" INTEGER,
    "ventaId" INTEGER,
    "creoDocumento" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ComprobanteSri_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ComprobanteSri_compraId_key" ON "ComprobanteSri"("compraId");

-- CreateIndex
CREATE UNIQUE INDEX "ComprobanteSri_ventaId_key" ON "ComprobanteSri"("ventaId");

-- CreateIndex
CREATE INDEX "ComprobanteSri_empresaId_direccion_idx" ON "ComprobanteSri"("empresaId", "direccion");

-- CreateIndex
CREATE INDEX "ComprobanteSri_empresaId_fase_idx" ON "ComprobanteSri"("empresaId", "fase");

-- CreateIndex
CREATE INDEX "ComprobanteSri_empresaId_estadoSri_idx" ON "ComprobanteSri"("empresaId", "estadoSri");

-- CreateIndex
CREATE INDEX "ComprobanteSri_empresaId_tipo_idx" ON "ComprobanteSri"("empresaId", "tipo");

-- CreateIndex
CREATE INDEX "ComprobanteSri_empresaId_fechaEmision_idx" ON "ComprobanteSri"("empresaId", "fechaEmision");

-- CreateIndex
CREATE UNIQUE INDEX "ComprobanteSri_empresaId_claveAcceso_key" ON "ComprobanteSri"("empresaId", "claveAcceso");

-- AddForeignKey
ALTER TABLE "ComprobanteSri" ADD CONSTRAINT "ComprobanteSri_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComprobanteSri" ADD CONSTRAINT "ComprobanteSri_compraId_fkey" FOREIGN KEY ("compraId") REFERENCES "Compra"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComprobanteSri" ADD CONSTRAINT "ComprobanteSri_ventaId_fkey" FOREIGN KEY ("ventaId") REFERENCES "Venta"("id") ON DELETE SET NULL ON UPDATE CASCADE;
