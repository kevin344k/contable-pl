"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireEmpresa, requireUsuario } from "@/lib/auth";
import { provisionarPlanCuentas } from "@/lib/catalogo-cuentas";

export type EstadoParametrosEmpresa = {
  error?: string;
  ok?: boolean;
  mensaje?: string;
};

export type EstadoCrearEmpresa = { error?: string };
export type EstadoEliminarEmpresa = { error?: string; ok?: boolean };

const casilla = z.preprocess(
  (v) => v === "on" || v === "true" || v === true || v === 1 || v === "1",
  z.boolean(),
);

const parametrosSchema = z.object({
  razonSocial: z
    .string()
    .trim()
    .min(2, "Ingresa la razón social (mínimo 2 caracteres).")
    .max(200, "La razón social es demasiado larga (máximo 200 caracteres)."),
  nombreComercial: z
    .string()
    .trim()
    .max(200, "El nombre comercial es demasiado largo (máximo 200 caracteres).")
    .optional()
    .default(""),
  regimen: z.enum(["GENERAL", "RIMPE"], {
    error: "Selecciona el régimen (general o RIMPE).",
  }),
  direccion: z
    .string()
    .trim()
    .max(250, "La dirección es demasiado larga (máximo 250 caracteres).")
    .optional()
    .default(""),
  telefono: z
    .string()
    .trim()
    .max(30, "El teléfono es demasiado largo (máximo 30 caracteres).")
    .optional()
    .default(""),
  correo: z
    .string()
    .trim()
    .max(150, "El correo es demasiado largo (máximo 150 caracteres).")
    .refine(
      (v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      "Ingresa un correo válido.",
    ),
  logoUrl: z
    .string()
    .trim()
    .max(500, "La URL del logo es demasiado larga (máximo 500 caracteres).")
    .refine(
      (v) => v === "" || /^https?:\/\/\S+$/i.test(v),
      "Ingresa una URL válida (http:// o https://) o déjala vacía.",
    ),
  obligadoContabilidad: casilla,
  contribuyenteEspecial: casilla,
  agenteRetencion: casilla,
});

/**
 * Actualiza los parámetros de la empresa (datos generales, contacto y datos
 * tributarios). Solo contador y solo sobre la empresa de la URL.
 */
export async function actualizarParametrosEmpresaAction(
  empresaId: number,
  _prev: EstadoParametrosEmpresa,
  formData: FormData,
): Promise<EstadoParametrosEmpresa> {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return {
      error: "Tu usuario es de solo lectura y no puede modificar los parámetros.",
    };
  }

  const parsed = parametrosSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Revisa los datos del formulario.",
    };
  }
  const d = parsed.data;

  const empresa = await prisma.empresa.findUnique({
    where: { id: empresaId },
    select: { id: true },
  });
  if (!empresa) return { error: "La empresa no existe." };

  await prisma.empresa.update({
    where: { id: empresaId },
    data: {
      razonSocial: d.razonSocial,
      nombreComercial: d.nombreComercial || null,
      regimen: d.regimen,
      direccion: d.direccion || null,
      telefono: d.telefono || null,
      correo: d.correo || null,
      logoUrl: d.logoUrl || null,
      obligadoContabilidad: d.obligadoContabilidad,
      contribuyenteEspecial: d.contribuyenteEspecial,
      agenteRetencion: d.agenteRetencion,
    },
  });

  revalidatePath(`/empresa/${empresaId}/parametros-empresa`);
  revalidatePath(`/empresa/${empresaId}`, "layout");
  revalidatePath("/empresas");
  return { ok: true, mensaje: "Parámetros guardados correctamente." };
}

const crearEmpresaSchema = z.object({
  identificacion: z
    .string()
    .trim()
    .regex(/^\d{13}$/, "El RUC debe tener 13 dígitos."),
  razonSocial: z
    .string()
    .trim()
    .min(2, "Ingresa la razón social (mínimo 2 caracteres).")
    .max(200, "La razón social es demasiado larga (máximo 200 caracteres)."),
  nombreComercial: z
    .string()
    .trim()
    .max(200, "El nombre comercial es demasiado largo (máximo 200 caracteres).")
    .optional()
    .default(""),
  regimen: z.enum(["GENERAL", "RIMPE"], {
    error: "Selecciona el régimen (general o RIMPE).",
  }),
  planCuentas: z.enum(["SIMPLIFICADO", "COMPLETO_SCVS"], {
    error: "Selecciona la plantilla de plan de cuentas.",
  }),
  plan: z
    .enum(["FACTURADOR", "CONTABILIDAD"], {
      error: "Selecciona un plan válido.",
    })
    .optional()
    .default("CONTABILIDAD"),
  direccion: z
    .string()
    .trim()
    .max(250, "La dirección es demasiado larga (máximo 250 caracteres).")
    .optional()
    .default(""),
  obligadoContabilidad: casilla,
  contribuyenteEspecial: casilla,
  agenteRetencion: casilla,
});

