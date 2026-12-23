// Provisiona el plan de cuentas SCVS y las cuentas por defecto en todas las
// empresas existentes que aún no lo tengan. Es idempotente: se puede ejecutar
// tras desplegar la migración `plan_cuentas_scvs` sin duplicar datos ni pisar
// asignaciones hechas por la empresa.
//
// Uso: npm run db:plan-cuentas

import { prisma } from "../lib/prisma";
import { provisionarPlanCuentas } from "../lib/catalogo-cuentas";

async function main() {
  const empresas = await prisma.empresa.findMany({
    orderBy: { id: "asc" },
    select: { id: true, razonSocial: true },
  });

  if (empresas.length === 0) {
    console.log("No hay empresas registradas.");
    return;
  }

  let totalCuentas = 0;
  let totalParametros = 0;
  let totalRetenciones = 0;

  for (const empresa of empresas) {
    const { cuentas, parametros, retenciones, plan } = await prisma.$transaction(
      (tx) => provisionarPlanCuentas(empresa.id, tx),
    );
    totalCuentas += cuentas;
    totalParametros += parametros;
    totalRetenciones += retenciones;
    const estado =
      cuentas === 0 && parametros === 0 && retenciones === 0
        ? `ya estaba al día (${plan})`
        : `+${cuentas} cuentas (${plan}), +${parametros} cuentas por defecto, +${retenciones} tipos de retención`;
    console.log(`Empresa ${empresa.id} (${empresa.razonSocial}): ${estado}`);
  }

  console.log(
    `Listo: ${empresas.length} empresas revisadas, ${totalCuentas} cuentas, ${totalParametros} parámetros y ${totalRetenciones} tipos de retención creados.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
