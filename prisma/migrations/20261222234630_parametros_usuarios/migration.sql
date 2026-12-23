-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "agenteRetencion" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "contribuyenteEspecial" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "obligadoContabilidad" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Membresia" ADD COLUMN     "activo" BOOLEAN NOT NULL DEFAULT true;

-- CreateIndex
CREATE INDEX "Membresia_empresaId_activo_idx" ON "Membresia"("empresaId", "activo");
