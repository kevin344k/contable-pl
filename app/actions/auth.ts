"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { cerrarSesion, crearSesion, verificarClave } from "@/lib/auth";

export type EstadoLogin = { error?: string };

async function irAlInicio(usuarioId: number): Promise<never> {
  const membresia = await prisma.membresia.findFirst({
    where: { usuarioId, activo: true },
    orderBy: { empresaId: "asc" },
    select: { empresaId: true },
  });
  if (membresia) {
    redirect(`/empresa/${membresia.empresaId}/dashboard`);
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
