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

const ventaSchema = z.object({
  clienteId: z.coerce.number().int().min(0).default(0),
  numeroComprobante: z
    .string()
    .trim()
    .min(3, "Ingresa el número de comprobante"),
  tipoComprobante: z.enum(["FACTURA", "NOTA_VENTA", "NOTA_CREDITO", "NOTA_DEBITO"]),
  fecha: z.string().min(10, "Selecciona una fecha"),
  subtotal: monto(0.01),
  iva: monto(0),
  retRenta: monto(0),
  retIva: monto(0),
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

export async function crearVentaAction(
  empresaId: number,
  _prev: EstadoFormulario,
  formData: FormData,
): Promise<EstadoFormulario> {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede crear ventas." };
  }

  const datos = Object.fromEntries(formData.entries());
  const parsed = ventaSchema.safeParse(datos);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos del formulario." };
  }
  const d = parsed.data;

  const fecha = parsearFecha(d.fecha);
  if (!fecha) return { error: "La fecha no es válida." };

  if (d.clienteId > 0) {
    const cliente = await prisma.cliente.findFirst({
      where: { id: d.clienteId, empresaId },
      select: { id: true },
    });
    if (!cliente) return { error: "El cliente seleccionado no pertenece a esta empresa." };
  }

  const existente = await prisma.venta.findUnique({
    where: {
      empresaId_numeroComprobante: {
        empresaId,
        numeroComprobante: d.numeroComprobante,
      },
    },
    select: { id: true },
  });
  if (existente) {
    return { error: `Ya existe una venta con el comprobante ${d.numeroComprobante}.` };
  }

  try {
    await prisma.venta.create({
      data: {
        empresaId,
        clienteId: d.clienteId > 0 ? d.clienteId : null,
        numeroComprobante: d.numeroComprobante,
        tipoComprobante: d.tipoComprobante,
        fecha,
        subtotal: redondear(d.subtotal),
        iva: redondear(d.iva),
        total: redondear(d.subtotal + d.iva),
        retRenta: redondear(d.retRenta),
        retIva: redondear(d.retIva),
        estado: d.estado,
        observacion: d.observacion || null,
      },
    });
  } catch {
    return { error: "No se pudo guardar la venta. Intenta nuevamente." };
  }

  revalidatePath(`/empresa/${empresaId}/ventas`);
  revalidatePath(`/empresa/${empresaId}/dashboard`);
  redirect(`/empresa/${empresaId}/ventas`);
}

export async function cambiarEstadoVenta(
  empresaId: number,
  ventaId: number,
  estado: EstadoDocumento,
) {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) return;

  await prisma.venta.updateMany({
    where: { id: ventaId, empresaId },
    data: { estado },
  });

  revalidatePath(`/empresa/${empresaId}/ventas`);
  revalidatePath(`/empresa/${empresaId}/dashboard`);
}

export async function eliminarVenta(empresaId: number, ventaId: number) {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) return;

  await prisma.venta.deleteMany({ where: { id: ventaId, empresaId } });

  revalidatePath(`/empresa/${empresaId}/ventas`);
  revalidatePath(`/empresa/${empresaId}/dashboard`);
}
