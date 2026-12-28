"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireEmpresa } from "@/lib/auth";
import {
  ORIGEN_ASIENTO_LABEL,
  formatearNumeroAsiento,
  type OrigenAsientoValor,
} from "@/lib/reglas-contables";
import {
  crearAsientoManual,
  generarPendientes,
  type ErrorGeneracion,
  type LineaEntrada,
} from "@/lib/contabilidad/generador";

export type EstadoAsientoManual = { error?: string };
export type ResultadoAccionAsiento = { error?: string };
export type ResultadoGenerarPendientes =
  | { ok: true; generados: number; errores: ErrorGeneracion[] }
  | { ok: false; error: string };

const fechaSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Selecciona una fecha válida.");

function parsearMonto(raw: string): number | null {
  const limpio = raw.trim().replace(",", ".");
  if (limpio === "") return 0;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : null;
}

function revalidarContabilidad(empresaId: number) {
  revalidatePath(`/empresa/${empresaId}/contabilidad/libros-diarios`);
  revalidatePath(`/empresa/${empresaId}/dashboard`);
  revalidatePath(`/empresa/${empresaId}/contabilidad/generador-diarios`);
}

/**
 * Crea un asiento manual en el libro diario. Valida partida doble, que las
 * cuentas sean de la empresa, activas e imputables y que los centros de costo
 * estén activos. `insertarAsiento` repite estas validaciones como última
 * barrera antes de guardar.
 */
export async function crearAsientoManualAction(
  empresaId: number,
  _prev: EstadoAsientoManual,
  formData: FormData,
): Promise<EstadoAsientoManual> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede crear asientos." };
  }

  const fechaRaw = String(formData.get("fecha") ?? "");
  if (!fechaSchema.safeParse(fechaRaw).success) {
    return { error: "Selecciona una fecha válida." };
  }
  const fecha = new Date(`${fechaRaw}T12:00:00`);
  if (Number.isNaN(fecha.getTime())) {
    return { error: "La fecha no es válida." };
  }

  const concepto = String(formData.get("concepto") ?? "").trim();
  if (concepto.length < 3) {
    return { error: "Ingresa el concepto del asiento (mínimo 3 caracteres)." };
  }
  if (concepto.length > 200) {
    return { error: "El concepto es demasiado largo (máximo 200 caracteres)." };
  }

  const cuentaIds = formData.getAll("cuentaId").map((v) => String(v).trim());
  const centroIds = formData.getAll("centroCostoId").map((v) => String(v).trim());
  const terceros = formData.getAll("tercero").map((v) => String(v).trim());
  const documentos = formData.getAll("documento").map((v) => String(v).trim());
  const debes = formData.getAll("debe").map((v) => String(v).trim());
  const haberes = formData.getAll("haber").map((v) => String(v).trim());
  const n = Math.max(cuentaIds.length, debes.length, haberes.length);

  const lineas: LineaEntrada[] = [];
  for (let i = 0; i < n; i++) {
    const cuentaRaw = cuentaIds[i] ?? "";
    const centroRaw = centroIds[i] ?? "";
    const tercero = terceros[i] ?? "";
    const documento = documentos[i] ?? "";
    const debeRaw = debes[i] ?? "";
    const haberRaw = haberes[i] ?? "";
    const vacia =
      !cuentaRaw && !centroRaw && !tercero && !documento && !debeRaw && !haberRaw;
    if (vacia) continue;

    const numeroLinea = lineas.length + 1;
    if (!/^\d+$/.test(cuentaRaw) || Number(cuentaRaw) <= 0) {
      return { error: `Selecciona la cuenta en la línea ${numeroLinea}.` };
    }
    const debe = parsearMonto(debeRaw);
    const haber = parsearMonto(haberRaw);
    if (debe === null || haber === null) {
      return { error: `La línea ${numeroLinea} tiene un monto inválido.` };
    }
    let centroCostoId: number | null = null;
    if (centroRaw) {
      if (!/^\d+$/.test(centroRaw) || Number(centroRaw) <= 0) {
        return { error: `El centro de costo de la línea ${numeroLinea} no es válido.` };
      }
      centroCostoId = Number(centroRaw);
    }
    if (tercero.length > 160) {
      return {
        error: `El tercero de la línea ${numeroLinea} es demasiado largo (máximo 160 caracteres).`,
      };
    }
    if (documento.length > 60) {
      return {
        error: `El documento de la línea ${numeroLinea} es demasiado largo (máximo 60 caracteres).`,
      };
    }
    lineas.push({
      cuentaId: Number(cuentaRaw),
      debe,
      haber,
      centroCostoId,
      tercero: tercero || null,
      documento: documento || null,
    });
  }

  if (lineas.length < 2) {
    return { error: "El asiento debe tener al menos dos líneas." };
  }

  const ids = [...new Set(lineas.map((l) => l.cuentaId))];
  const cuentas = await prisma.cuentaContable.findMany({
    where: { empresaId, id: { in: ids } },
    select: { id: true, codigo: true, nombre: true, activa: true, imputable: true },
  });
  const cuentaPorId = new Map(cuentas.map((c) => [c.id, c]));
  for (let i = 0; i < lineas.length; i++) {
    const c = cuentaPorId.get(lineas[i].cuentaId);
    if (!c) {
      return { error: `La cuenta de la línea ${i + 1} no pertenece a esta empresa.` };
    }
    if (!c.activa) {
      return {
        error: `La cuenta ${c.codigo} ${c.nombre} (línea ${i + 1}) está inactiva y no puede recibir movimientos.`,
      };
    }
    if (!c.imputable) {
      return {
        error: `La cuenta ${c.codigo} ${c.nombre} (línea ${i + 1}) es de agrupación y no recibe movimientos. Elige una subcuenta imputable.`,
      };
    }
  }

  const centrosIds = [
    ...new Set(
      lineas
        .map((l) => l.centroCostoId)
        .filter((v): v is number => typeof v === "number"),
    ),
  ];
  if (centrosIds.length > 0) {
    const centros = await prisma.centroCosto.findMany({
      where: { empresaId, id: { in: centrosIds } },
      select: { id: true, nombre: true, activo: true },
    });
    const centroPorId = new Map(centros.map((c) => [c.id, c]));
    for (let i = 0; i < lineas.length; i++) {
      const cid = lineas[i].centroCostoId;
      if (!cid) continue;
      const centro = centroPorId.get(cid);
      if (!centro) {
        return {
          error: `El centro de costo de la línea ${i + 1} no pertenece a esta empresa.`,
        };
      }
      if (!centro.activo) {
        return {
          error: `El centro de costo «${centro.nombre}» (línea ${i + 1}) está inactivo.`,
        };
      }
    }
  }

  const r = await crearAsientoManual(empresaId, { fecha, concepto, lineas });
  if (!r.ok) return { error: r.error };

  revalidarContabilidad(empresaId);
  redirect(
    `/empresa/${empresaId}/contabilidad/libros-diarios?creado=1&asiento=${r.numero}`,
  );
}

