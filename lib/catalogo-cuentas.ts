// Provisión del plan de cuentas oficial de la Superintendencia de Compañías
// (SCVS) para una empresa. Se usa al crear empresas (seed / alta) y para
// completar empresas existentes tras aplicar la migración.
//
// Nota: no importa "server-only" porque también lo ejecuta `prisma/seed.ts`
// con tsx fuera de Next.js.

import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { CATALOGO_SCVS } from "./catalogo-scvs";
import { CUENTAS_POR_DEFECTO } from "./cuentas";

/**
 * Copia el catálogo SCVS completo (445 cuentas) a la empresa indicada.
 * Es idempotente: si la empresa ya tiene cuentas, no hace nada y devuelve 0.
 * Crea los niveles en orden para resolver `padreId` con los IDs reales.
 */
export async function copiarCatalogoScvs(
  empresaId: number,
  tx: Prisma.TransactionClient = prisma,
) {
  const existentes = await tx.cuentaContable.count({ where: { empresaId } });
  if (existentes > 0) return 0;

  const niveles = [...new Set(CATALOGO_SCVS.map((e) => e.nivel))].sort(
    (a, b) => a - b,
  );
  const idPorCodigo = new Map<string, number>();
  let creadas = 0;

  for (const nivel of niveles) {
    const entradas = CATALOGO_SCVS.filter((e) => e.nivel === nivel);
    if (entradas.length === 0) continue;

    await tx.cuentaContable.createMany({
      data: entradas.map((e) => ({
        empresaId,
        codigo: e.codigo,
        nombre: e.nombre,
        tipo: e.tipo,
        naturaleza: e.naturaleza,
        seccion: e.seccion,
        nivel: e.nivel,
        padreId: e.padreCodigo ? (idPorCodigo.get(e.padreCodigo) ?? null) : null,
        imputable: e.imputable,
        activa: e.activa,
        esBase: true,
        signoScvs: e.signoScvs,
        tipoScvs: e.tipoScvs,
      })),
    });
    creadas += entradas.length;

    const recien = await tx.cuentaContable.findMany({
      where: { empresaId, nivel },
      select: { id: true, codigo: true },
    });
    for (const c of recien) idPorCodigo.set(c.codigo, c.id);
  }

  return creadas;
}

/**
 * Crea las asignaciones por defecto (parametros.codigocontable_* en Contafácil)
 * usando los códigos SCVS sugeridos que existan, estén activos y sean
 * imputables. No sobrescribe asignaciones ya guardadas por la empresa.
 */
export async function crearParametrosCuentaPorDefecto(
  empresaId: number,
  tx: Prisma.TransactionClient = prisma,
) {
  const cuentas = await tx.cuentaContable.findMany({
    where: { empresaId, esBase: true },
    select: { id: true, codigo: true, tipo: true, imputable: true, activa: true },
  });
  const porCodigo = new Map(cuentas.map((c) => [c.codigo, c]));

  let creados = 0;
  for (const def of CUENTAS_POR_DEFECTO) {
    if (!def.codigoSugerido) continue;
    const cuenta = porCodigo.get(def.codigoSugerido);
    if (
      !cuenta ||
      !cuenta.activa ||
      !cuenta.imputable ||
      !def.tipos.includes(cuenta.tipo)
    ) {
      continue;
    }

    const existente = await tx.parametroCuenta.findUnique({
      where: { empresaId_uso: { empresaId, uso: def.uso } },
      select: { id: true },
    });
    if (existente) continue;

    await tx.parametroCuenta.create({
      data: { empresaId, uso: def.uso, cuentaId: cuenta.id },
    });
    creados++;
  }

  return creados;
}

/**
 * Deja a la empresa con el plan de cuentas SCVS y sus cuentas por defecto.
 * Idempotente: se puede llamar varias veces sin duplicar ni pisar cambios.
 */
export async function provisionarPlanCuentas(
  empresaId: number,
  tx: Prisma.TransactionClient = prisma,
) {
  const cuentas = await copiarCatalogoScvs(empresaId, tx);
  const parametros = await crearParametrosCuentaPorDefecto(empresaId, tx);
  return { cuentas, parametros };
}
