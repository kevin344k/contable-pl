-- CreateEnum
CREATE TYPE "TipoDeclaracionSri" AS ENUM ('ORIGINAL', 'SUSTITUTIVA');

-- CreateEnum
CREATE TYPE "EstadoDeclaracionSri" AS ENUM ('BORRADOR', 'PRESENTADA');

-- CreateTable
CREATE TABLE "DeclaracionSri" (
    "id" SERIAL NOT NULL,
    "empresaId" INTEGER NOT NULL,
    "formulario" TEXT NOT NULL DEFAULT '104',
    "periodo" TEXT NOT NULL,
    "tipo" "TipoDeclaracionSri" NOT NULL DEFAULT 'ORIGINAL',
    "estado" "EstadoDeclaracionSri" NOT NULL DEFAULT 'BORRADOR',
    "numeroDeclaracion" TEXT,
    "fechaPresentacion" TIMESTAMP(3),
    "observacion" TEXT,
    "casilleros" JSONB NOT NULL,
    "resumen" JSONB NOT NULL,
    "valorAPagar" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "creditoTributario" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "generadoPorId" INTEGER,
    "sustitutivaDeId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeclaracionSri_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DeclaracionSri_empresaId_formulario_periodo_idx" ON "DeclaracionSri"("empresaId", "formulario", "periodo");

-- CreateIndex
CREATE INDEX "DeclaracionSri_empresaId_estado_idx" ON "DeclaracionSri"("empresaId", "estado");

-- CreateIndex
CREATE INDEX "DeclaracionSri_generadoPorId_idx" ON "DeclaracionSri"("generadoPorId");

-- CreateIndex
CREATE INDEX "DeclaracionSri_sustitutivaDeId_idx" ON "DeclaracionSri"("sustitutivaDeId");

-- AddForeignKey
ALTER TABLE "DeclaracionSri" ADD CONSTRAINT "DeclaracionSri_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeclaracionSri" ADD CONSTRAINT "DeclaracionSri_generadoPorId_fkey" FOREIGN KEY ("generadoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeclaracionSri" ADD CONSTRAINT "DeclaracionSri_sustitutivaDeId_fkey" FOREIGN KEY ("sustitutivaDeId") REFERENCES "DeclaracionSri"("id") ON DELETE SET NULL ON UPDATE CASCADE;
