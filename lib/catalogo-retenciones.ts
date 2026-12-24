// Provisión del catálogo base de tipos de retención y resolución validada de
// los tipos usados por ventas y compras (R2).
//
// Nota: no importa "server-only" porque también lo ejecuta `prisma/seed.ts`
// con tsx fuera de Next.js.

import type {
  ImpuestoRetencion,
  Prisma,
  TipoRetencion,
} from "@prisma/client";
import { prisma } from "./prisma";
import {
  IMPUESTO_RETENCION_LABEL,
  RETENCIONES_BASE,
} from "./retenciones";

/**
 * Crea los tipos de retención base (SRI) que aún no existan en la empresa.
 * Es idempotente: no duplica ni pisa cambios hechos por la empresa.
 */
export async function provisionarTiposRetencion(
  empresaId: number,
  tx: Prisma.TransactionClient = prisma,
) {
  const existentes = await tx.tipoRetencion.findMany({
    where: { empresaId },
    select: { codigo: true },
  });
  const codigos = new Set(existentes.map((t) => t.codigo.toUpperCase()));
  const faltantes = RETENCIONES_BASE.filter(
    (r) => !codigos.has(r.codigo.toUpperCase()),
  );
  if (faltantes.length === 0) return 0;

  await tx.tipoRetencion.createMany({
    data: faltantes.map((r) => ({
      empresaId,
      codigo: r.codigo,
      descripcion: r.descripcion,
      impuesto: r.impuesto ?? null,
      porcentaje: r.porcentaje,
      activo: true,
      esBase: true,
    })),
  });
  return faltantes.length;
}

/** Normaliza una fecha al día calendario (UTC) para comparar con @db.Date. */
function soloDia(fecha: Date) {
  return new Date(
    Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()),
  );
}

export type ResultadoTipoRetencion = {
  tipo: TipoRetencion | null;
  error?: string;
};

/**
 * Resuelve y valida un tipo de retención enviado por el formulario:
 * debe pertenecer a la empresa, corresponder al impuesto esperado, estar
 * activo y estar vigente a la fecha del comprobante. Devuelve el tipo con su
 * porcentaje para guardar la «foto» del porcentaje aplicado en el documento.
 */
export async function resolverTipoRetencion(
  empresaId: number,
  tipoId: number,
  impuesto: ImpuestoRetencion,
  fecha: Date,
): Promise<ResultadoTipoRetencion> {
  if (!tipoId) return { tipo: null };

  const tipo = await prisma.tipoRetencion.findFirst({
    where: { id: tipoId, empresaId },
  });
  const nombreImpuesto = IMPUESTO_RETENCION_LABEL[impuesto].toLowerCase();

  if (!tipo) {
    return {
      tipo: null,
      error: `El casillero de retención de ${nombreImpuesto} seleccionado no pertenece a esta empresa.`,
    };
  }
  if (!tipo.impuesto) {
    return {
      tipo: null,
      error: `El casillero de retención ${tipo.codigo} no tiene impuesto definido (Renta o IVA). Edítalo en Retenciones antes de usarlo.`,
    };
  }
  if (tipo.impuesto !== impuesto) {
    return {
      tipo: null,
      error: `El casillero de retención ${tipo.codigo} no corresponde al impuesto de ${nombreImpuesto}.`,
    };
  }
  if (tipo.porcentaje === null) {
    return {
      tipo: null,
      error: `El casillero de retención ${tipo.codigo} no tiene porcentaje definido. Edítalo en Retenciones antes de usarlo.`,
    };
  }
  if (!tipo.activo) {
    return {
      tipo: null,
      error: `El casillero de retención ${tipo.codigo} está inactivo. Elige otro tipo o actívalo en Retenciones.`,
    };
  }

  const dia = soloDia(fecha);
  if (tipo.vigenciaDesde && dia < tipo.vigenciaDesde) {
    return {
      tipo: null,
      error: `El casillero de retención ${tipo.codigo} no está vigente para la fecha del comprobante (rige desde ${tipo.vigenciaDesde.toISOString().slice(0, 10)}).`,
    };
  }
  if (tipo.vigenciaHasta && dia > tipo.vigenciaHasta) {
    return {
      tipo: null,
      error: `El casillero de retención ${tipo.codigo} no está vigente para la fecha del comprobante (rigió hasta ${tipo.vigenciaHasta.toISOString().slice(0, 10)}).`,
    };
  }

  return { tipo };
}
