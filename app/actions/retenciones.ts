"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireEmpresa } from "@/lib/auth";
import { redondear2 } from "@/lib/retenciones";

export type EstadoTipoRetencion = { error?: string; ok?: boolean };
export type ResultadoTipoRetencion = { error?: string };

function rutaRetenciones(empresaId: number) {
  return `/empresa/${empresaId}/contabilidad/retenciones`;
}

const codigoSchema = z
  .string()
  .trim()
  .min(1, "Ingresa el código del tipo de retención.")
  .max(10, "El código es demasiado largo (máximo 10 caracteres).")
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9_-]*$/,
    "El código solo puede tener letras, números, guiones o guion bajo (sin espacios).",
  );

const descripcionSchema = z
  .string()
  .trim()
  .min(3, "Ingresa la descripción del tipo de retención (mínimo 3 caracteres).")
  .max(150, "La descripción es demasiado larga (máximo 150 caracteres).");

const porcentajeSchema = z.coerce
  .number({ error: "Ingresa un porcentaje válido." })
  .finite("Ingresa un porcentaje válido.")
  .gt(0, "El porcentaje debe ser mayor a 0.")
  .max(100, "El porcentaje no puede superar 100.");

const fechaOpcionalSchema = z.preprocess(
  (v) =>
    typeof v === "string" && v.trim() === "" ? null : v,
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Ingresa una fecha de vigencia válida.")
    .nullable(),
);

const impuestoSchema = z.enum(["RENTA", "IVA"], {
  error: "Selecciona el impuesto (Renta o IVA).",
});

const crearSchema = z.object({
  codigo: codigoSchema,
  descripcion: descripcionSchema,
  impuesto: impuestoSchema,
  porcentaje: porcentajeSchema,
  vigenciaDesde: fechaOpcionalSchema,
  vigenciaHasta: fechaOpcionalSchema,
});

const editarSchema = crearSchema.extend({
  id: z.coerce.number().int().positive(),
});

function aFechaUTC(valor: string | null) {
  if (!valor) return null;
  return new Date(`${valor}T00:00:00.000Z`);
}

function validarVigencia(desde: string | null, hasta: string | null) {
  if (desde && hasta && desde > hasta) {
    return "La vigencia «desde» no puede ser posterior a la vigencia «hasta».";
  }
  return null;
}

async function existeCodigo(
  empresaId: number,
  codigo: string,
  excluirId?: number,
) {
  const fila = await prisma.tipoRetencion.findFirst({
    where: {
      empresaId,
      codigo: { equals: codigo, mode: "insensitive" },
      ...(excluirId ? { id: { not: excluirId } } : {}),
    },
    select: { id: true },
  });
  return Boolean(fila);
}

const INCLUDE_USOS = {
  _count: {
    select: {
      ventasRenta: true,
      ventasIva: true,
      comprasRenta: true,
      comprasIva: true,
    },
  },
} as const;

function totalUsos(conteo: {
  ventasRenta: number;
  ventasIva: number;
  comprasRenta: number;
  comprasIva: number;
}) {
  return (
    conteo.ventasRenta + conteo.ventasIva + conteo.comprasRenta + conteo.comprasIva
  );
}

export async function crearTipoRetencionAction(
  empresaId: number,
  _prev: EstadoTipoRetencion,
  formData: FormData,
): Promise<EstadoTipoRetencion> {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return {
      error: "Tu usuario es de solo lectura y no puede crear tipos de retención.",
    };
  }

  const parsed = crearSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos." };
  }
  const d = parsed.data;
  const codigo = d.codigo.toUpperCase();

  const errorVigencia = validarVigencia(d.vigenciaDesde, d.vigenciaHasta);
  if (errorVigencia) return { error: errorVigencia };

  if (await existeCodigo(empresaId, codigo)) {
    return { error: `Ya existe un tipo de retención con el código ${codigo}.` };
  }

  try {
    await prisma.tipoRetencion.create({
      data: {
        empresaId,
        codigo,
        descripcion: d.descripcion,
        impuesto: d.impuesto,
        porcentaje: redondear2(d.porcentaje),
        vigenciaDesde: aFechaUTC(d.vigenciaDesde),
        vigenciaHasta: aFechaUTC(d.vigenciaHasta),
        activo: true,
        esBase: false,
      },
    });
  } catch {
    return {
      error: "No se pudo guardar el tipo de retención. Verifica que el código no exista.",
    };
  }

  revalidatePath(rutaRetenciones(empresaId));
  return { ok: true };
}

