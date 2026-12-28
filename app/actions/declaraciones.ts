"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireEmpresaContabilidad } from "@/lib/auth";
import { calcularFormulario104 } from "@/lib/declaraciones/calcular";
import {
  FORMULARIO_104,
  parsePeriodo,
} from "@/lib/declaraciones-sri";
import { ahoraEcuador } from "@/lib/tiempo";
import { fechaInput } from "@/lib/format";

export type EstadoDeclaracion = {
  error?: string;
  ok?: boolean;
  mensaje?: string;
  id?: number;
};

export type ResultadoAccionDeclaracion = { error?: string; ok?: boolean };

function rutaDeclaraciones(empresaId: number) {
  return `/empresa/${empresaId}/declaraciones-sri`;
}

async function contextoEditable(empresaId: number) {
  const ctx = await requireEmpresaContabilidad(String(empresaId));
  if (!ctx.esContador) {
    return {
      error:
        "Tu usuario es de solo lectura y no puede gestionar declaraciones.",
    } as const;
  }
  return { ctx } as const;
}

function parsearFechaPresentacion(valor: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
  const fecha = new Date(`${valor}T12:00:00`);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

/**
 * Guarda o actualiza el borrador del Formulario 104 de un período. Si ya
 * existe una declaración presentada en el período, el borrador se crea como
 * sustitutiva vinculada a la última presentada.
 */
export async function guardarBorradorDeclaracionAction(
  empresaId: number,
  _prev: EstadoDeclaracion,
  formData: FormData,
): Promise<EstadoDeclaracion> {
  void _prev;
  const permiso = await contextoEditable(empresaId);
  if ("error" in permiso) return { error: permiso.error };
  const { ctx } = permiso;

  const periodo = String(formData.get("periodo") ?? "").trim();
  if (!parsePeriodo(periodo)) {
    return { error: "Selecciona un período mensual válido." };
  }

  const calculo = await calcularFormulario104(
    empresaId,
    periodo,
    ctx.empresa.identificacion,
  );
  if (!calculo) return { error: "No se pudo calcular el período seleccionado." };

  const [borrador, ultimaPresentada] = await Promise.all([
    prisma.declaracionSri.findFirst({
      where: {
        empresaId,
        formulario: FORMULARIO_104,
        periodo,
        estado: "BORRADOR",
      },
      orderBy: { id: "desc" },
      select: { id: true, tipo: true, sustitutivaDeId: true },
    }),
    prisma.declaracionSri.findFirst({
      where: {
        empresaId,
        formulario: FORMULARIO_104,
        periodo,
        estado: "PRESENTADA",
      },
      orderBy: { id: "desc" },
      select: { id: true },
    }),
  ]);

  const datosComunes = {
    casilleros: calculo.casilleros as unknown as Prisma.InputJsonValue,
    resumen: calculo.resumen as unknown as Prisma.InputJsonValue,
    valorAPagar: calculo.resumen.totales.valorAPagar,
    creditoTributario: calculo.resumen.totales.creditoTributario,
    generadoPorId: ctx.usuario.id,
  };

  try {
    if (borrador) {
      await prisma.declaracionSri.update({
        where: { id: borrador.id },
        data: {
          ...datosComunes,
          sustitutivaDeId:
            borrador.tipo === "SUSTITUTIVA"
              ? (borrador.sustitutivaDeId ?? ultimaPresentada?.id ?? null)
              : null,
        },
      });
    } else {
      const esSustitutiva = Boolean(ultimaPresentada);
      await prisma.declaracionSri.create({
        data: {
          empresaId,
          formulario: FORMULARIO_104,
          periodo,
          tipo: esSustitutiva ? "SUSTITUTIVA" : "ORIGINAL",
          estado: "BORRADOR",
          sustitutivaDeId: ultimaPresentada?.id ?? null,
          ...datosComunes,
        },
      });
    }
  } catch (e) {
    console.error("guardarBorradorDeclaracionAction", e);
    return { error: "No se pudo guardar el borrador. Intenta nuevamente." };
  }

  revalidatePath(rutaDeclaraciones(empresaId));
  return {
    ok: true,
    mensaje: borrador
      ? "Borrador actualizado correctamente."
      : "Borrador guardado correctamente.",
  };
}

/**
 * Registra la declaración del período como presentada. Recalcula y congela
 * los valores del período; si no había borrador lo crea, y si ya existía una
 * presentación anterior guarda esta como sustitutiva vinculada.
 */
export async function presentarDeclaracionAction(
  empresaId: number,
  _prev: EstadoDeclaracion,
  formData: FormData,
): Promise<EstadoDeclaracion> {
  void _prev;
  const permiso = await contextoEditable(empresaId);
  if ("error" in permiso) return { error: permiso.error };
  const { ctx } = permiso;

  const periodo = String(formData.get("periodo") ?? "").trim();
  if (!parsePeriodo(periodo)) {
    return { error: "Selecciona un período mensual válido." };
  }

  const numeroDeclaracion = String(formData.get("numeroDeclaracion") ?? "").trim();
  if (!numeroDeclaracion) {
    return { error: "Ingresa el número de la declaración presentada." };
  }
  if (numeroDeclaracion.length > 80) {
    return { error: "El número de declaración es demasiado largo." };
  }

  const fechaTexto = String(formData.get("fechaPresentacion") ?? "").trim();
  const fechaPresentacion = parsearFechaPresentacion(fechaTexto);
  if (!fechaPresentacion) {
    return { error: "Ingresa una fecha de presentación válida." };
  }
  const hoy = fechaInput(ahoraEcuador());
  if (fechaTexto > hoy) {
    return { error: "La fecha de presentación no puede ser futura." };
  }

  const observacion = String(formData.get("observacion") ?? "").trim();
  if (observacion.length > 1000) {
    return { error: "La observación no puede superar 1000 caracteres." };
  }

  const calculo = await calcularFormulario104(
    empresaId,
    periodo,
    ctx.empresa.identificacion,
  );
  if (!calculo) return { error: "No se pudo calcular el período seleccionado." };

  const [borrador, ultimaPresentada] = await Promise.all([
    prisma.declaracionSri.findFirst({
      where: {
        empresaId,
        formulario: FORMULARIO_104,
        periodo,
        estado: "BORRADOR",
      },
      orderBy: { id: "desc" },
      select: { id: true, tipo: true, sustitutivaDeId: true },
    }),
    prisma.declaracionSri.findFirst({
      where: {
        empresaId,
        formulario: FORMULARIO_104,
        periodo,
        estado: "PRESENTADA",
      },
      orderBy: { id: "desc" },
      select: { id: true },
    }),
  ]);

  const datosComunes = {
    casilleros: calculo.casilleros as unknown as Prisma.InputJsonValue,
    resumen: calculo.resumen as unknown as Prisma.InputJsonValue,
    valorAPagar: calculo.resumen.totales.valorAPagar,
    creditoTributario: calculo.resumen.totales.creditoTributario,
    numeroDeclaracion,
    fechaPresentacion,
    observacion: observacion || null,
    generadoPorId: ctx.usuario.id,
  };

  try {
    let id: number;
    if (borrador) {
      const actualizada = await prisma.declaracionSri.update({
        where: { id: borrador.id },
        data: {
          ...datosComunes,
          estado: "PRESENTADA",
          sustitutivaDeId:
            borrador.tipo === "SUSTITUTIVA"
              ? (borrador.sustitutivaDeId ?? ultimaPresentada?.id ?? null)
              : null,
        },
        select: { id: true },
      });
      id = actualizada.id;
    } else {
      const esSustitutiva = Boolean(ultimaPresentada);
      const creada = await prisma.declaracionSri.create({
        data: {
          empresaId,
          formulario: FORMULARIO_104,
          periodo,
          tipo: esSustitutiva ? "SUSTITUTIVA" : "ORIGINAL",
          estado: "PRESENTADA",
          sustitutivaDeId: ultimaPresentada?.id ?? null,
          ...datosComunes,
        },
        select: { id: true },
      });
      id = creada.id;
    }

    revalidatePath(rutaDeclaraciones(empresaId));
    return {
      ok: true,
      id,
      mensaje: "Declaración registrada como presentada.",
    };
  } catch (e) {
    console.error("presentarDeclaracionAction", e);
    return { error: "No se pudo registrar la declaración. Intenta nuevamente." };
  }
}

/** Elimina un borrador guardado (nunca una declaración ya presentada). */
export async function descartarBorradorDeclaracionAction(
  empresaId: number,
  declaracionId: number,
): Promise<ResultadoAccionDeclaracion> {
  const permiso = await contextoEditable(empresaId);
  if ("error" in permiso) return { error: permiso.error };

  const borrador = await prisma.declaracionSri.findFirst({
    where: {
      id: declaracionId,
      empresaId,
      formulario: FORMULARIO_104,
      estado: "BORRADOR",
    },
    select: { id: true },
  });
  if (!borrador) {
    return {
      error: "Solo se pueden descartar borradores guardados de esta empresa.",
    };
  }

  try {
    await prisma.declaracionSri.delete({ where: { id: borrador.id } });
  } catch (e) {
    console.error("descartarBorradorDeclaracionAction", e);
    return { error: "No se pudo descartar el borrador." };
  }

  revalidatePath(rutaDeclaraciones(empresaId));
  return { ok: true };
}
