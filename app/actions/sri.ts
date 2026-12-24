"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireEmpresa, requireUsuario } from "@/lib/auth";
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

const consultaEmpresaSchema = z.object({
  identificacion: z
    .string()
    .trim()
    .regex(/^\d{13}$/, "El RUC debe tener 13 dígitos para consultar el SRI."),
});

/**
 * Consulta la ficha pública del SRI para autocompletar el alta de una empresa
 * desde /empresas. No requiere empresa existente: basta una sesión activa con
 * permiso para crear empresas (contador o usuario aún sin membresías).
 */
export async function consultarSriParaEmpresaAction(
  identificacion: string,
): Promise<ResultadoConsultaSri> {
  const usuario = await requireUsuario();
  const totalMembresias = await prisma.membresia.count({
    where: { usuarioId: usuario.id },
  });
  const puedeCrear =
    totalMembresias === 0 ||
    usuario.membresias.some((m) => m.rol === "CONTADOR");
  if (!puedeCrear) {
    return {
      ok: false,
      motivo: "error",
      mensaje: "Solo un usuario contador puede consultar datos para crear empresas.",
    };
  }

  const parsed = consultaEmpresaSchema.safeParse({ identificacion });
  if (!parsed.success) {
    return {
      ok: false,
      motivo: "error",
      mensaje:
        parsed.error.issues[0]?.message ??
        "Ingresa un RUC válido para consultar el SRI.",
    };
  }

  return consultarContribuyenteSri("RUC", parsed.data.identificacion);
}
