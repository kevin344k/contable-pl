import "server-only";

import { prisma } from "@/lib/prisma";
import {
  FORMULARIO_104,
  type Casillero,
  type ResumenDeclaracion104,
} from "@/lib/declaraciones-sri";

/** Lee una declaración guardada de la empresa y normaliza sus snapshots JSON. */
export async function obtenerDeclaracionGuardada(
  empresaId: number,
  declaracionId: number,
) {
  const declaracion = await prisma.declaracionSri.findFirst({
    where: {
      id: declaracionId,
      empresaId,
      formulario: FORMULARIO_104,
    },
    include: {
      empresa: { select: { razonSocial: true, identificacion: true } },
    },
  });
  if (!declaracion) return null;

  return {
    ...declaracion,
    casillerosSnapshot: declaracion.casilleros as unknown as Casillero[],
    resumenSnapshot: declaracion.resumen as unknown as ResumenDeclaracion104,
  };
}
