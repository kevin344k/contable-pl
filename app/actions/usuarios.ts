"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireEmpresa } from "@/lib/auth";

export type EstadoUsuario = { error?: string; ok?: boolean; mensaje?: string };
export type ResultadoUsuario = { error?: string; ok?: boolean };

class ErrorNegocio extends Error {}

const rolSchema = z.enum(["CONTADOR", "CLIENTE"], {
  error: "Selecciona un rol válido (contador o cliente).",
});

const invitarSchema = z.object({
  nombres: z
    .string()
    .trim()
    .min(2, "Ingresa el nombre completo (mínimo 2 caracteres).")
    .max(150, "El nombre es demasiado largo (máximo 150 caracteres)."),
  identificacion: z
    .string()
    .trim()
    .min(5, "La identificación debe tener al menos 5 caracteres.")
    .max(20, "La identificación es demasiado larga (máximo 20 caracteres).")
    .regex(
      /^[A-Za-z0-9-]+$/,
      "La identificación solo puede tener letras, números o guiones (sin espacios).",
    ),
  correo: z
    .string()
    .trim()
    .toLowerCase()
    .max(150, "El correo es demasiado largo (máximo 150 caracteres).")
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Ingresa un correo válido."),
  clave: z
    .string()
    .max(100, "La clave es demasiado larga (máximo 100 caracteres).")
    .optional()
    .default(""),
  rol: rolSchema,
});

function rutaUsuarios(empresaId: number) {
  return `/empresa/${empresaId}/usuarios`;
}

/**
 * Invita o crea un usuario y lo vincula a la empresa con rol CONTADOR o
 * CLIENTE. Si el correo ya existe como usuario, solo se crea la membresía
 * (no se modifican sus datos ni su clave, para no afectar otras empresas).
 * Los usuarios nuevos requieren clave de al menos 8 caracteres (bcrypt).
 */
export async function invitarUsuarioAction(
  empresaId: number,
  _prev: EstadoUsuario,
  formData: FormData,
): Promise<EstadoUsuario> {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return {
      error: "Tu usuario es de solo lectura y no puede gestionar usuarios.",
    };
  }

  const parsed = invitarSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Revisa los datos del usuario.",
    };
  }
  const d = parsed.data;
  const etiquetaRol = d.rol === "CONTADOR" ? "contador" : "cliente (solo lectura)";

  try {
    const mensaje = await prisma.$transaction(async (tx) => {
      const existente = await tx.usuario.findUnique({
        where: { correo: d.correo },
        select: { id: true, correo: true, activo: true },
      });

      if (existente) {
        if (!existente.activo) {
          throw new ErrorNegocio(
            `El usuario ${d.correo} existe pero su cuenta está desactivada; no se puede vincular.`,
          );
        }
        const membresia = await tx.membresia.findUnique({
          where: {
            usuarioId_empresaId: {
              usuarioId: existente.id,
              empresaId,
            },
          },
          select: { id: true, activo: true },
        });
        if (membresia) {
          throw new ErrorNegocio(
            `El usuario ${d.correo} ya tiene acceso a esta empresa.`,
          );
        }
        await tx.membresia.create({
          data: {
            usuarioId: existente.id,
            empresaId,
            rol: d.rol,
            activo: true,
          },
        });
        return `El usuario existente ${existente.correo} fue vinculado a la empresa como ${etiquetaRol}.`;
      }

      const porIdentificacion = await tx.usuario.findUnique({
        where: { identificacion: d.identificacion },
        select: { correo: true },
      });
      if (porIdentificacion) {
        throw new ErrorNegocio(
          `La identificación ${d.identificacion} ya está registrada para otro usuario (${porIdentificacion.correo}).`,
        );
      }

      if (d.clave.length < 8) {
        throw new ErrorNegocio(
          "La clave debe tener al menos 8 caracteres para un usuario nuevo.",
        );
      }

      const claveHash = await bcrypt.hash(d.clave, 10);
      const nuevo = await tx.usuario.create({
        data: {
          nombres: d.nombres,
          identificacion: d.identificacion,
          correo: d.correo,
          claveHash,
          activo: true,
        },
        select: { id: true, nombres: true, correo: true },
      });
      await tx.membresia.create({
        data: {
          usuarioId: nuevo.id,
          empresaId,
          rol: d.rol,
          activo: true,
        },
      });
      return `Usuario ${nuevo.nombres} creado y vinculado como ${etiquetaRol}.`;
    });

    revalidatePath(rutaUsuarios(empresaId));
    return { ok: true, mensaje };
  } catch (e) {
    if (e instanceof ErrorNegocio) return { error: e.message };
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      return {
        error:
          "No se pudo invitar al usuario: el correo o la identificación ya están registrados.",
      };
    }
    console.error("invitarUsuarioAction", e);
    return { error: "No se pudo invitar al usuario. Intenta nuevamente." };
  }
}

