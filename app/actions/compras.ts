"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireEmpresa } from "@/lib/auth";
import type { EstadoDocumento } from "@prisma/client";

export type EstadoFormulario = { error?: string };

const monto = (min = 0) =>
  z.coerce
    .number({ error: "Ingresa un monto válido" })
    .finite("Ingresa un monto válido")
    .min(min, min > 0 ? "El monto debe ser mayor a 0" : "El monto no puede ser negativo");

const compraSchema = z.object({
  proveedorId: z.coerce.number().int().min(0).default(0),
  numeroComprobante: z
    .string()
    .trim()
    .min(3, "Ingresa el número de comprobante"),
  tipoComprobante: z.enum(["FACTURA", "NOTA_VENTA", "LIQUIDACION_COMPRA", "OTRO"]),
  sustento: z.string().trim().max(120).optional().default(""),
  fecha: z.string().min(10, "Selecciona una fecha"),
  subtotal: monto(0.01),
  iva: monto(0),
  retRenta: monto(0),
  retIva: monto(0),
  deducible: z.coerce.boolean().default(false),
  estado: z.enum(["PENDIENTE", "CONTABILIZADA"]),
  observacion: z.string().trim().max(300).optional().default(""),
});

function parsearFecha(valor: string) {
  const d = new Date(`${valor}T12:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function redondear(n: number) {
  return Math.round(n * 100) / 100;
}

export async function crearCompraAction(
  empresaId: number,
  _prev: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede crear compras." };
  }

  const datos = Object.fromEntries(formData.entries());
  const parsed = compraSchema.safeParse(datos);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos del formulario." };
  }
  const d = parsed.data;

  const fecha = parsearFecha(d.fecha);
  if (!fecha) return { error: "La fecha no es válida." };

  if (d.proveedorId > 0) {
    const proveedor = await prisma.proveedor.findFirst({
      where: { id: d.proveedorId, empresaId },
      select: { id: true },
    });
    if (!proveedor) {
      return { error: "El proveedor seleccionado no pertenece a esta empresa." };
    }
  }

  const existente = await prisma.compra.findUnique({
    where: {
      empresaId_numeroComprobante: {
        empresaId,
        numeroComprobante: d.numeroComprobante,
      },
    },
    select: { id: true },
  });
  if (existente) {
    return { error: `Ya existe una compra con el comprobante ${d.numeroComprobante}.` };
  }

  try {
    await prisma.compra.create({
      data: {
        empresaId,
        proveedorId: d.proveedorId > 0 ? d.proveedorId : null,
        numeroComprobante: d.numeroComprobante,
        tipoComprobante: d.tipoComprobante,
        sustento: d.sustento || null,
        fecha,
        subtotal: redondear(d.subtotal),
        iva: redondear(d.iva),
        total: redondear(d.subtotal + d.iva),
        retRenta: redondear(d.retRenta),
        retIva: redondear(d.retIva),
        deducible: d.deducible,
        estado: d.estado,
        observacion: d.observacion || null,
      },
    });
  } catch {
    return { error: "No se pudo guardar la compra. Intenta nuevamente." };
  }

  revalidatePath(`/empresa/${empresaId}/compras`);
  revalidatePath(`/empresa/${empresaId}/dashboard`);
  redirect(`/empresa/${empresaId}/compras`);
}

export async function cambiarEstadoCompra(
  empresaId: number,
  compraId: number,
  estado: EstadoDocumento,
) {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) return;

  await prisma.compra.updateMany({
    where: { id: compraId, empresaId },
    data: { estado },
  });

  revalidatePath(`/empresa/${empresaId}/compras`);
  revalidatePath(`/empresa/${empresaId}/dashboard`);
}

export async function eliminarCompra(empresaId: number, compraId: number) {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) return;

  await prisma.compra.deleteMany({ where: { id: compraId, empresaId } });

  revalidatePath(`/empresa/${empresaId}/compras`);
  revalidatePath(`/empresa/${empresaId}/dashboard`);
}
