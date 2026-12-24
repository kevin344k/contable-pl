"use server";

import { z } from "zod";
import { requireEmpresa } from "@/lib/auth";
import {
  consultarContribuyenteSri,
  type ResultadoConsultaSri,
} from "@/lib/sri-consulta";

const consultaSchema = z.object({
  tipoIdentificacion: z.enum(["RUC", "CEDULA", "PASAPORTE"]),
  identificacion: z.string().trim().min(1).max(20),
});

/**
 * Autocompletado de proveedores/clientes con la ficha pública del SRI.
 * Se ejecuta en el servidor para evitar CORS y valida la membresía a la empresa.
 */
export async function consultarSriAction(
  empresaId: number,
  tipoIdentificacion: string,
  identificacion: string,
): Promise<ResultadoConsultaSri> {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return { ok: false, motivo: "error", mensaje: "Tu usuario es de solo lectura." };
  }

  const parsed = consultaSchema.safeParse({ tipoIdentificacion, identificacion });
  if (!parsed.success) {
    return {
      ok: false,
      motivo: "error",
      mensaje: "Ingresa una identificación válida para consultar el SRI.",
    };
  }

  return consultarContribuyenteSri(
    parsed.data.tipoIdentificacion,
    parsed.data.identificacion,
  );
}
