-- CreateEnum
CREATE TYPE "TipoCuenta" AS ENUM ('ACTIVO', 'PASIVO', 'PATRIMONIO', 'INGRESO', 'COSTO', 'GASTO', 'RESULTADO', 'ORDEN');

-- CreateEnum
CREATE TYPE "NaturalezaCuenta" AS ENUM ('DEUDORA', 'ACREEDORA');

-- CreateEnum
CREATE TYPE "SeccionScvs" AS ENUM ('SITUACION_FINANCIERA', 'RESULTADO_INTEGRAL', 'FLUJO_EFECTIVO', 'CAMBIO_PATRIMONIO');

-- CreateEnum
CREATE TYPE "UsoCuenta" AS ENUM ('CLIENTES', 'PROVEEDORES', 'CAJA', 'BANCOS', 'VENTAS_BIENES', 'VENTAS_SERVICIOS', 'IVA_VENTAS', 'IVA_COMPRAS', 'RET_IVA_VENTAS', 'RET_RENTA_VENTAS', 'RET_IVA_COMPRAS', 'RET_RENTA_COMPRAS', 'INVENTARIO', 'COSTO_VENTAS');

-- CreateTable
CREATE TABLE "CuentaContable" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipo" "TipoCuenta" NOT NULL,
    "naturaleza" "NaturalezaCuenta" NOT NULL,
    "seccion" "SeccionScvs" NOT NULL,
    "nivel" INTEGER NOT NULL,
    "padreId" INTEGER,
    "imputable" BOOLEAN NOT NULL DEFAULT false,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "esBase" BOOLEAN NOT NULL DEFAULT false,
    "signoScvs" TEXT,
    "tipoScvs" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CuentaContable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParametroCuenta" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "uso" "UsoCuenta" NOT NULL,
    "cuentaId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ParametroCuenta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CuentaContable_empresaId_padreId_idx" ON "CuentaContable"("empresaId", "padreId");

-- CreateIndex
CREATE INDEX "CuentaContable_empresaId_tipo_idx" ON "CuentaContable"("empresaId", "tipo");

-- CreateIndex
CREATE UNIQUE INDEX "CuentaContable_empresaId_codigo_key" ON "CuentaContable"("empresaId", "codigo");

-- CreateIndex
CREATE INDEX "ParametroCuenta_empresaId_idx" ON "ParametroCuenta"("empresaId");

-- CreateIndex
CREATE INDEX "ParametroCuenta_cuentaId_idx" ON "ParametroCuenta"("cuentaId");

-- CreateIndex
CREATE UNIQUE INDEX "ParametroCuenta_empresaId_uso_key" ON "ParametroCuenta"("empresaId", "uso");

-- AddForeignKey
ALTER TABLE "CuentaContable" ADD CONSTRAINT "CuentaContable_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CuentaContable" ADD CONSTRAINT "CuentaContable_padreId_fkey" FOREIGN KEY ("padreId") REFERENCES "CuentaContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParametroCuenta" ADD CONSTRAINT "ParametroCuenta_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParametroCuenta" ADD CONSTRAINT "ParametroCuenta_cuentaId_fkey" FOREIGN KEY ("cuentaId") REFERENCES "CuentaContable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
