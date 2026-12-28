import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import type { Rol } from "@prisma/client";

const COOKIE_NAME = "sesion";
const DURACION_DIAS = 7;

function getSecret() {
  const raw = process.env.AUTH_SECRET;
  if (!raw) {
    throw new Error("Falta AUTH_SECRET en las variables de entorno");
  }
  return new TextEncoder().encode(raw);
}

export async function crearSesion(usuarioId: number) {
  const token = await new SignJWT({ sub: String(usuarioId) })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${DURACION_DIAS}d`)
    .sign(getSecret());

  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DURACION_DIAS * 24 * 60 * 60,
  });
}

export async function cerrarSesion() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getUsuarioActual() {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecret());
    const id = Number(payload.sub);
    if (!Number.isFinite(id)) return null;

    const usuario = await prisma.usuario.findUnique({
      where: { id },
      select: {
        id: true,
        identificacion: true,
        nombres: true,
        correo: true,
        activo: true,
        membresias: {
          where: { activo: true },
          orderBy: { empresaId: "asc" },
          select: {
            rol: true,
            empresa: {
              select: {
                id: true,
                identificacion: true,
                razonSocial: true,
                nombreComercial: true,
                regimen: true,
                planCuentas: true,
                plan: true,
              },
            },
          },
        },
      },
    });

    return usuario?.activo ? usuario : null;
  } catch {
    return null;
  }
}

export type UsuarioSesion = NonNullable<
  Awaited<ReturnType<typeof getUsuarioActual>>
>;

export async function requireUsuario() {
  const usuario = await getUsuarioActual();
  if (!usuario) redirect("/login");
  return usuario;
}

export type ContextoEmpresa = {
  usuario: UsuarioSesion;
  empresa: UsuarioSesion["membresias"][number]["empresa"];
  rol: Rol;
  esContador: boolean;
};

/**
 * Resuelve la empresa de la URL y valida que el usuario tenga membresía.
 * Si no pertenece, redirige a /empresas. Aquí se aplica el aislamiento
 * multi-tenant: toda consulta posterior DEBE filtrar por empresa.id.
 */
export async function requireEmpresa(
  empresaParam: string,
): Promise<ContextoEmpresa> {
  const usuario = await requireUsuario();
  const empresaId = Number(empresaParam);

  const membresia = Number.isFinite(empresaId)
    ? usuario.membresias.find((m) => m.empresa.id === empresaId)
    : undefined;

  if (!membresia) {
    redirect("/empresas");
  }

  return {
    usuario,
    empresa: membresia.empresa,
    rol: membresia.rol,
    esContador: membresia.rol === "CONTADOR",
  };
}

/**
 * Igual que requireEmpresa, pero solo permite empresas con plan CONTABILIDAD.
 * Las empresas del plan Facturador son redirigidas a su módulo de facturación.
 */
export async function requireEmpresaContabilidad(
  empresaParam: string,
): Promise<ContextoEmpresa> {
  const ctx = await requireEmpresa(empresaParam);
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    redirect(`/empresa/${ctx.empresa.id}/facturacion`);
  }
  return ctx;
}

export async function verificarClave(correo: string, clave: string) {
  const usuario = await prisma.usuario.findUnique({
    where: { correo: correo.toLowerCase().trim() },
  });
  if (!usuario || !usuario.activo) return null;
  const ok = await bcrypt.compare(clave, usuario.claveHash);
  return ok ? usuario : null;
}

export async function hashClave(clave: string) {
  return bcrypt.hash(clave, 10);
}
