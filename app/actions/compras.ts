"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireEmpresa } from "@/lib/auth";
import type { EstadoDocumento } from "@prisma/client";
import {
  eliminarAsientosDeOrigen,
  generarAsientoCompra,
} from "@/lib/contabilidad/generador";
import { resolverTipoRetencion } from "@/lib/catalogo-retenciones";
import { esSustentoCatalogo, normalizarSustento } from "@/lib/datos-tributarios";

export type EstadoFormulario = { error?: string };
export type ResultadoAccionDocumento = { error?: string };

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

/** Casilla de verificación HTML: envía «on» si está marcada y no envía nada si no. */
const casilla = z.preprocess(
  (v) => v === "on" || v === "true" || v === true || v === 1 || v === "1",
  z.boolean(),
);

const sustentoCompraSchema = z
  .string()
  .trim()
  .max(200, "El sustento tributario es demasiado largo (máximo 200 caracteres).")
  .optional()
  .default("")
  .transform((v) => normalizarSustento(v))
  .refine(
    (v) => !v || esSustentoCatalogo(v),
    "Selecciona un sustento tributario del catálogo.",
  );

const compraSchema = z.object({
  proveedorId: z.coerce.number().int().min(0).default(0),
  numeroComprobante: z
    .string()
    .trim()
    .min(3, "Ingresa el número de comprobante"),
  tipoComprobante: z.enum([
    "FACTURA",
    "NOTA_VENTA",
    "LIQUIDACION_COMPRA",
    "NOTA_CREDITO",
    "NOTA_DEBITO",
    "OTRO",
  ]),
  formaPago: z.enum(["CREDITO", "CAJA", "BANCO"]).default("CREDITO"),
  sustento: sustentoCompraSchema,
  fecha: z.string().min(10, "Selecciona una fecha"),
  subtotal: monto(0.01),
  iva: monto(0),
  retRenta: monto(0),
  retIva: monto(0),
  retRentaTipoId: z.coerce.number().int().min(0).default(0),
  retIvaTipoId: z.coerce.number().int().min(0).default(0),
  deducible: casilla,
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
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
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
    await prisma.$transaction(async (tx) => {
      const compra = await tx.compra.create({
        data: {
          empresaId,
          proveedorId: d.proveedorId > 0 ? d.proveedorId : null,
          numeroComprobante: d.numeroComprobante,
          tipoComprobante: d.tipoComprobante,
          formaPago: d.formaPago,
          sustento: d.sustento || null,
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
          deducible: d.deducible,
          estado: d.estado,
          observacion: d.observacion || null,
        },
        select: { id: true },
      });
      if (d.estado === "CONTABILIZADA") {
        const r = await generarAsientoCompra(empresaId, compra.id, tx);
        if (!r.ok) throw new ErrorNegocio(r.error);
      }
    });
  } catch (e) {
    if (e instanceof ErrorNegocio) {
      return {
        error: `No se pudo contabilizar la compra: ${e.message} Puedes guardarla como «Pendiente de contabilizar» y contabilizarla cuando esté lista la configuración.`,
      };
    }
    return { error: "No se pudo guardar la compra. Intenta nuevamente." };
  }

  revalidatePath(`/empresa/${empresaId}/compras`);
  revalidarContabilidad(empresaId);
  redirect(`/empresa/${empresaId}/compras`);
}

export async function cambiarEstadoCompra(
  empresaId: number,
  compraId: number,
  estado: EstadoDocumento,
): Promise<ResultadoAccionDocumento> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) return { error: "Tu usuario es de solo lectura." };

  try {
    await prisma.$transaction(async (tx) => {
      const compra = await tx.compra.findFirst({
        where: { id: compraId, empresaId },
        select: { id: true },
      });
      if (!compra) throw new ErrorNegocio("La compra no existe en esta empresa.");

      await tx.compra.update({
        where: { id: compra.id },
        data: { estado },
      });

      if (estado === "CONTABILIZADA") {
        const r = await generarAsientoCompra(empresaId, compra.id, tx);
        if (!r.ok) throw new ErrorNegocio(r.error);
      } else {
        await eliminarAsientosDeOrigen(tx, empresaId, "COMPRA", compra.id);
      }
    });
  } catch (e) {
    if (e instanceof ErrorNegocio) return { error: e.message };
    console.error("cambiarEstadoCompra", e);
    return { error: "No se pudo actualizar el estado de la compra. Intenta nuevamente." };
  }

  revalidatePath(`/empresa/${empresaId}/compras`);
  revalidarContabilidad(empresaId);
  return {};
}

export async function eliminarCompra(
  empresaId: number,
  compraId: number,
): Promise<ResultadoAccionDocumento> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) return { error: "Tu usuario es de solo lectura." };

  try {
    await prisma.$transaction(async (tx) => {
      const compra = await tx.compra.findFirst({
        where: { id: compraId, empresaId },
        select: { id: true },
      });
      if (!compra) throw new ErrorNegocio("La compra no existe en esta empresa.");
      await eliminarAsientosDeOrigen(tx, empresaId, "COMPRA", compra.id);
      await tx.compra.delete({ where: { id: compra.id } });
    });
  } catch (e) {
    if (e instanceof ErrorNegocio) return { error: e.message };
    console.error("eliminarCompra", e);
    return { error: "No se pudo eliminar la compra. Intenta nuevamente." };
  }

  revalidatePath(`/empresa/${empresaId}/compras`);
  revalidarContabilidad(empresaId);
  return {};
}
