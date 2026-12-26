"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireEmpresa } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cifrarSecreto, descifrarSecreto } from "@/lib/cifrado-secretos";
import { verificarAccesoSriEnLinea } from "@/lib/sri-en-linea";

export type EstadoCredencialSri = {
  error?: string;
  ok?: boolean;
  mensaje?: string;
};

const credencialesSchema = z.object({
  usuario: z
    .string()
    .trim()
    .min(3, "Ingresa el RUC, cédula o pasaporte del usuario de SRI en Línea.")
    .max(20, "El usuario de SRI en Línea es demasiado largo.")
    .regex(
      /^[A-Za-z0-9]+$/,
      "El usuario de SRI en Línea solo puede contener letras y números, sin espacios.",
    )
    .transform((valor) => valor.toUpperCase()),
  ciAdicional: z
    .string()
    .trim()
    .max(10, "La C.I. adicional es demasiado larga.")
    .regex(/^\d*$/, "La C.I. adicional solo puede contener números.")
    .optional()
    .default(""),
  clave: z
    .string()
    .min(1, "Ingresa la clave de SRI en Línea.")
    .max(200, "La clave de SRI en Línea es demasiado larga."),
});

function revalidar(empresaId: number) {
  revalidatePath(`/empresa/${empresaId}/firma-electronica`);
  revalidatePath(`/empresa/${empresaId}/comprobantes-sri`);
}

export async function guardarCredencialSriAction(
  empresaId: number,
  _prev: EstadoCredencialSri,
  formData: FormData,
): Promise<EstadoCredencialSri> {
  void _prev;
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return {
      error:
        "Tu usuario es de solo lectura y no puede guardar credenciales de SRI en Línea.",
    };
  }

  const parsed = credencialesSchema.safeParse({
    usuario: String(formData.get("usuario") ?? ""),
    ciAdicional: String(formData.get("ciAdicional") ?? ""),
    clave: String(formData.get("clave") ?? ""),
  });
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Revisa los datos de las credenciales de SRI en Línea.",
    };
  }

  const d = parsed.data;
  try {
    const claveCifrada = cifrarSecreto(d.clave);
    const datos = {
      usuario: d.usuario,
      ciAdicional: d.ciAdicional || null,
      claveCifrada,
      activo: true,
      ultimaConexion: null,
      ultimoError: null,
      subidoPorId: ctx.usuario.id,
    };
    await prisma.credencialSri.upsert({
      where: { empresaId: ctx.empresa.id },
      create: { empresaId: ctx.empresa.id, ...datos },
      update: datos,
    });
  } catch (error) {
    console.error("guardarCredencialSriAction", error);
    return {
      error:
        "No se pudieron guardar las credenciales de SRI en Línea. Verifica la configuración del servidor e intenta nuevamente.",
    };
  }

  revalidar(ctx.empresa.id);
  return {
    ok: true,
    mensaje:
      "Credenciales de SRI en Línea guardadas y cifradas correctamente. Usa «Probar conexión» para verificar el acceso.",
  };
}

export async function eliminarCredencialSriAction(
  empresaId: number,
  _prev: EstadoCredencialSri,
  _formData: FormData,
): Promise<EstadoCredencialSri> {
  void _prev;
  void _formData;
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return {
      error:
        "Tu usuario es de solo lectura y no puede eliminar las credenciales de SRI en Línea.",
    };
  }
  try {
    await prisma.credencialSri.deleteMany({
      where: { empresaId: ctx.empresa.id },
    });
  } catch (error) {
    console.error("eliminarCredencialSriAction", error);
    return {
      error:
        "No se pudieron eliminar las credenciales de SRI en Línea. Intenta nuevamente.",
    };
  }
  revalidar(ctx.empresa.id);
  return { ok: true, mensaje: "Credenciales de SRI en Línea eliminadas." };
}

export async function probarCredencialSriAction(
  empresaId: number,
  _prev: EstadoCredencialSri,
  _formData: FormData,
): Promise<EstadoCredencialSri> {
  void _prev;
  void _formData;
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return {
      error:
        "Tu usuario es de solo lectura y no puede probar las credenciales de SRI en Línea.",
    };
  }

  const credencial = await prisma.credencialSri.findUnique({
    where: { empresaId: ctx.empresa.id },
    select: { usuario: true, ciAdicional: true, claveCifrada: true },
  });
  if (!credencial) {
    return {
      error:
        "Primero guarda las credenciales de SRI en Línea para poder probar la conexión.",
    };
  }

  let clave: string;
  try {
    clave = descifrarSecreto(credencial.claveCifrada);
  } catch (error) {
    console.error("probarCredencialSriAction:descifrar", error);
    return {
      error:
        "No se pudo leer la clave guardada. Vuelve a ingresar las credenciales de SRI en Línea.",
    };
  }

  const resultado = await verificarAccesoSriEnLinea({
    usuario: credencial.usuario,
    ciAdicional: credencial.ciAdicional,
    clave,
  });

  try {
    await prisma.credencialSri.update({
      where: { empresaId: ctx.empresa.id },
      data: resultado.ok
        ? { ultimaConexion: new Date(), ultimoError: null }
        : { ultimoError: resultado.mensaje.slice(0, 600) },
    });
  } catch (error) {
    console.error("probarCredencialSriAction:update", error);
  }

  revalidar(ctx.empresa.id);
  return resultado.ok
    ? { ok: true, mensaje: resultado.mensaje }
    : { error: resultado.mensaje };
}

/**
 * Punto de entrada del botón «Sincronizar con SRI». Verifica el acceso con las
 * credenciales guardadas y deja la sesión lista para el flujo asistido de
 * descarga (el portal del SRI exige captcha para listar comprobantes).
 */
export async function sincronizarSriAction(
  empresaId: number,
): Promise<EstadoCredencialSri> {
  return probarCredencialSriAction(empresaId, {}, new FormData());
}
