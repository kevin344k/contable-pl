"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireEmpresa } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  emitirFacturaElectronica,
  ErrorFacturacion,
} from "@/lib/facturacion/emitir";
import { OPCIONES_FORMA_PAGO } from "@/lib/facturacion/calculos";

export type EstadoEmisionFactura = {
  error?: string;
  ok?: boolean;
  facturaId?: number;
  numeroComprobante?: string;
  estado?: string;
  mensaje?: string;
};

export type EstadoConfigFacturacion = {
  error?: string;
  ok?: boolean;
  mensaje?: string;
};

const detalleSchema = z.object({
  codigoPrincipal: z
    .string()
    .trim()
    .max(25, "El código del ítem es demasiado largo (máximo 25 caracteres).")
    .optional()
    .default(""),
  descripcion: z
    .string()
    .trim()
    .min(1, "Cada línea debe tener una descripción.")
    .max(300, "La descripción es demasiado larga (máximo 300 caracteres)."),
  cantidad: z.coerce
    .number({ error: "Ingresa una cantidad válida." })
    .finite("Ingresa una cantidad válida.")
    .gt(0, "La cantidad debe ser mayor a 0.")
    .max(999999, "La cantidad es demasiado alta."),
  precioUnitario: z.coerce
    .number({ error: "Ingresa un precio unitario válido." })
    .finite("Ingresa un precio unitario válido.")
    .min(0, "El precio unitario no puede ser negativo."),
  descuento: z
    .preprocess(
      (v) => (v === undefined || v === null || v === "" ? 0 : v),
      z.coerce
        .number({ error: "Ingresa un descuento válido." })
        .finite("Ingresa un descuento válido.")
        .min(0, "El descuento no puede ser negativo."),
    )
    .default(0),
  codigoPorcentajeIva: z.enum(["0", "4", "5", "6", "7"], {
    error: "Selecciona un tipo de IVA válido.",
  }),
});

const emitirSchema = z.object({
  comprador: z.string().trim().min(1, "Selecciona el comprador."),
  fechaEmision: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Ingresa una fecha de emisión válida."),
  formaPago: z
    .string()
    .trim()
    .refine(
      (v) => OPCIONES_FORMA_PAGO.some((f) => f.codigo === v),
      "Selecciona una forma de pago válida.",
    ),
  propina: z
    .preprocess(
      (v) => (v === undefined || v === null || v === "" ? 0 : v),
      z.coerce
        .number({ error: "Ingresa una propina válida." })
        .finite("Ingresa una propina válida.")
        .min(0, "La propina no puede ser negativa."),
    )
    .default(0),
});

const configSchema = z.object({
  ambienteSri: z.enum(["1", "2"], {
    error: "Selecciona el ambiente del SRI.",
  }),
  establecimientoSri: z
    .string()
    .trim()
    .regex(/^\d{3}$/, "El establecimiento debe tener 3 dígitos."),
  puntoEmisionSri: z
    .string()
    .trim()
    .regex(/^\d{3}$/, "El punto de emisión debe tener 3 dígitos."),
  direccionEstablecimiento: z
    .string()
    .trim()
    .max(250, "La dirección del establecimiento es demasiado larga.")
    .optional()
    .default(""),
});

function revalidarFacturacion(empresaId: number) {
  revalidatePath(`/empresa/${empresaId}/facturacion`);
  revalidatePath(`/empresa/${empresaId}/dashboard`);
  revalidatePath(`/empresa/${empresaId}/ventas`);
  revalidatePath(`/empresa/${empresaId}/comprobantes-sri`);
}

