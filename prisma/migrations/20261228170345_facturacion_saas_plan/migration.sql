-- CreateEnum
CREATE TYPE "PlanEmpresa" AS ENUM ('FACTURADOR', 'CONTABILIDAD');

-- CreateEnum
CREATE TYPE "EstadoFacturaElectronica" AS ENUM ('BORRADOR', 'ERROR', 'RECIBIDA', 'DEVUELTA', 'AUTORIZADO', 'NO_AUTORIZADO', 'EN_PROCESO');

-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "ambienteSri" TEXT NOT NULL DEFAULT '1',
ADD COLUMN     "direccionEstablecimiento" TEXT,
ADD COLUMN     "establecimientoSri" TEXT NOT NULL DEFAULT '001',
ADD COLUMN     "plan" "PlanEmpresa" NOT NULL DEFAULT 'CONTABILIDAD',
ADD COLUMN     "puntoEmisionSri" TEXT NOT NULL DEFAULT '001';

-- CreateTable
CREATE TABLE "SecuenciaSri" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "tipoComprobante" TEXT NOT NULL DEFAULT '01',
    "ambiente" TEXT NOT NULL,
    "establecimiento" TEXT NOT NULL,
    "puntoEmision" TEXT NOT NULL,
    "ultimoSecuencial" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SecuenciaSri_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FacturaElectronica" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "clienteId" INTEGER,
    "numeroComprobante" TEXT NOT NULL,
    "establecimiento" TEXT NOT NULL,
    "puntoEmision" TEXT NOT NULL,
    "secuencial" TEXT NOT NULL,
    "ambiente" TEXT NOT NULL DEFAULT '1',
    "fechaEmision" TIMESTAMP(3) NOT NULL,
    "tipoIdentificacionComprador" TEXT NOT NULL,
    "identificacionComprador" TEXT NOT NULL,
    "razonSocialComprador" TEXT NOT NULL,
    "direccionComprador" TEXT,
    "correoComprador" TEXT,
    "subtotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "descuento" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "iva" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "propina" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "formaPago" TEXT NOT NULL DEFAULT '01',
    "estado" "EstadoFacturaElectronica" NOT NULL DEFAULT 'BORRADOR',
    "claveAcceso" TEXT,
    "numeroAutorizacion" TEXT,
    "fechaAutorizacion" TIMESTAMP(3),
    "xmlFirmado" TEXT,
    "xmlAutorizado" TEXT,
    "mensaje" TEXT,
    "diagnostico" JSONB,
    "creadoPorId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FacturaElectronica_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FacturaElectronicaDetalle" (
    "id" SERIAL NOT NULL,
    "facturaId" INTEGER NOT NULL,
    "codigoPrincipal" TEXT NOT NULL DEFAULT '',
    "descripcion" TEXT NOT NULL,
    "cantidad" DECIMAL(14,6) NOT NULL,
    "precioUnitario" DECIMAL(14,6) NOT NULL,
    "descuento" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "subtotal" DECIMAL(14,2) NOT NULL,
    "tarifaIva" DECIMAL(5,2) NOT NULL DEFAULT 15,
    "codigoPorcentajeIva" TEXT NOT NULL DEFAULT '4',
    "valorIva" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "FacturaElectronicaDetalle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SecuenciaSri_empresaId_idx" ON "SecuenciaSri"("empresaId");

-- CreateIndex
CREATE UNIQUE INDEX "SecuenciaSri_empresaId_tipoComprobante_ambiente_establecimi_key" ON "SecuenciaSri"("empresaId", "tipoComprobante", "ambiente", "establecimiento", "puntoEmision");

-- CreateIndex
CREATE UNIQUE INDEX "FacturaElectronica_claveAcceso_key" ON "FacturaElectronica"("claveAcceso");

-- CreateIndex
CREATE INDEX "FacturaElectronica_empresaId_fechaEmision_idx" ON "FacturaElectronica"("empresaId", "fechaEmision");

-- CreateIndex
CREATE INDEX "FacturaElectronica_empresaId_estado_idx" ON "FacturaElectronica"("empresaId", "estado");

-- CreateIndex
CREATE INDEX "FacturaElectronica_clienteId_idx" ON "FacturaElectronica"("clienteId");

-- CreateIndex
CREATE INDEX "FacturaElectronica_creadoPorId_idx" ON "FacturaElectronica"("creadoPorId");

-- CreateIndex
CREATE UNIQUE INDEX "FacturaElectronica_empresaId_numeroComprobante_key" ON "FacturaElectronica"("empresaId", "numeroComprobante");

-- CreateIndex
CREATE INDEX "FacturaElectronicaDetalle_facturaId_idx" ON "FacturaElectronicaDetalle"("facturaId");

-- AddForeignKey
ALTER TABLE "SecuenciaSri" ADD CONSTRAINT "SecuenciaSri_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacturaElectronica" ADD CONSTRAINT "FacturaElectronica_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacturaElectronica" ADD CONSTRAINT "FacturaElectronica_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacturaElectronica" ADD CONSTRAINT "FacturaElectronica_creadoPorId_fkey" FOREIGN KEY ("creadoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FacturaElectronicaDetalle" ADD CONSTRAINT "FacturaElectronicaDetalle_facturaId_fkey" FOREIGN KEY ("facturaId") REFERENCES "FacturaElectronica"("id") ON DELETE CASCADE ON UPDATE CASCADE;
