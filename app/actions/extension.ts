"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireEmpresaContabilidad } from "@/lib/auth";
import { generarTokenExtension } from "@/lib/extension/token";

export type EstadoTokenExtension = {
  error?: string;
  ok?: boolean;
  id?: number;
  nombre?: string;
  token?: string;
  mensaje?: string;
};

export type ResultadoTokenExtension = { error?: string; ok?: boolean };

function rutaComprobantes(empresaId: number) {
  return `/empresa/${empresaId}/comprobantes-sri`;
}

async function crearTokenExtensionParaEmpresa(
  empresaId: number,
  nombre: string,
): Promise<EstadoTokenExtension> {
  const ctx = await requireEmpresaContabilidad(String(empresaId));
  if (!ctx.esContador) {
    return {
      error: "Tu usuario es de solo lectura y no puede generar tokens de extensión.",
    };
  }

  const { token, hash } = generarTokenExtension();
  try {
    const creado = await prisma.tokenExtension.create({
      data: {
        empresaId,
        usuarioId: ctx.usuario.id,
        nombre,
        tokenHash: hash,
      },
      select: { id: true },
    });
    revalidatePath(rutaComprobantes(empresaId));
    return {
      ok: true,
      id: creado.id,
      nombre,
      token,
      mensaje:
        "Token generado. Cópialo ahora: no se volverá a mostrar por seguridad.",
    };
  } catch (e) {
    console.error("crearTokenExtensionParaEmpresa", e);
    return { error: "No se pudo generar el token. Intenta nuevamente." };
  }
}

/** Genera un token nuevo (se devuelve una sola vez en claro) para la extensión. */
export async function generarTokenExtensionAction(
  empresaId: number,
  _prev: EstadoTokenExtension,
  formData: FormData,
): Promise<EstadoTokenExtension> {
  void _prev;
  const nombreRaw = String(formData.get("nombre") ?? "").trim();
  if (nombreRaw.length > 80) {
    return { error: "El nombre del token es demasiado largo (máximo 80 caracteres)." };
  }
  const nombre = nombreRaw || "Extensión Chrome";
  return crearTokenExtensionParaEmpresa(empresaId, nombre);
}

/**
 * Auto-vinculación desde la página `/vincular-extension`: recibe el empresaId
 * elegido por el contador con su sesión abierta y genera el token para la
 * extensión. La página se lo envía al content script de la extensión.
 */
export async function vincularExtensionAction(
  _prev: EstadoTokenExtension,
  formData: FormData,
): Promise<EstadoTokenExtension> {
  void _prev;
  const empresaId = Number(formData.get("empresaId"));
  if (!Number.isInteger(empresaId) || empresaId <= 0) {
    return { error: "Selecciona la empresa que quieres vincular." };
  }
  return crearTokenExtensionParaEmpresa(empresaId, "Extensión vinculada");
}

/** Revoca un token de extensión de la empresa (deja de funcionar de inmediato). */
export async function revocarTokenExtensionAction(
  empresaId: number,
  tokenId: number,
): Promise<ResultadoTokenExtension> {
  const ctx = await requireEmpresaContabilidad(String(empresaId));
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede revocar tokens." };
  }

  const token = await prisma.tokenExtension.findFirst({
    where: { id: tokenId, empresaId },
    select: { id: true },
  });
  if (!token) {
    return { error: "El token no existe en esta empresa." };
  }

  try {
    await prisma.tokenExtension.update({
      where: { id: token.id },
      data: { activo: false },
    });
  } catch (e) {
    console.error("revocarTokenExtensionAction", e);
    return { error: "No se pudo revocar el token. Intenta nuevamente." };
  }

  revalidatePath(rutaComprobantes(empresaId));
  return { ok: true };
}
