"use server";

import { revalidatePath } from "next/cache";
import { requireEmpresa } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { leerCertificadoP12 } from "@/lib/certificado-p12";
import {
  identificacionCertificadoCoincide,
  rucDeCertificado,
} from "@/lib/certificado-identificacion";
import { cifrarSecreto } from "@/lib/cifrado-secretos";

export type EstadoCertificadoEmpresa = {
  error?: string;
  ok?: boolean;
  mensaje?: string;
};

const MAX_ARCHIVO_BYTES = 5 * 1024 * 1024;

function revalidar(empresaId: number) {
  revalidatePath(`/empresa/${empresaId}/firma-electronica`);
  revalidatePath(`/empresa/${empresaId}/parametros-empresa`);
}

function fechaCortaEcuador(fecha: Date) {
  return new Intl.DateTimeFormat("es-EC", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Guayaquil",
  }).format(fecha);
}

function esArchivo(valor: FormDataEntryValue | null): valor is File {
  return (
    typeof valor === "object" &&
    valor !== null &&
    "arrayBuffer" in valor &&
    typeof (valor as File).arrayBuffer === "function"
  );
}

/**
 * Sube o reemplaza el certificado de firma electrónica (.p12/.pfx) de la
 * empresa. Valida la contraseña abriendo el PKCS#12, extrae los metadatos
 * visibles y guarda el archivo y la contraseña cifrados con AES-256-GCM.
 */
export async function subirCertificadoEmpresaAction(
  empresaId: number,
  _prev: EstadoCertificadoEmpresa,
  formData: FormData,
): Promise<EstadoCertificadoEmpresa> {
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return {
      error:
        "Tu usuario es de solo lectura y no puede cargar el certificado de la empresa.",
    };
  }

  const archivoRaw = formData.get("archivo");
  if (!esArchivo(archivoRaw) || archivoRaw.size === 0) {
    return {
      error: "Selecciona el archivo del certificado de firma electrónica (.p12 o .pfx).",
    };
  }
  const archivo = archivoRaw;
  const nombreArchivo = (archivo.name || "certificado.p12")
    .trim()
    .slice(0, 200);

  const extension = nombreArchivo.toLowerCase().split(".").pop() ?? "";
  if (extension !== "p12" && extension !== "pfx") {
    return {
      error: "El archivo debe tener extensión .p12 o .pfx (certificado de firma electrónica).",
    };
  }
  if (archivo.size > MAX_ARCHIVO_BYTES) {
    return {
      error: "El archivo supera el tamaño máximo permitido de 5 MB.",
    };
  }

  const clave = String(formData.get("clave") ?? "");
  if (!clave) {
    return { error: "Ingresa la contraseña del certificado." };
  }
  if (clave.length > 200) {
    return { error: "La contraseña del certificado es demasiado larga." };
  }

  let contenido: Buffer;
  try {
    contenido = Buffer.from(await archivo.arrayBuffer());
  } catch {
    return { error: "No se pudo leer el archivo. Intenta seleccionarlo nuevamente." };
  }

  const resultado = leerCertificadoP12(contenido, clave);
  if (!resultado.ok) return { error: resultado.error };
  const d = resultado.datos;

  const ahora = new Date();
  if (d.validoHasta && d.validoHasta.getTime() < ahora.getTime()) {
    return {
      error: `El certificado está vencido (vigencia hasta ${fechaCortaEcuador(d.validoHasta)}). Carga un certificado vigente.`,
    };
  }
  if (d.validoDesde && d.validoDesde.getTime() > ahora.getTime()) {
    return {
      error: `El certificado todavía no es válido (vigencia desde ${fechaCortaEcuador(d.validoDesde)}).`,
    };
  }

  try {
    const archivoCifrado = cifrarSecreto(contenido.toString("base64"));
    const claveCifrada = cifrarSecreto(clave);
    const datos = {
      nombreArchivo,
      titular: d.titular,
      identificacion: d.identificacion,
      emisor: d.emisor,
      numeroSerie: d.numeroSerie,
      huellaSha256: d.huellaSha256,
      validoDesde: d.validoDesde,
      validoHasta: d.validoHasta,
      archivoCifrado,
      claveCifrada,
      subidoPorId: ctx.usuario.id,
    };

    await prisma.certificadoEmpresa.upsert({
      where: { empresaId: ctx.empresa.id },
      create: { empresaId: ctx.empresa.id, ...datos },
      update: datos,
    });
  } catch (e) {
    console.error("subirCertificadoEmpresaAction", e);
    return {
      error:
        "No se pudo guardar el certificado. Verifica la configuración del servidor e intenta nuevamente.",
    };
  }

  revalidar(ctx.empresa.id);

  const rucEmpresa = ctx.empresa.identificacion.replace(/\D/g, "");
  const idCertificado = (d.identificacion ?? "").replace(/\D/g, "");
  const aviso =
    idCertificado &&
    rucEmpresa &&
    !identificacionCertificadoCoincide(idCertificado, rucEmpresa)
      ? ` Advertencia: el certificado pertenece a ${d.titular ?? "el firmante"} (RUC ${rucDeCertificado(idCertificado) ?? idCertificado}) y no coincide con el RUC de la empresa (${rucEmpresa}). El SRI rechazará las facturas electrónicas si el RUC del certificado no coincide con el del emisor.`
      : "";

  return {
    ok: true,
    mensaje: `Certificado cargado y cifrado correctamente.${aviso}`,
  };
}

/** Elimina el certificado de firma electrónica de la empresa. */
export async function eliminarCertificadoEmpresaAction(
  empresaId: number,
  _prev: EstadoCertificadoEmpresa,
  _formData: FormData,
): Promise<EstadoCertificadoEmpresa> {
  void _prev;
  void _formData;
  const ctx = await requireEmpresa(String(empresaId));
  if (!ctx.esContador) {
    return {
      error:
        "Tu usuario es de solo lectura y no puede eliminar el certificado de la empresa.",
    };
  }

  try {
    await prisma.certificadoEmpresa.deleteMany({
      where: { empresaId: ctx.empresa.id },
    });
  } catch (e) {
    console.error("eliminarCertificadoEmpresaAction", e);
    return { error: "No se pudo eliminar el certificado. Intenta nuevamente." };
  }

  revalidar(ctx.empresa.id);
  return { ok: true, mensaje: "Certificado eliminado de la empresa." };
}