export async function emitirFacturaElectronicaAction(
  empresaId: number,
  _prev: EstadoEmisionFactura,
  formData: FormData,
): Promise<EstadoEmisionFactura> {
  void _prev;
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return {
      error: "Tu usuario es de solo lectura y no puede emitir facturas.",
    };
  }

  const parsed = emitirSchema.safeParse({
    comprador: String(formData.get("comprador") ?? ""),
    fechaEmision: String(formData.get("fechaEmision") ?? ""),
    formaPago: String(formData.get("formaPago") ?? ""),
    propina: formData.get("propina") ?? 0,
  });
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Revisa los datos de la factura.",
    };
  }

  let detallesRaw: unknown;
  try {
    detallesRaw = JSON.parse(String(formData.get("detallesJson") ?? "[]"));
  } catch {
    return { error: "Las líneas de la factura no tienen un formato válido." };
  }
  const detallesParsed = z.array(detalleSchema).safeParse(detallesRaw);
  if (!detallesParsed.success) {
    return {
      error:
        detallesParsed.error.issues[0]?.message ??
        "Revisa las líneas de la factura.",
    };
  }
  if (detallesParsed.data.length === 0) {
    return { error: "Agrega al menos una línea de detalle." };
  }
  if (detallesParsed.data.length > 100) {
    return { error: "Una factura no puede tener más de 100 líneas." };
  }

  const d = parsed.data;
  const clienteId =
    d.comprador === "consumidor" ? null : Number(d.comprador);
  if (d.comprador !== "consumidor" && !Number.isFinite(clienteId)) {
    return { error: "Selecciona un comprador válido." };
  }

  const fecha = new Date(`${d.fechaEmision}T12:00:00-05:00`);
  if (Number.isNaN(fecha.getTime())) {
    return { error: "Ingresa una fecha de emisión válida." };
  }
  if (fecha.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
    return { error: "La fecha de emisión no puede estar en el futuro." };
  }

  try {
    const resultado = await emitirFacturaElectronica({
      empresaId: ctx.empresa.id,
      usuarioId: ctx.usuario.id,
      clienteId: clienteId as number | null,
      fechaEmision: fecha,
      formaPago: d.formaPago,
      propina: d.propina,
      lineas: detallesParsed.data,
    });

    revalidarFacturacion(ctx.empresa.id);

    if (resultado.ok) {
      return {
        ok: true,
        facturaId: resultado.facturaId,
        numeroComprobante: resultado.numeroComprobante,
        estado: resultado.estado,
        mensaje: `Factura ${resultado.numeroComprobante} autorizada por el SRI.`,
      };
    }

    return {
      error: `Factura ${resultado.numeroComprobante ?? ""} con estado ${resultado.estado ?? "ERROR"}: ${resultado.error}`.trim(),
      facturaId: resultado.facturaId,
      numeroComprobante: resultado.numeroComprobante,
      estado: resultado.estado,
    };
  } catch (error) {
    if (error instanceof ErrorFacturacion) {
      return { error: error.message };
    }
    console.error("emitirFacturaElectronicaAction", error);
    return {
      error:
        "No se pudo emitir la factura electrónica. Intenta nuevamente o revisa el certificado y la configuración del SRI.",
    };
  }
}

export async function guardarConfiguracionFacturacionAction(
  empresaId: number,
  _prev: EstadoConfigFacturacion,
  formData: FormData,
): Promise<EstadoConfigFacturacion> {
  void _prev;
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return {
      error: "Tu usuario es de solo lectura y no puede cambiar la configuración.",
    };
  }
  const parsed = configSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Revisa la configuración de facturación.",
    };
  }
  const d = parsed.data;
  try {
    await prisma.empresa.update({
      where: { id: ctx.empresa.id },
      data: {
        ambienteSri: d.ambienteSri,
        establecimientoSri: d.establecimientoSri,
        puntoEmisionSri: d.puntoEmisionSri,
        direccionEstablecimiento: d.direccionEstablecimiento || null,
      },
    });
  } catch (error) {
    console.error("guardarConfiguracionFacturacionAction", error);
    return { error: "No se pudo guardar la configuración. Intenta nuevamente." };
  }
  revalidatePath(`/empresa/${ctx.empresa.id}/facturacion`);
  revalidatePath(`/empresa/${ctx.empresa.id}/facturacion/nueva`);
  return { ok: true, mensaje: "Configuración de facturación guardada." };
}