/**
 * Cambia el rol de un miembro de la empresa. No permite cambiar el propio rol
 * ni dejar la empresa sin al menos un contador activo.
 */
export async function cambiarRolMiembroAction(
  empresaId: number,
  usuarioId: number,
  rol: "CONTADOR" | "CLIENTE",
): Promise<ResultadoUsuario> {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede gestionar usuarios." };
  }
  const parsedRol = rolSchema.safeParse(rol);
  if (!parsedRol.success) {
    return { error: parsedRol.error.issues[0]?.message ?? "Rol inválido." };
  }
  const nuevoRol = parsedRol.data;

  if (usuarioId === ctx.usuario.id) {
    return { error: "No puedes cambiar tu propio rol." };
  }

  const miembro = await prisma.membresia.findUnique({
    where: { usuarioId_empresaId: { usuarioId, empresaId } },
    select: { id: true, rol: true, activo: true },
  });
  if (!miembro) {
    return { error: "El usuario no pertenece a esta empresa." };
  }
  if (miembro.rol === nuevoRol) return {};

  if (miembro.rol === "CONTADOR" && nuevoRol === "CLIENTE" && miembro.activo) {
    const otrosContadores = await prisma.membresia.count({
      where: {
        empresaId,
        rol: "CONTADOR",
        activo: true,
        usuarioId: { not: usuarioId },
      },
    });
    if (otrosContadores === 0) {
      return {
        error:
          "La empresa debe conservar al menos un contador activo; no puedes cambiar el rol del único contador.",
      };
    }
  }

  await prisma.membresia.update({
    where: { id: miembro.id },
    data: { rol: nuevoRol },
  });
  revalidatePath(rutaUsuarios(empresaId));
  return { ok: true };
}

/**
 * Activa o desactiva el acceso de un miembro a esta empresa (no borra al
 * usuario ni afecta sus otras empresas). No permite desactivarse a sí mismo ni
 * dejar la empresa sin contador activo.
 */
export async function cambiarEstadoMiembroAction(
  empresaId: number,
  usuarioId: number,
  activo: boolean,
): Promise<ResultadoUsuario> {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede gestionar usuarios." };
  }
  if (usuarioId === ctx.usuario.id) {
    return { error: "No puedes desactivar tu propio acceso." };
  }

  const miembro = await prisma.membresia.findUnique({
    where: { usuarioId_empresaId: { usuarioId, empresaId } },
    select: { id: true, rol: true, activo: true },
  });
  if (!miembro) {
    return { error: "El usuario no pertenece a esta empresa." };
  }
  if (miembro.activo === activo) return {};

  if (!activo && miembro.rol === "CONTADOR") {
    const otrosContadores = await prisma.membresia.count({
      where: {
        empresaId,
        rol: "CONTADOR",
        activo: true,
        usuarioId: { not: usuarioId },
      },
    });
    if (otrosContadores === 0) {
      return {
        error:
          "La empresa debe conservar al menos un contador activo; no puedes desactivar al único contador.",
      };
    }
  }

  await prisma.membresia.update({
    where: { id: miembro.id },
    data: { activo },
  });
  revalidatePath(rutaUsuarios(empresaId));
  return {};
}

/**
 * Quita la membresía de un usuario de esta empresa (no elimina al usuario ni
 * sus membresías en otras empresas). No permite quitarse a sí mismo ni al
 * único contador activo.
 */
export async function eliminarMiembroAction(
  empresaId: number,
  usuarioId: number,
): Promise<ResultadoUsuario> {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede gestionar usuarios." };
  }
  if (usuarioId === ctx.usuario.id) {
    return { error: "No puedes quitarte a ti mismo de la empresa." };
  }

  const miembro = await prisma.membresia.findUnique({
    where: { usuarioId_empresaId: { usuarioId, empresaId } },
    select: { id: true, rol: true, activo: true },
  });
  if (!miembro) {
    return { error: "El usuario no pertenece a esta empresa." };
  }

  if (miembro.rol === "CONTADOR" && miembro.activo) {
    const otrosContadores = await prisma.membresia.count({
      where: {
        empresaId,
        rol: "CONTADOR",
        activo: true,
        usuarioId: { not: usuarioId },
      },
    });
    if (otrosContadores === 0) {
      return {
        error:
          "La empresa debe conservar al menos un contador activo; no puedes quitar al único contador.",
      };
    }
  }

  await prisma.membresia.delete({ where: { id: miembro.id } });
  revalidatePath(rutaUsuarios(empresaId));
  return {};
}
