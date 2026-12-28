"use server";

import { z } from "zod";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { cerrarSesion, crearSesion, verificarClave } from "@/lib/auth";

export type EstadoLogin = { error?: string };
export type EstadoRegistro = { error?: string };

const registroSchema = z
  .object({
    nombres: z
      .string()
      .trim()
      .min(2, "Ingresa tu nombre completo (mínimo 2 caracteres).")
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
      .min(8, "La contraseña debe tener al menos 8 caracteres.")
      .max(100, "La contraseña es demasiado larga (máximo 100 caracteres)."),
    confirmarClave: z.string(),
    plan: z
      .enum(["FACTURADOR", "CONTABILIDAD"])
      .optional()
      .default("CONTABILIDAD"),
  })
  .refine((d) => d.clave === d.confirmarClave, {
    message: "Las contraseñas no coinciden.",
    path: ["confirmarClave"],
  });

/**
 * Registro público de una cuenta nueva. Crea el usuario (clave con bcrypt),
 * inicia sesión y lo envía a /empresas para crear su primera empresa vacía.
 * No copia datos demo: cada usuario nuevo parte sin empresas ni movimientos.
 */
export async function registroAction(
  _prev: EstadoRegistro,
  formData: FormData,
): Promise<EstadoRegistro> {
  const parsed = registroSchema.safeParse(
    Object.fromEntries(formData.entries()),
  );
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Revisa los datos ingresados.",
    };
  }
  const d = parsed.data;

  let usuarioId: number;
  try {
    const existente = await prisma.usuario.findFirst({
      where: {
        OR: [{ correo: d.correo }, { identificacion: d.identificacion }],
      },
      select: { correo: true },
    });
    if (existente) {
      return {
        error:
          existente.correo === d.correo
            ? "Ya existe una cuenta con ese correo. Inicia sesión."
            : "Esa identificación ya está registrada en otra cuenta.",
      };
    }

    const claveHash = await bcrypt.hash(d.clave, 10);
    const usuario = await prisma.usuario.create({
      data: {
        nombres: d.nombres,
        identificacion: d.identificacion,
        correo: d.correo,
        claveHash,
        activo: true,
      },
      select: { id: true },
    });
    usuarioId = usuario.id;
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      return {
        error: "El correo o la identificación ya están registrados.",
      };
    }
    console.error("registroAction", e);
    return { error: "No se pudo crear la cuenta. Intenta nuevamente." };
  }

  await crearSesion(usuarioId);
  redirect(
    d.plan === "FACTURADOR"
      ? "/empresas?nueva=1&plan=FACTURADOR"
      : "/empresas?nueva=1",
  );
}

async function irAlInicio(usuarioId: number): Promise<never> {
  const membresia = await prisma.membresia.findFirst({
    where: { usuarioId, activo: true },
    orderBy: { empresaId: "asc" },
    select: { empresaId: true, empresa: { select: { plan: true } } },
  });
  if (membresia) {
    redirect(
      membresia.empresa.plan === "FACTURADOR"
        ? `/empresa/${membresia.empresaId}/facturacion`
        : `/empresa/${membresia.empresaId}/dashboard`,
    );
  }
  redirect("/empresas");
}

export async function loginAction(
  _prev: EstadoLogin,
  formData: FormData,
): Promise<EstadoLogin> {
  const correo = String(formData.get("correo") ?? "").trim();
  const clave = String(formData.get("clave") ?? "");

  if (!correo || !clave) {
    return { error: "Ingresa tu correo y tu contraseña." };
  }

  const usuario = await verificarClave(correo, clave);
  if (!usuario) {
    return { error: "Correo o contraseña incorrectos." };
  }

  await crearSesion(usuario.id);
  return irAlInicio(usuario.id);
}

export async function demoAction(
  _prev: EstadoLogin,
  _formData: FormData,
): Promise<EstadoLogin> {
  void _prev;
  void _formData;
  const demo = await prisma.usuario.findUnique({
    where: { correo: "contadora@demo.ec" },
    select: { id: true, activo: true },
  });
  if (!demo?.activo) {
    return { error: "La cuenta demo no está disponible." };
  }
  await crearSesion(demo.id);
  return irAlInicio(demo.id);
}

export async function logoutAction() {
  await cerrarSesion();
  redirect("/login");
}