/**
 * Crea una empresa desde la UI y deja al usuario actual como CONTADOR. En la
 * misma transacción provisiona su plan de cuentas (simplificado o SCVS
 * completo), las 13 cuentas por defecto, los 9 tipos de retención base y su
 * membresía. Redirige al dashboard de la empresa nueva.
 */
export async function crearEmpresaAction(
  _prev: EstadoCrearEmpresa,
  formData: FormData,
): Promise<EstadoCrearEmpresa> {
  const usuario = await requireUsuario();
  const totalMembresias = await prisma.membresia.count({
    where: { usuarioId: usuario.id },
  });
  const puedeCrear =
    totalMembresias === 0 ||
    usuario.membresias.some((m) => m.rol === "CONTADOR");
  if (!puedeCrear) {
    return { error: "Solo un usuario contador puede crear empresas." };
  }

  const parsed = crearEmpresaSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Revisa los datos de la empresa.",
    };
  }
  const d = parsed.data;

  const existente = await prisma.empresa.findUnique({
    where: { identificacion: d.identificacion },
    select: { id: true },
  });
  if (existente) {
    return { error: "Ya existe una empresa con ese RUC." };
  }

  let nuevaEmpresaId: number;
  try {
    nuevaEmpresaId = await prisma.$transaction(
      async (tx) => {
        const empresa = await tx.empresa.create({
          data: {
            identificacion: d.identificacion,
            razonSocial: d.razonSocial,
            nombreComercial: d.nombreComercial || null,
            regimen: d.regimen,
            planCuentas: d.planCuentas,
            plan: d.plan,
            direccion: d.direccion || null,
            obligadoContabilidad: d.obligadoContabilidad,
            contribuyenteEspecial: d.contribuyenteEspecial,
            agenteRetencion: d.agenteRetencion,
          },
          select: { id: true },
        });
        await provisionarPlanCuentas(empresa.id, tx);
        await tx.membresia.create({
          data: {
            usuarioId: usuario.id,
            empresaId: empresa.id,
            rol: "CONTADOR",
            activo: true,
          },
        });
        return empresa.id;
      },
      { timeout: 60_000, maxWait: 15_000 },
    );
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      return { error: "Ya existe una empresa con ese RUC." };
    }
    console.error("crearEmpresaAction", e);
    return { error: "No se pudo crear la empresa. Intenta nuevamente." };
  }

  revalidatePath("/empresas");
  redirect(
    d.plan === "FACTURADOR"
      ? `/empresa/${nuevaEmpresaId}/facturacion`
      : `/empresa/${nuevaEmpresaId}/dashboard`,
  );
}

/**
 * Elimina una empresa completa (en cascada con sus datos) solo si el usuario
 * actual es CONTADOR de esa empresa y escribe ELIMINAR como confirmación.
 */
export async function eliminarEmpresaAction(
  empresaId: number,
  _prev: EstadoEliminarEmpresa,
  formData: FormData,
): Promise<EstadoEliminarEmpresa> {
  void _prev;
  const usuario = await requireUsuario();
  const membresia = usuario.membresias.find((m) => m.empresa.id === empresaId);
  if (!membresia || membresia.rol !== "CONTADOR") {
    return { error: "No tienes permiso para eliminar esta empresa." };
  }
  const confirmacion = String(formData.get("confirmacion") ?? "")
    .trim()
    .toUpperCase();
  if (confirmacion !== "ELIMINAR") {
    return { error: "Escribe ELIMINAR para confirmar." };
  }
  try {
    await prisma.empresa.delete({ where: { id: empresaId } });
  } catch (e) {
    console.error("eliminarEmpresaAction", e);
    return { error: "No se pudo eliminar la empresa. Intenta nuevamente." };
  }
  revalidatePath("/empresas");
  return { ok: true };
}
