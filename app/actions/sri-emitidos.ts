"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireEmpresa } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { descifrarSecreto } from "@/lib/cifrado-secretos";
import { ahoraEcuador } from "@/lib/tiempo";
import { sincronizarDiaEmitidosSri } from "@/lib/sri-emitidos";
import {
  TIPOS_EMITIDOS_SRI,
  type TipoEmitidoSriValor,
} from "@/lib/comprobantes-sri";

const TIPOS_VALIDOS = [
  ...TIPOS_EMITIDOS_SRI.map((t) => t.value),
  "todos",
] as const;

const solicitudSchema = z.object({
  fecha: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha debe tener el formato aaaa-mm-dd."),
  tipo: z.enum(TIPOS_VALIDOS).default("1"),
});

/**
 * Descarga e importa a la bandeja los comprobantes electrónicos EMITIDOS del
 * SRI de un día (el portal del SRI permite consultar emitidos día por día,
 * hasta ayer, sin captcha). El cliente recorre el rango de fechas llamando a
 * esta acción día a día para mostrar el avance y conservar la sesión del SRI.
 */
export async function sincronizarEmitidosDiaAction(
  empresaId: number,
  fecha: string,
  tipo: TipoEmitidoSriValor = "1",
) {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return {
      ok: false,
      fecha,
      importados: 0,
      omitidos: 0,
      errores: [] as string[],
      error: "Este módulo requiere el plan Contabilidad.",
    };
  }
  if (!ctx.esContador) {
    return {
      ok: false,
      fecha,
      importados: 0,
      omitidos: 0,
      errores: [] as string[],
      error: "Tu usuario es de solo lectura y no puede sincronizar comprobantes.",
    };
  }

  const parsed = solicitudSchema.safeParse({ fecha, tipo });
  if (!parsed.success) {
    return {
      ok: false,
      fecha,
      importados: 0,
      omitidos: 0,
      errores: [] as string[],
      error:
        parsed.error.issues[0]?.message ?? "Revisa la fecha y el tipo de comprobante.",
    };
  }

  const [anio, mes, dia] = parsed.data.fecha.split("-").map(Number);
  const fechaSol = new Date(anio, mes - 1, dia, 12, 0, 0);
  if (
    fechaSol.getFullYear() !== anio ||
    fechaSol.getMonth() !== mes - 1 ||
    fechaSol.getDate() !== dia
  ) {
    return {
      ok: false,
      fecha: parsed.data.fecha,
      importados: 0,
      omitidos: 0,
      errores: [] as string[],
      error: "La fecha indicada no es válida.",
    };
  }
  const hoy = ahoraEcuador();
  const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1, 12, 0, 0);
  if (fechaSol > ayer) {
    return {
      ok: false,
      fecha: parsed.data.fecha,
      importados: 0,
      omitidos: 0,
      errores: [] as string[],
      error:
        "El SRI muestra los comprobantes emitidos desde el día siguiente a su emisión: elige una fecha hasta ayer.",
    };
  }

  const credencial = await prisma.credencialSri.findUnique({
    where: { empresaId: ctx.empresa.id },
    select: {
      usuario: true,
      ciAdicional: true,
      claveCifrada: true,
      activo: true,
    },
  });
  if (!credencial) {
    return {
      ok: false,
      fecha: parsed.data.fecha,
      importados: 0,
      omitidos: 0,
      errores: [] as string[],
      error:
        "Primero guarda las credenciales de SRI en Línea de esta empresa en Firma y acceso SRI.",
    };
  }
  if (!credencial.activo) {
    return {
      ok: false,
      fecha: parsed.data.fecha,
      importados: 0,
      omitidos: 0,
      errores: [] as string[],
      error:
        "Las credenciales de SRI en Línea están inactivas. Vuelve a guardarlas en Firma y acceso SRI.",
    };
  }

  let clave: string;
  try {
    clave = descifrarSecreto(credencial.claveCifrada);
  } catch (error) {
    console.error("sincronizarEmitidosDiaAction:descifrar", error);
    return {
      ok: false,
      fecha: parsed.data.fecha,
      importados: 0,
      omitidos: 0,
      errores: [] as string[],
      error:
        "No se pudo leer la clave guardada. Vuelve a ingresar las credenciales de SRI en Línea.",
    };
  }

  const resultado = await sincronizarDiaEmitidosSri({
    empresaId: ctx.empresa.id,
    rucEmpresa: ctx.empresa.identificacion,
    razonSocialEmpresa: ctx.empresa.razonSocial,
    credencial: {
      usuario: credencial.usuario,
      ciAdicional: credencial.ciAdicional,
      clave,
    },
    fechaIso: parsed.data.fecha,
    tipo: parsed.data.tipo,
  });

  try {
    await prisma.credencialSri.update({
      where: { empresaId: ctx.empresa.id },
      data: resultado.ok
        ? { ultimaConexion: new Date(), ultimoError: null }
        : { ultimoError: (resultado.error ?? "Error al sincronizar con el SRI.").slice(0, 600) },
    });
  } catch (error) {
    console.error("sincronizarEmitidosDiaAction:update", error);
  }

  if (resultado.ok && resultado.importados > 0) {
    revalidatePath(`/empresa/${ctx.empresa.id}/comprobantes-sri`);
    revalidatePath(`/empresa/${ctx.empresa.id}/firma-electronica`);
    revalidatePath(`/empresa/${ctx.empresa.id}/dashboard`);
  }

  return resultado;
}
