// Provisiona los tipos de retención base (SRI) en todas las empresas que aún
// no los tengan. Es idempotente: no duplica ni pisa cambios hechos por la
// empresa. Se puede ejecutar tras desplegar la migración `retenciones`.
//
// Uso: npm run db:retenciones

import { prisma } from "../lib/prisma";
import { provisionarTiposRetencion } from "../lib/catalogo-retenciones";

async function main() {
  const empresas = await prisma.empresa.findMany({
    orderBy: { id: "asc" },
    select: { id: true, razonSocial: true },
  });

  if (empresas.length === 0) {
    console.log("No hay empresas registradas.");
    return;
  }

  let total = 0;
  for (const empresa of empresas) {
    const creados = await prisma.$transaction((tx) =>
      provisionarTiposRetencion(empresa.id, tx),
    );
    total += creados;
    const estado =
      creados === 0
        ? "ya estaba al día"
        : `+${creados} tipos de retención`;
    console.log(`Empresa ${empresa.id} (${empresa.razonSocial}): ${estado}`);
  }

  console.log(
    `Listo: ${empresas.length} empresas revisadas, ${total} tipos de retención creados.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
