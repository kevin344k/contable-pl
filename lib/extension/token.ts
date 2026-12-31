import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";

const TOKEN_PREFIX = "ecx_";

/** Hash SHA-256 (hex) del token; en la base solo se guarda este hash. */
export function hashTokenExtension(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** Genera un token nuevo para la extensión y su hash para guardar en BD. */
export function generarTokenExtension() {
  const token = `${TOKEN_PREFIX}${randomBytes(32).toString("base64url")}`;
  return { token, hash: hashTokenExtension(token) };
}

export type ErrorAutenticacionExtension = {
  ok: false;
  status: 400 | 401 | 403;
  error: string;
};

export type ContextoExtension = {
  ok: true;
  tokenId: number;
  usuarioId: number;
  empresa: {
    id: number;
    razonSocial: string;
    identificacion: string;
  };
};

/**
 * Valida el token Bearer de la extensión y vuelve a comprobar que el usuario
 * siga activo y siga siendo CONTADOR de la empresa (con plan Contabilidad).
 */
export async function autenticarTokenExtension(
  request: Request,
): Promise<ContextoExtension | ErrorAutenticacionExtension> {
  const header = request.headers.get("authorization")?.trim() ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  const token = match?.[1]?.trim();
  if (!token) {
    return {
      ok: false,
      status: 401,
      error: "Falta el token de la extensión (Authorization: Bearer ...).",
    };
  }
  if (!token.startsWith(TOKEN_PREFIX)) {
    return { ok: false, status: 401, error: "Token de extensión inválido." };
  }

  const registro = await prisma.tokenExtension.findUnique({
    where: { tokenHash: hashTokenExtension(token) },
    select: {
      id: true,
      activo: true,
      usuarioId: true,
      empresaId: true,
      empresa: {
        select: { id: true, razonSocial: true, identificacion: true, plan: true },
      },
      usuario: { select: { id: true, activo: true } },
    },
  });

  if (!registro || !registro.activo) {
    return {
      ok: false,
      status: 401,
      error: "Token de extensión inválido o revocado.",
    };
  }
  if (!registro.usuario.activo) {
    return { ok: false, status: 403, error: "El usuario del token está inactivo." };
  }
  if (registro.empresa.plan !== "CONTABILIDAD") {
    return {
      ok: false,
      status: 403,
      error: "La empresa del token no tiene el plan Contabilidad.",
    };
  }

  const membresia = await prisma.membresia.findUnique({
    where: {
      usuarioId_empresaId: {
        usuarioId: registro.usuarioId,
        empresaId: registro.empresaId,
      },
    },
    select: { activo: true, rol: true },
  });
  if (!membresia || !membresia.activo || membresia.rol !== "CONTADOR") {
    return {
      ok: false,
      status: 403,
      error: "El usuario del token ya no es contador activo de la empresa.",
    };
  }

  await prisma.tokenExtension
    .update({
      where: { id: registro.id },
      data: { ultimoUso: new Date() },
    })
    .catch(() => undefined);

  return {
    ok: true,
    tokenId: registro.id,
    usuarioId: registro.usuarioId,
    empresa: {
      id: registro.empresa.id,
      razonSocial: registro.empresa.razonSocial,
      identificacion: registro.empresa.identificacion,
    },
  };
}

/**
 * Cabeceras CORS solo para orígenes de extensiones (service worker/popup).
 * Las peticiones normales del navegador no reciben CORS abierto.
 */
export function corsExtension(request: Request): Record<string, string> {
  const origin = request.headers.get("origin") ?? "";
  if (
    origin.startsWith("chrome-extension://") ||
    origin.startsWith("moz-extension://") ||
    origin.startsWith("edge-extension://")
  ) {
    return {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      Vary: "Origin",
    };
  }
  return {};
}

export function respuestaOptionsExtension(request: Request) {
  return new Response(null, { status: 204, headers: corsExtension(request) });
}
