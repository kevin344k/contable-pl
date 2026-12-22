"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireEmpresa } from "@/lib/auth";
import { generarAsientoGasto } from "@/lib/contabilidad/generador";

export type EstadoFormulario = { error?: string };

class ErrorNegocio extends Error {}

const monto = (min = 0) =>
  z.coerce
    .number({ error: "Ingresa un monto válido" })
    .finite("Ingresa un monto válido")
    .min(min, min > 0 ? "El monto debe ser mayor a 0" : "El monto no puede ser negativo");

/** Casilla de verificación HTML: envía «on» si está marcada y no envía nada si no. */
const casilla = z.preprocess(
  (v) => v === "on" || v === "true" || v === true || v === 1 || v === "1",
  z.boolean(),
);

const clienteSchema = z.object({
  tipoIdentificacion: z.enum(["RUC", "CEDULA", "PASAPORTE", "CONSUMIDOR_FINAL"]),
  identificacion: z.string().trim().min(10, "La identificación debe tener al menos 10 dígitos").max(20),
  razonSocial: z.string().trim().min(2, "Ingresa la razón social o nombres"),
  correo: z.string().trim().email("Correo inválido").optional().or(z.literal("")),
  telefono: z.string().trim().max(30).optional().default(""),
  direccion: z.string().trim().max(200).optional().default(""),
});

const proveedorSchema = clienteSchema.extend({
  sustento: z.string().trim().max(120).optional().default(""),
  deducible: casilla,
});

const gastoSchema = z.object({
  concepto: z.string().trim().min(2, "Ingresa el concepto del gasto"),
  categoria: z.string().trim().min(1, "Selecciona una categoría"),
  fecha: z.string().min(10, "Selecciona una fecha"),
  subtotal: monto(0.01),
  iva: monto(0),
  deducible: casilla,
  formaPago: z.enum(["CAJA", "BANCO"]).default("CAJA"),
});

function redondear(n: number) {
  return Math.round(n * 100) / 100;
}

export async function crearClienteAction(
  empresaId: number,
  _prev: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) return { error: "Tu usuario es de solo lectura." };

  const parsed = clienteSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos." };
  }
  const d = parsed.data;

  const duplicado = await prisma.cliente.findUnique({
    where: {
      empresaId_identificacion: {
        empresaId,
        identificacion: d.identificacion,
      },
    },
    select: { id: true },
  });
  if (duplicado) return { error: "Ya existe un cliente con esa identificación." };

  await prisma.cliente.create({
    data: {
      empresaId,
      tipoIdentificacion: d.tipoIdentificacion,
      identificacion: d.identificacion,
      razonSocial: d.razonSocial,
      correo: d.correo || null,
      telefono: d.telefono || null,
      direccion: d.direccion || null,
    },
  });

  revalidatePath(`/empresa/${empresaId}/clientes`);
  redirect(`/empresa/${empresaId}/clientes?creado=1`);
}

export async function crearProveedorAction(
  empresaId: number,
  _prev: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) return { error: "Tu usuario es de solo lectura." };

  const parsed = proveedorSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos." };
  }
  const d = parsed.data;

  const duplicado = await prisma.proveedor.findUnique({
    where: {
      empresaId_identificacion: {
        empresaId,
        identificacion: d.identificacion,
      },
    },
    select: { id: true },
  });
  if (duplicado) return { error: "Ya existe un proveedor con esa identificación." };

  await prisma.proveedor.create({
    data: {
      empresaId,
      tipoIdentificacion: d.tipoIdentificacion,
      identificacion: d.identificacion,
      razonSocial: d.razonSocial,
      correo: d.correo || null,
      telefono: d.telefono || null,
      direccion: d.direccion || null,
      sustento: d.sustento || null,
      deducible: d.deducible,
    },
  });

  revalidatePath(`/empresa/${empresaId}/proveedores`);
  redirect(`/empresa/${empresaId}/proveedores?creado=1`);
}

export async function crearGastoAction(
  empresaId: number,
  _prev: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) return { error: "Tu usuario es de solo lectura." };

  const parsed = gastoSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos." };
  }
  const d = parsed.data;

  const fecha = new Date(`${d.fecha}T12:00:00`);
  if (Number.isNaN(fecha.getTime())) return { error: "La fecha no es válida." };

  try {
    await prisma.$transaction(async (tx) => {
      const gasto = await tx.gasto.create({
        data: {
          empresaId,
          concepto: d.concepto,
          categoria: d.categoria,
          fecha,
          subtotal: redondear(d.subtotal),
          iva: redondear(d.iva),
          total: redondear(d.subtotal + d.iva),
          deducible: d.deducible,
          formaPago: d.formaPago,
          estado: "CONTABILIZADA",
        },
        select: { id: true },
      });
      const r = await generarAsientoGasto(empresaId, gasto.id, tx);
      if (!r.ok) throw new ErrorNegocio(r.error);
    });
  } catch (e) {
    if (e instanceof ErrorNegocio) {
      return {
        error: `No se pudo contabilizar el gasto: ${e.message}`,
      };
    }
    return { error: "No se pudo guardar el gasto. Intenta nuevamente." };
  }

  revalidatePath(`/empresa/${empresaId}/gastos`);
  revalidatePath(`/empresa/${empresaId}/dashboard`);
  revalidatePath(`/empresa/${empresaId}/contabilidad/libros-diarios`);
  revalidatePath(`/empresa/${empresaId}/contabilidad/generador-diarios`);
  redirect(`/empresa/${empresaId}/gastos?creado=1`);
}
