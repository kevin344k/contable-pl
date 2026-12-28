"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireEmpresa } from "@/lib/auth";

export type EstadoCentroCosto = { error?: string; ok?: boolean };
export type ResultadoCentroCosto = { error?: string };

function rutaCentros(empresaId: number) {
  return `/empresa/${empresaId}/contabilidad/centros-costos`;
}

const codigoSchema = z
  .string()
  .trim()
  .min(1, "Ingresa el código del centro de costo.")
  .max(20, "El código es demasiado largo (máximo 20 caracteres).")
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9_-]*$/,
    "El código solo puede tener letras, números, guiones o guion bajo (sin espacios).",
  );

const nombreSchema = z
  .string()
  .trim()
  .min(2, "Ingresa el nombre del centro de costo (mínimo 2 caracteres).")
  .max(120, "El nombre es demasiado largo (máximo 120 caracteres).");

const crearSchema = z.object({
  codigo: codigoSchema,
  nombre: nombreSchema,
});

const editarSchema = z.object({
  id: z.coerce.number().int().positive(),
  codigo: codigoSchema,
  nombre: nombreSchema,
});

async function existeCodigo(
  empresaId: number,
  codigo: string,
  excluirId?: number,
) {
  const fila = await prisma.centroCosto.findFirst({
    where: {
      empresaId,
      codigo: { equals: codigo, mode: "insensitive" },
      ...(excluirId ? { id: { not: excluirId } } : {}),
    },
    select: { id: true },
  });
  return Boolean(fila);
}

export async function crearCentroCostoAction(
  empresaId: number,
  _prev: EstadoCentroCosto,
  formData: FormData,
): Promise<EstadoCentroCosto> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede crear centros de costo." };
  }

  const parsed = crearSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos." };
  }
  const codigo = parsed.data.codigo.toUpperCase();

  if (await existeCodigo(empresaId, codigo)) {
    return { error: `Ya existe un centro de costo con el código ${codigo}.` };
  }

  try {
    await prisma.centroCosto.create({
      data: { empresaId, codigo, nombre: parsed.data.nombre },
    });
  } catch {
    return { error: "No se pudo guardar el centro de costo. Verifica que el código no exista." };
  }

  revalidatePath(rutaCentros(empresaId));
  return { ok: true };
}

export async function editarCentroCostoAction(
  empresaId: number,
  _prev: EstadoCentroCosto,
  formData: FormData,
): Promise<EstadoCentroCosto> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede modificar centros de costo." };
  }

  const parsed = editarSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos." };
  }
  const { id, nombre } = parsed.data;
  const codigo = parsed.data.codigo.toUpperCase();

  const centro = await prisma.centroCosto.findFirst({
    where: { id, empresaId },
    select: { id: true },
  });
  if (!centro) return { error: "El centro de costo no existe en esta empresa." };

  if (await existeCodigo(empresaId, codigo, centro.id)) {
    return { error: `Ya existe otro centro de costo con el código ${codigo}.` };
  }

  await prisma.centroCosto.update({
    where: { id: centro.id },
    data: { codigo, nombre },
  });

  revalidatePath(rutaCentros(empresaId));
  return { ok: true };
}

export async function cambiarEstadoCentroCostoAction(
  empresaId: number,
  id: number,
  activo: boolean,
): Promise<ResultadoCentroCosto> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede modificar centros de costo." };
  }

  const centro = await prisma.centroCosto.findFirst({
    where: { id, empresaId },
    select: { id: true },
  });
  if (!centro) return { error: "El centro de costo no existe en esta empresa." };

  await prisma.centroCosto.update({
    where: { id: centro.id },
    data: { activo },
  });
  revalidatePath(rutaCentros(empresaId));
  return {};
}

export async function eliminarCentroCostoAction(
  empresaId: number,
  id: number,
): Promise<ResultadoCentroCosto> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede modificar centros de costo." };
  }

  const centro = await prisma.centroCosto.findFirst({
    where: { id, empresaId },
    include: { _count: { select: { detalles: true } } },
  });
  if (!centro) return { error: "El centro de costo no existe en esta empresa." };

  if (centro._count.detalles > 0) {
    return {
      error: `No se puede eliminar el centro de costo ${centro.codigo}: tiene ${centro._count.detalles} movimiento(s) contable(s). Puedes desactivarlo para que no se use en nuevos asientos.`,
    };
  }

  await prisma.centroCosto.delete({ where: { id: centro.id } });
  revalidatePath(rutaCentros(empresaId));
  return {};
}
