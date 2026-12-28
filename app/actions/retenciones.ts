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
  .min(1, "Ingresa el casillero.")
  .max(10, "El casillero es demasiado largo (máximo 10 caracteres).")
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9_-]*$/,
    "El casillero solo puede tener letras, números, guiones o guion bajo (sin espacios).",
  );

const descripcionSchema = z
  .string()
  .trim()
  .min(3, "Ingresa la descripción del casillero (mínimo 3 caracteres).")
  .max(150, "La descripción es demasiado larga (máximo 150 caracteres).");

const porcentajeSchema = z.preprocess(
  (v) =>
    v === null ||
    v === undefined ||
    (typeof v === "string" && v.trim() === "")
      ? null
      : v,
  z.union([
    z.null(),
    z.coerce
      .number({ error: "Ingresa un porcentaje válido." })
      .finite("Ingresa un porcentaje válido.")
      .min(0, "El porcentaje no puede ser negativo.")
      .max(100, "El porcentaje no puede superar 100."),
  ]),
);

const impuestoSchema = z.preprocess(
  (v) =>
    v === null ||
    v === undefined ||
    (typeof v === "string" && v.trim() === "")
      ? null
      : typeof v === "string"
        ? v.trim().toUpperCase()
        : v,
  z
    .enum(["RENTA", "IVA"], {
      error: "Selecciona un impuesto válido (Renta o IVA).",
    })
    .nullable(),
);

const crearSchema = z.object({
  codigo: codigoSchema,
  descripcion: descripcionSchema,
  impuesto: impuestoSchema,
  porcentaje: porcentajeSchema,
});

const editarSchema = crearSchema.extend({
  id: z.coerce.number().int().positive(),
});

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
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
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

  if (await existeCodigo(empresaId, codigo)) {
    return { error: `Ya existe un tipo de retención con el casillero ${codigo}.` };
  }

  try {
    await prisma.tipoRetencion.create({
      data: {
        empresaId,
        codigo,
        descripcion: d.descripcion,
        impuesto: d.impuesto,
        porcentaje: d.porcentaje === null ? null : redondear2(d.porcentaje),
        activo: true,
        esBase: false,
      },
    });
  } catch {
    return {
      error: "No se pudo guardar el tipo de retención. Verifica que el casillero no exista.",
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
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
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

  const tipo = await prisma.tipoRetencion.findFirst({
    where: { id: d.id, empresaId },
    include: INCLUDE_USOS,
  });
  if (!tipo) return { error: "El tipo de retención no existe en esta empresa." };

  if (await existeCodigo(empresaId, codigo, tipo.id)) {
    return { error: `Ya existe otro tipo de retención con el casillero ${codigo}.` };
  }

  const usos = totalUsos(tipo._count);
  if (usos > 0 && tipo.impuesto && tipo.impuesto !== d.impuesto) {
    return {
      error: `No se puede cambiar el impuesto porque el casillero ya se usó en ${usos} documento(s). Los documentos conservan su porcentaje aplicado.`,
    };
  }

  await prisma.tipoRetencion.update({
    where: { id: tipo.id },
    data: {
      codigo,
      descripcion: d.descripcion,
      impuesto: d.impuesto,
      porcentaje: d.porcentaje === null ? null : redondear2(d.porcentaje),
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
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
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
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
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
      error: `El tipo ${tipo.codigo} es parte del catálogo base del SRI y no se puede eliminar. Puedes desactivarlo o editar su descripción y porcentaje.`,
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
