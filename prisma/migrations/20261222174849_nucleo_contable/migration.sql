-- CreateEnum
CREATE TYPE "OrigenAsiento" AS ENUM ('MANUAL', 'VENTA', 'COMPRA', 'GASTO');

-- CreateEnum
CREATE TYPE "EstadoAsiento" AS ENUM ('CONTABILIZADO', 'ANULADO');

-- AlterTable
ALTER TABLE "Compra" ADD COLUMN     "formaPago" TEXT NOT NULL DEFAULT 'CREDITO';

-- AlterTable
ALTER TABLE "Gasto" ADD COLUMN     "formaPago" TEXT NOT NULL DEFAULT 'CAJA';

-- AlterTable
ALTER TABLE "Venta" ADD COLUMN     "formaPago" TEXT NOT NULL DEFAULT 'CREDITO',
ADD COLUMN     "tipoIngreso" TEXT NOT NULL DEFAULT 'BIENES';

-- CreateTable
CREATE TABLE "CentroCosto" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CentroCosto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Asiento" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "numero" INTEGER NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "concepto" TEXT NOT NULL,
    "estado" "EstadoAsiento" NOT NULL DEFAULT 'CONTABILIZADO',
    "origen" "OrigenAsiento" NOT NULL DEFAULT 'MANUAL',
    "origenId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Asiento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AsientoDetalle" (
    "id" SERIAL NOT NULL,
    "asientoId" INTEGER NOT NULL,
    "cuentaId" INTEGER NOT NULL,
    "centroCostoId" INTEGER,
    "debe" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "haber" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "tercero" TEXT,
    "documento" TEXT,

    CONSTRAINT "AsientoDetalle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CentroCosto_empresaId_idx" ON "CentroCosto"("empresaId");

-- CreateIndex
CREATE UNIQUE INDEX "CentroCosto_empresaId_codigo_key" ON "CentroCosto"("empresaId", "codigo");

-- CreateIndex
CREATE INDEX "Asiento_empresaId_fecha_idx" ON "Asiento"("empresaId", "fecha");

-- CreateIndex
CREATE INDEX "Asiento_empresaId_estado_idx" ON "Asiento"("empresaId", "estado");

-- CreateIndex
CREATE INDEX "Asiento_empresaId_origen_origenId_idx" ON "Asiento"("empresaId", "origen", "origenId");

-- CreateIndex
CREATE UNIQUE INDEX "Asiento_empresaId_numero_key" ON "Asiento"("empresaId", "numero");

-- CreateIndex
CREATE UNIQUE INDEX "Asiento_empresaId_origen_origenId_key" ON "Asiento"("empresaId", "origen", "origenId");

-- CreateIndex
CREATE INDEX "AsientoDetalle_asientoId_idx" ON "AsientoDetalle"("asientoId");

-- CreateIndex
CREATE INDEX "AsientoDetalle_cuentaId_idx" ON "AsientoDetalle"("cuentaId");

-- CreateIndex
CREATE INDEX "AsientoDetalle_centroCostoId_idx" ON "AsientoDetalle"("centroCostoId");

-- AddForeignKey
ALTER TABLE "CentroCosto" ADD CONSTRAINT "CentroCosto_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Asiento" ADD CONSTRAINT "Asiento_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsientoDetalle" ADD CONSTRAINT "AsientoDetalle_asientoId_fkey" FOREIGN KEY ("asientoId") REFERENCES "Asiento"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsientoDetalle" ADD CONSTRAINT "AsientoDetalle_cuentaId_fkey" FOREIGN KEY ("cuentaId") REFERENCES "CuentaContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsientoDetalle" ADD CONSTRAINT "AsientoDetalle_centroCostoId_fkey" FOREIGN KEY ("centroCostoId") REFERENCES "CentroCosto"("id") ON DELETE SET NULL ON UPDATE CASCADE;
