-- CreateEnum
CREATE TYPE "PlanCuentasTipo" AS ENUM ('SIMPLIFICADO', 'COMPLETO_SCVS');

-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "planCuentas" "PlanCuentasTipo" NOT NULL DEFAULT 'SIMPLIFICADO';

-- Backfill: las empresas que ya tenían cargado el catálogo SCVS completo
-- (más de 100 cuentas) conservan la plantilla COMPLETO_SCVS; las demás quedan
-- en la plantilla simplificada por defecto.
UPDATE "Empresa" e
SET "planCuentas" = 'COMPLETO_SCVS'
WHERE (
  SELECT count(*) FROM "CuentaContable" c WHERE c."empresaId" = e.id
) > 100;
