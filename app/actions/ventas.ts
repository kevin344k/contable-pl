"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireEmpresa } from "@/lib/auth";
import type { EstadoDocumento } from "@prisma/client";
import {
  eliminarAsientosDeOrigen,
  generarAsientoVenta,
} from "@/lib/contabilidad/generador";
import { resolverTipoRetencion } from "@/lib/catalogo-retenciones";

export type EstadoFormulario = { error?: string };
export type ResultadoAccionDocumento = { error?: string };

/** Error de negocio con mensaje para el usuario (no se registra en consola). */
class ErrorNegocio extends Error {}

function revalidarContabilidad(empresaId: number) {
  revalidatePath(`/empresa/${empresaId}/dashboard`);
  revalidatePath(`/empresa/${empresaId}/contabilidad/libros-diarios`);
  revalidatePath(`/empresa/${empresaId}/contabilidad/generador-diarios`);
  revalidatePath(`/empresa/${empresaId}/contabilidad/retenciones`);
  revalidatePath(`/empresa/${empresaId}/informes/retenciones-ventas`);
  revalidatePath(`/empresa/${empresaId}/informes/retenciones-compras`);
}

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
  tipoIngreso: z.enum(["BIENES", "SERVICIOS"]).default("BIENES"),
  formaPago: z.enum(["CREDITO", "CAJA", "BANCO"]).default("CREDITO"),
  fecha: z.string().min(10, "Selecciona una fecha"),
  subtotal: monto(0.01),
  iva: monto(0),
  retRenta: monto(0),
  retIva: monto(0),
  retRentaTipoId: z.coerce.number().int().min(0).default(0),
  retIvaTipoId: z.coerce.number().int().min(0).default(0),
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
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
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

  const tipoRenta = await resolverTipoRetencion(
    empresaId,
    d.retRentaTipoId,
    "RENTA",
    fecha,
  );
  if (tipoRenta.error) return { error: tipoRenta.error };
  const tipoIva = await resolverTipoRetencion(
    empresaId,
    d.retIvaTipoId,
    "IVA",
    fecha,
  );
  if (tipoIva.error) return { error: tipoIva.error };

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
    await prisma.$transaction(async (tx) => {
      const venta = await tx.venta.create({
        data: {
          empresaId,
          clienteId: d.clienteId > 0 ? d.clienteId : null,
          numeroComprobante: d.numeroComprobante,
          tipoComprobante: d.tipoComprobante,
          tipoIngreso: d.tipoIngreso,
          formaPago: d.formaPago,
          fecha,
          subtotal: redondear(d.subtotal),
          iva: redondear(d.iva),
          total: redondear(d.subtotal + d.iva),
          retRenta: redondear(d.retRenta),
          retIva: redondear(d.retIva),
          retRentaTipoId: tipoRenta.tipo?.id ?? null,
          retRentaPct: tipoRenta.tipo?.porcentaje ?? null,
          retIvaTipoId: tipoIva.tipo?.id ?? null,
          retIvaPct: tipoIva.tipo?.porcentaje ?? null,
          estado: d.estado,
          observacion: d.observacion || null,
        },
        select: { id: true },
      });
      if (d.estado === "CONTABILIZADA") {
        const r = await generarAsientoVenta(empresaId, venta.id, tx);
        if (!r.ok) throw new ErrorNegocio(r.error);
      }
    });
  } catch (e) {
    if (e instanceof ErrorNegocio) {
      return {
        error: `No se pudo contabilizar la venta: ${e.message} Puedes guardarla como «Pendiente de contabilizar» y contabilizarla cuando esté lista la configuración.`,
      };
    }
    return { error: "No se pudo guardar la venta. Intenta nuevamente." };
  }

  revalidatePath(`/empresa/${empresaId}/ventas`);
  revalidarContabilidad(empresaId);
  redirect(`/empresa/${empresaId}/ventas`);
}

export async function cambiarEstadoVenta(
  empresaId: number,
  ventaId: number,
  estado: EstadoDocumento,
): Promise<ResultadoAccionDocumento> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) return { error: "Tu usuario es de solo lectura." };

  try {
    await prisma.$transaction(async (tx) => {
      const venta = await tx.venta.findFirst({
        where: { id: ventaId, empresaId },
        select: { id: true },
      });
      if (!venta) throw new ErrorNegocio("La venta no existe en esta empresa.");

      await tx.venta.update({
        where: { id: venta.id },
        data: { estado },
      });

      if (estado === "CONTABILIZADA") {
        const r = await generarAsientoVenta(empresaId, venta.id, tx);
        if (!r.ok) throw new ErrorNegocio(r.error);
      } else {
        // Al volver a pendiente o anular, el asiento generado deja de existir.
        await eliminarAsientosDeOrigen(tx, empresaId, "VENTA", venta.id);
      }
    });
  } catch (e) {
    if (e instanceof ErrorNegocio) return { error: e.message };
    console.error("cambiarEstadoVenta", e);
    return { error: "No se pudo actualizar el estado de la venta. Intenta nuevamente." };
  }

  revalidatePath(`/empresa/${empresaId}/ventas`);
  revalidarContabilidad(empresaId);
  return {};
}

export async function eliminarVenta(
  empresaId: number,
  ventaId: number,
): Promise<ResultadoAccionDocumento> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) return { error: "Tu usuario es de solo lectura." };

  try {
    await prisma.$transaction(async (tx) => {
      const venta = await tx.venta.findFirst({
        where: { id: ventaId, empresaId },
        select: { id: true },
      });
      if (!venta) throw new ErrorNegocio("La venta no existe en esta empresa.");
      await eliminarAsientosDeOrigen(tx, empresaId, "VENTA", venta.id);
      await tx.venta.delete({ where: { id: venta.id } });
    });
  } catch (e) {
    if (e instanceof ErrorNegocio) return { error: e.message };
    console.error("eliminarVenta", e);
    return { error: "No se pudo eliminar la venta. Intenta nuevamente." };
  }

  revalidatePath(`/empresa/${empresaId}/ventas`);
  revalidarContabilidad(empresaId);
  return {};
}