/** Anula lógicamente un asiento manual. Los automáticos se anulan desde su documento. */
export async function anularAsientoAction(
  empresaId: number,
  asientoId: number,
): Promise<ResultadoAccionAsiento> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede anular asientos." };
  }

  const asiento = await prisma.asiento.findFirst({
    where: { id: asientoId, empresaId },
    select: { id: true, numero: true, estado: true, origen: true },
  });
  if (!asiento) return { error: "El asiento no existe en esta empresa." };
  if (asiento.estado === "ANULADO") return {};

  if (asiento.origen !== "MANUAL") {
    const origen =
      ORIGEN_ASIENTO_LABEL[asiento.origen as OrigenAsientoValor] ?? asiento.origen;
    return {
      error: `El asiento ${formatearNumeroAsiento(asiento.numero)} fue generado automáticamente por un documento (${origen}). Para anularlo, devuelve ese documento a Pendiente o Anulado.`,
    };
  }

  await prisma.asiento.update({
    where: { id: asiento.id },
    data: { estado: "ANULADO" },
  });
  revalidarContabilidad(empresaId);
  return {};
}

/** Genera en lote los asientos de los documentos contabilizados que aún no tienen. */
export async function generarPendientesAction(
  empresaId: number,
): Promise<ResultadoGenerarPendientes> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { ok: false, error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return { ok: false, error: "Tu usuario es de solo lectura y no puede generar asientos." };
  }

  try {
    const r = await generarPendientes(empresaId);
    revalidarContabilidad(empresaId);
    revalidatePath(`/empresa/${empresaId}/ventas`);
    revalidatePath(`/empresa/${empresaId}/compras`);
    revalidatePath(`/empresa/${empresaId}/gastos`);
    return { ok: true, generados: r.generados, errores: r.errores };
  } catch (e) {
    console.error("generarPendientesAction", e);
    return {
      ok: false,
      error: "No se pudieron generar los asientos. Intenta nuevamente.",
    };
  }
}
