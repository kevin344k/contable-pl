import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import {
  normalizarRucContraEmpresa,
  type ComprobanteSriImportado,
} from "./sri-xml";

export type PendienteComprobanteSri = {
  data: ComprobanteSriImportado;
  origen: string;
};

export type ResultadoGuardarComprobantesSri = {
  importados: number;
  omitidos: number;
  errores: string[];
};

/**
 * Guarda comprobantes ya parseados (XML/CSV o descargados del portal del SRI)
 * en la bandeja de la empresa. Clasifica RECIBIDO/EMITIDO contra el RUC de la
 * empresa, omite duplicados (misma clave o emisor+número+tipo+dirección) y
 * reporta errores por comprobante sin descartar los válidos.
 */
export async function guardarComprobantesSri({
  empresaId,
  rucEmpresa,
  razonSocialEmpresa,
  pendientes,
}: {
  empresaId: number;
  rucEmpresa: string;
  razonSocialEmpresa: string;
  pendientes: PendienteComprobanteSri[];
}): Promise<ResultadoGuardarComprobantesSri> {
  const ruc = rucEmpresa.replace(/\D/g, "");
  let importados = 0;
  let omitidos = 0;
  const errores: string[] = [];

  for (const { data, origen } of pendientes) {
    const rucEmisor = normalizarRucContraEmpresa(data.rucEmisor, ruc);
    const rucReceptor = normalizarRucContraEmpresa(data.rucReceptor, ruc);

    let direccion: "RECIBIDO" | "EMITIDO";
    if (rucEmisor === ruc && rucReceptor !== ruc) {
      direccion = "EMITIDO";
    } else if (rucReceptor === ruc && rucEmisor !== ruc) {
      direccion = "RECIBIDO";
    } else if (rucEmisor === ruc && rucReceptor === ruc) {
      errores.push(
        `${origen}: el RUC del emisor y del receptor son el mismo (${ruc}); no se puede clasificar como recibido o emitido.`,
      );
      continue;
    } else {
      errores.push(
        `${origen}: el comprobante ${data.numero} no pertenece a ${razonSocialEmpresa} (RUC ${ruc}). ` +
          `Emisor: ${rucEmisor || "—"} · Receptor: ${rucReceptor || "—"}. ` +
          `Verifica que el archivo sea el reporte del SRI de esta empresa; si es de otra empresa, cámbiala en el selector antes de importar.`,
      );
      continue;
    }

    const existente = await prisma.comprobanteSri.findFirst({
      where: {
        empresaId,
        OR: [
          { claveAcceso: data.claveAcceso },
          {
            rucEmisor,
            numero: data.numero,
            tipo: data.tipo,
            direccion,
          },
        ],
      },
      select: { id: true },
    });
    if (existente) {
      omitidos++;
      continue;
    }

    const nombreEmisor = data.razonSocialEmisor.trim();
    const razonSocialEmisor =
      nombreEmisor && !/^\d+$/.test(nombreEmisor)
        ? nombreEmisor
        : direccion === "EMITIDO"
          ? razonSocialEmpresa
          : rucEmisor;
    const nombreReceptor = data.razonSocialReceptor.trim();
    const razonSocialReceptor =
      nombreReceptor && !/^\d+$/.test(nombreReceptor)
        ? nombreReceptor
        : direccion === "RECIBIDO"
          ? razonSocialEmpresa
          : rucReceptor;

    try {
      await prisma.comprobanteSri.create({
        data: {
          empresaId,
          direccion,
          tipo: data.tipo,
          claveAcceso: data.claveAcceso,
          numero: data.numero,
          fechaEmision: data.fechaEmision,
          rucEmisor,
          razonSocialEmisor,
          rucReceptor,
          razonSocialReceptor,
          baseImponible: data.baseImponible,
          iva: data.iva,
          total: data.total,
          estadoSri: data.estadoSri,
          fase: "RECIBIDO",
          documentoRelacionado: data.documentoRelacionado ?? null,
          xml: data.xml,
        },
      });
      importados++;
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === "P2002"
      ) {
        omitidos++;
      } else {
        errores.push(`${origen}: no se pudo guardar el comprobante ${data.numero}.`);
      }
    }
  }

  return { importados, omitidos, errores };
}