export async function editarTipoRetencionAction(
  empresaId: number,
  _prev: EstadoTipoRetencion,
  formData: FormData,
): Promise<EstadoTipoRetencion> {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return {
      error: "Tu usuario es de solo lectura y no puede modificar tipos de retención.",
    };
  }

  const parsed = editarSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos." };
  }
  const d = parsed.data;
  const codigo = d.codigo.toUpperCase();

  const errorVigencia = validarVigencia(d.vigenciaDesde, d.vigenciaHasta);
  if (errorVigencia) return { error: errorVigencia };

  const tipo = await prisma.tipoRetencion.findFirst({
    where: { id: d.id, empresaId },
    include: INCLUDE_USOS,
  });
  if (!tipo) return { error: "El tipo de retención no existe en esta empresa." };

  if (await existeCodigo(empresaId, codigo, tipo.id)) {
    return { error: `Ya existe otro tipo de retención con el código ${codigo}.` };
  }

  const usos = totalUsos(tipo._count);
  if (usos > 0 && tipo.impuesto !== d.impuesto) {
    return {
      error: `No se puede cambiar el impuesto porque el tipo ya se usó en ${usos} documento(s). Los documentos conservan su porcentaje aplicado.`,
    };
  }

  await prisma.tipoRetencion.update({
    where: { id: tipo.id },
    data: {
      codigo,
      descripcion: d.descripcion,
      impuesto: d.impuesto,
      porcentaje: redondear2(d.porcentaje),
      vigenciaDesde: aFechaUTC(d.vigenciaDesde),
      vigenciaHasta: aFechaUTC(d.vigenciaHasta),
    },
  });

  revalidatePath(rutaRetenciones(empresaId));
  return { ok: true };
}

export async function cambiarEstadoTipoRetencionAction(
  empresaId: number,
  id: number,
  activo: boolean,
): Promise<ResultadoTipoRetencion> {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return {
      error: "Tu usuario es de solo lectura y no puede modificar tipos de retención.",
    };
  }

  const tipo = await prisma.tipoRetencion.findFirst({
    where: { id, empresaId },
    select: { id: true },
  });
  if (!tipo) return { error: "El tipo de retención no existe en esta empresa." };

  await prisma.tipoRetencion.update({
    where: { id: tipo.id },
    data: { activo },
  });
  revalidatePath(rutaRetenciones(empresaId));
  return {};
}

export async function eliminarTipoRetencionAction(
  empresaId: number,
  id: number,
): Promise<ResultadoTipoRetencion> {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return {
      error: "Tu usuario es de solo lectura y no puede modificar tipos de retención.",
    };
  }

  const tipo = await prisma.tipoRetencion.findFirst({
    where: { id, empresaId },
    include: INCLUDE_USOS,
  });
  if (!tipo) return { error: "El tipo de retención no existe en esta empresa." };

  if (tipo.esBase) {
    return {
      error: `El tipo ${tipo.codigo} es parte del catálogo base del SRI y no se puede eliminar. Puedes desactivarlo o editar su porcentaje y vigencia.`,
    };
  }

  const usos = totalUsos(tipo._count);
  if (usos > 0) {
    return {
      error: `No se puede eliminar el tipo ${tipo.codigo}: se usó en ${usos} documento(s). Puedes desactivarlo para que no se use en nuevos comprobantes; el histórico conserva su porcentaje.`,
    };
  }

  await prisma.tipoRetencion.delete({ where: { id: tipo.id } });
  revalidatePath(rutaRetenciones(empresaId));
  return {};
}
