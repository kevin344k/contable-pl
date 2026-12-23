// Provisión del plan de cuentas oficial de la Superintendencia de Compañías
// (SCVS) para una empresa. Se usa al crear empresas (seed / alta) y para
// completar empresas existentes tras aplicar la migración.
//
// Nota: no importa "server-only" porque también lo ejecuta `prisma/seed.ts`
// con tsx fuera de Next.js.

import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { CATALOGO_SCVS, type EntradaCatalogoScvs } from "./catalogo-scvs";
import { CATALOGO_SIMPLIFICADO } from "./plan-simplificado";
import { CUENTAS_POR_DEFECTO } from "./cuentas";
import { provisionarTiposRetencion } from "./catalogo-retenciones";

/**
 * Copia un catálogo de cuentas base a la empresa indicada. Crea los niveles en
 * orden para resolver `padreId` con los IDs reales.
 *  - Sin `soloFaltantes`: si la empresa ya tiene cuentas, no hace nada.
 *  - Con `soloFaltantes`: agrega únicamente los códigos que aún no existen
 *    (útil para ampliar del plan simplificado al catálogo SCVS completo sin
 *    tocar cuentas propias ni configuraciones existentes).
 */
async function copiarCatalogo(
  empresaId: number,
  tx: Prisma.TransactionClient,
  catalogo: EntradaCatalogoScvs[],
  { soloFaltantes }: { soloFaltantes: boolean },
) {
  const existentes = await tx.cuentaContable.findMany({
    where: { empresaId },
    select: { id: true, codigo: true },
  });
  if (!soloFaltantes && existentes.length > 0) return 0;

  const codigosExistentes = new Set(existentes.map((c) => c.codigo));
  const aCrear = catalogo.filter((e) => !codigosExistentes.has(e.codigo));
  if (aCrear.length === 0) return 0;

  const niveles = [...new Set(aCrear.map((e) => e.nivel))].sort(
    (a, b) => a - b,
  );
  const idPorCodigo = new Map(existentes.map((c) => [c.codigo, c.id]));
  let creadas = 0;

  for (const nivel of niveles) {
    const entradas = aCrear.filter((e) => e.nivel === nivel);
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
      where: {
        empresaId,
        codigo: { in: entradas.map((e) => e.codigo) },
      },
      select: { id: true, codigo: true },
    });
    for (const c of recien) idPorCodigo.set(c.codigo, c.id);
  }

  return creadas;
}

/**
 * Copia el catálogo SCVS completo (445 cuentas) a la empresa indicada.
 * Es idempotente: si la empresa ya tiene cuentas, no hace nada y devuelve 0.
 */
export async function copiarCatalogoScvs(
  empresaId: number,
  tx: Prisma.TransactionClient = prisma,
) {
  return copiarCatalogo(empresaId, tx, CATALOGO_SCVS, { soloFaltantes: false });
}

/**
 * Copia la plantilla simplificada a la empresa indicada (solo si aún no tiene
 * cuentas).
 */
export async function copiarPlanSimplificado(
  empresaId: number,
  tx: Prisma.TransactionClient = prisma,
) {
  return copiarCatalogo(empresaId, tx, CATALOGO_SIMPLIFICADO, {
    soloFaltantes: false,
  });
}

/**
 * Amplía el plan actual de la empresa al catálogo SCVS completo agregando solo
 * las cuentas base que faltan; conserva cuentas propias y nombres editados.
 */
export async function ampliarCatalogoScvs(
  empresaId: number,
  tx: Prisma.TransactionClient = prisma,
) {
  return copiarCatalogo(empresaId, tx, CATALOGO_SCVS, { soloFaltantes: true });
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
 * Deja a la empresa con el plan de cuentas de su plantilla (simplificado por
 * defecto o catálogo SCVS completo), sus cuentas por defecto y el catálogo base
 * de tipos de retención. Idempotente: se puede llamar varias veces sin
 * duplicar ni pisar cambios.
 */
export async function provisionarPlanCuentas(
  empresaId: number,
  tx: Prisma.TransactionClient = prisma,
) {
  const empresa = await tx.empresa.findUnique({
    where: { id: empresaId },
    select: { planCuentas: true },
  });
  const plan = empresa?.planCuentas ?? "SIMPLIFICADO";
  const cuentas =
    plan === "COMPLETO_SCVS"
      ? await copiarCatalogoScvs(empresaId, tx)
      : await copiarPlanSimplificado(empresaId, tx);
  const parametros = await crearParametrosCuentaPorDefecto(empresaId, tx);
  const retenciones = await provisionarTiposRetencion(empresaId, tx);
  return { cuentas, parametros, retenciones, plan };
}
