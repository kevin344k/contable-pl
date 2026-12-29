"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireEmpresa } from "@/lib/auth";
import {
  normalizarRucContraEmpresa,
  parsearCsvSri,
  parsearXmlSri,
  type ComprobanteSriImportado,
  type ResultadoComprobanteSri as ResultadoParseoSri,
} from "@/lib/sri-xml";
import {
  destinoContable,
  faseComprobanteLabel,
  tipoComprobanteSriLabel,
} from "@/lib/comprobantes-sri";
import { resolverTipoRetencion } from "@/lib/catalogo-retenciones";
import {
  SUSTENTO_TRIBUTARIO_DEFECTO,
  esSustentoCatalogo,
  normalizarSustento,
} from "@/lib/datos-tributarios";
import { money } from "@/lib/format";
import {
  eliminarAsientosDeOrigen,
  generarAsientoCompra,
  generarAsientoVenta,
} from "@/lib/contabilidad/generador";

export type EstadoImportacionSri = {
  error?: string;
  ok?: boolean;
  importados?: number;
  omitidos?: number;
  errores?: string[];
};

export type EstadoProcesarSri = { error?: string; ok?: boolean; mensaje?: string };
export type EstadoRevisarSri = { error?: string; ok?: boolean; mensaje?: string };
export type ResultadoComprobanteSri = { error?: string };

class ErrorNegocio extends Error {}

function revalidar(empresaId: number) {
  revalidatePath(`/empresa/${empresaId}/comprobantes-sri`);
  revalidatePath(`/empresa/${empresaId}/firma-electronica`);
  revalidatePath(`/empresa/${empresaId}/dashboard`);
  revalidatePath(`/empresa/${empresaId}/ventas`);
  revalidatePath(`/empresa/${empresaId}/compras`);
  revalidatePath(`/empresa/${empresaId}/contabilidad/libros-diarios`);
  revalidatePath(`/empresa/${empresaId}/contabilidad/generador-diarios`);
  revalidatePath(`/empresa/${empresaId}/contabilidad/retenciones`);
  revalidatePath(`/empresa/${empresaId}/informes/retenciones-ventas`);
  revalidatePath(`/empresa/${empresaId}/informes/retenciones-compras`);
}

const redondear2 = (n: number) => Math.round(n * 100) / 100;

function tipoIdSchema() {
  return z.preprocess(
    (v) => (v === undefined || v === null || v === "" ? 0 : v),
    z.coerce
      .number({ error: "Selecciona un tipo de retención válido." })
      .int("Selecciona un tipo de retención válido.")
      .min(0, "Selecciona un tipo de retención válido."),
  );
}

function montoOpcional() {
  return z.preprocess(
    (v) => (v === undefined || v === null || v === "" ? 0 : v),
    z.coerce
      .number({ error: "Ingresa un monto válido." })
      .finite("Ingresa un monto válido.")
      .min(0, "El monto no puede ser negativo."),
  );
}

const casilla = z.preprocess(
  (v) => v === "on" || v === "true" || v === true || v === 1 || v === "1",
  z.boolean(),
);

const sustentoSchema = z
  .string()
  .trim()
  .max(200, "El sustento tributario es demasiado largo (máximo 200 caracteres).")
  .optional()
  .default("")
  .transform((v) => normalizarSustento(v))
  .refine(
    (v) => !v || esSustentoCatalogo(v),
    "Selecciona un sustento tributario del catálogo.",
  );

const procesarSchema = z.object({
  comprobanteId: z.coerce.number().int().positive(),
  retRentaTipoId: tipoIdSchema(),
  retRenta: montoOpcional(),
  retIvaTipoId: tipoIdSchema(),
  retIva: montoOpcional(),
  formaPago: z.enum(["CREDITO", "CAJA", "BANCO"]).default("CREDITO"),
  tipoIngreso: z.enum(["BIENES", "SERVICIOS"]).default("BIENES"),
  sustento: sustentoSchema,
  deducible: casilla,
});

const revisarSchema = z.object({
  comprobanteId: z.coerce.number().int().positive(),
  modo: z.enum(["guardar", "contabilizar"]).default("guardar"),
  terceroId: z.coerce
    .number({ error: "Selecciona el proveedor o cliente." })
    .int()
    .positive("Selecciona el proveedor o cliente."),
  formaPago: z.enum(["CREDITO", "CAJA", "BANCO"]).default("CREDITO"),
  tipoIngreso: z.enum(["BIENES", "SERVICIOS"]).default("BIENES"),
  sustento: sustentoSchema,
  deducible: casilla,
  subtotal: z.coerce
    .number({ error: "Ingresa un subtotal válido." })
    .finite("Ingresa un subtotal válido.")
    .gt(0, "El subtotal debe ser mayor a 0."),
  iva: montoOpcional(),
  retRentaTipoId: tipoIdSchema(),
  retRenta: montoOpcional(),
  retIvaTipoId: tipoIdSchema(),
  retIva: montoOpcional(),
});

function tipoIdentificacionPorRuc(ruc: string) {
  const limpio = ruc.replace(/\D/g, "");
  if (limpio === "9999999999999") return "CONSUMIDOR_FINAL";
  if (limpio.length === 13) return "RUC";
  if (limpio.length === 10) return "CEDULA";
  return "PASAPORTE";
}

function tipoCompraDesdeSri(tipo: string) {
  switch (tipo) {
    case "NOTA_CREDITO":
      return "NOTA_CREDITO";
    case "NOTA_DEBITO":
      return "NOTA_DEBITO";
    case "LIQUIDACION_COMPRA":
      return "LIQUIDACION_COMPRA";
    case "NOTA_VENTA":
      return "NOTA_VENTA";
    default:
      return "FACTURA";
  }
}

function tipoVentaDesdeSri(tipo: string) {
  switch (tipo) {
    case "NOTA_CREDITO":
      return "NOTA_CREDITO";
    case "NOTA_DEBITO":
      return "NOTA_DEBITO";
    case "NOTA_VENTA":
      return "NOTA_VENTA";
    default:
      return "FACTURA";
  }
}

/**
 * Importa comprobantes desde archivos XML/CSV del SRI (o XML pegado). Clasifica
 * cada comprobante como RECIBIDO/EMITIDO según el RUC de la empresa, omite
 * duplicados (misma clave de acceso o mismo emisor+número+tipo+dirección) y
 * reporta errores por archivo/fila sin descartar los válidos.
 */
export async function importarComprobantesAction(
  empresaId: number,
  _prev: EstadoImportacionSri,
  formData: FormData,
): Promise<EstadoImportacionSri> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return {
      error: "Tu usuario es de solo lectura y no puede importar comprobantes.",
    };
  }

  const archivos = formData
    .getAll("archivos")
    .filter(
      (x): x is File =>
        typeof x === "object" &&
        x !== null &&
        "arrayBuffer" in x &&
        (x as File).size > 0,
    );
  const xmlPegado = String(formData.get("xmlPegado") ?? "").trim();

  if (archivos.length === 0 && !xmlPegado) {
    return { error: "Selecciona al menos un archivo XML/CSV o pega un XML." };
  }

  const pendientes: { data: ComprobanteSriImportado; origen: string }[] = [];
  const errores: string[] = [];

  const agregar = (r: ResultadoParseoSri, origen: string) => {
    if (r.ok) pendientes.push({ data: r.data, origen });
    else errores.push(`${origen}: ${r.error}`);
  };

  for (const archivo of archivos) {
    const nombre = archivo.name || "archivo";
    if (archivo.size > 2_000_000) {
      errores.push(`${nombre}: supera el tamaño máximo de 2 MB.`);
      continue;
    }
    const ext = nombre.toLowerCase().split(".").pop() ?? "";
    if (!["xml", "csv", "txt"].includes(ext)) {
      errores.push(
        `${nombre}: formato no soportado (solo .xml, .csv o .txt).`,
      );
      continue;
    }
    const texto = (await archivo.text()).replace(/^\uFEFF/, "");
    // Detectar por contenido: el SRI a veces entrega el reporte tabular con
    // extensión .xml, y también puede venir un XML renombrado como .txt.
    if (texto.trimStart().startsWith("<")) {
      agregar(parsearXmlSri(texto), nombre);
    } else {
      const resultados = parsearCsvSri(texto);
      resultados.forEach((r, i) =>
        agregar(r, resultados.length > 1 ? `${nombre} [${i + 1}]` : nombre),
      );
    }
  }
  if (xmlPegado) agregar(parsearXmlSri(xmlPegado), "XML pegado");

  const rucEmpresa = ctx.empresa.identificacion.replace(/\D/g, "");
  let importados = 0;
  let omitidos = 0;

  for (const { data, origen } of pendientes) {
    const rucEmisor = normalizarRucContraEmpresa(data.rucEmisor, rucEmpresa);
    const rucReceptor = normalizarRucContraEmpresa(data.rucReceptor, rucEmpresa);

    let direccion: "RECIBIDO" | "EMITIDO";
    if (rucEmisor === rucEmpresa && rucReceptor !== rucEmpresa) {
      direccion = "EMITIDO";
    } else if (rucReceptor === rucEmpresa && rucEmisor !== rucEmpresa) {
      direccion = "RECIBIDO";
    } else if (rucEmisor === rucEmpresa && rucReceptor === rucEmpresa) {
      errores.push(
        `${origen}: el RUC del emisor y del receptor son el mismo (${rucEmpresa}); no se puede clasificar como recibido o emitido.`,
      );
      continue;
    } else {
      errores.push(
        `${origen}: el comprobante ${data.numero} no pertenece a ${ctx.empresa.razonSocial} (RUC ${rucEmpresa}). ` +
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
          ? ctx.empresa.razonSocial
          : rucEmisor;
    const nombreReceptor = data.razonSocialReceptor.trim();
    const razonSocialReceptor =
      nombreReceptor && !/^\d+$/.test(nombreReceptor)
        ? nombreReceptor
        : direccion === "RECIBIDO"
          ? ctx.empresa.razonSocial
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

  if (importados > 0 || omitidos > 0) revalidar(empresaId);
  return { ok: true, importados, omitidos, errores };
}

/**
 * Avanza un comprobante de RECIBIDO a PROCESADO: identifica y vincula (o crea)
 * el proveedor/cliente por RUC, crea la Compra o Venta en estado PENDIENTE con
 * las retenciones elegidas (R2) y deja el vínculo listo para contabilizar.
 * Las guías de remisión y comprobantes de retención solo se archivan como
 * procesados (no generan Compra/Venta).
 */
export async function procesarComprobanteAction(
  empresaId: number,
  _prev: EstadoProcesarSri,
  formData: FormData,
): Promise<EstadoProcesarSri> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return {
      error: "Tu usuario es de solo lectura y no puede procesar comprobantes.",
    };
  }

  const parsed = procesarSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Revisa los datos del comprobante.",
    };
  }
  const d = parsed.data;

  const comp = await prisma.comprobanteSri.findFirst({
    where: { id: d.comprobanteId, empresaId },
  });
  if (!comp) return { error: "El comprobante no existe en esta empresa." };
  if (comp.fase !== "RECIBIDO") {
    return {
      error: `El comprobante ${comp.numero} ya está en fase ${faseComprobanteLabel(comp.fase)}.`,
    };
  }
  if (comp.estadoSri === "ANULADO") {
    return { error: "Un comprobante anulado no se puede procesar." };
  }
  if (comp.estadoSri !== "AUTORIZADO") {
    return { error: "Solo se pueden procesar comprobantes autorizados por el SRI." };
  }

  const destino = destinoContable(comp.direccion, comp.tipo);
  if (!destino) {
    await prisma.comprobanteSri.update({
      where: { id: comp.id },
      data: { fase: "PROCESADO" },
    });
    revalidar(empresaId);
    return {
      ok: true,
      mensaje: `Comprobante ${comp.numero} clasificado como ${tipoComprobanteSriLabel(comp.tipo)}. Este tipo no genera compra/venta ni asiento contable.`,
    };
  }

  const base = redondear2(Number(comp.baseImponible));
  const iva = redondear2(Number(comp.iva));
  const total = redondear2(Number(comp.total));

  if (base <= 0) {
    return {
      error: `El comprobante ${comp.numero} no tiene base imponible; no se puede crear la ${destino === "COMPRA" ? "compra" : "venta"}.`,
    };
  }
  const totalEsperado = redondear2(base + iva);
  if (Math.abs(total - totalEsperado) > 0.01) {
    return {
      error: `El total del comprobante (${money(total)}) no coincide con base + IVA (${money(totalEsperado)}). No se puede procesar automáticamente (revisa descuentos, ICE o propina).`,
    };
  }

  const rRenta = await resolverTipoRetencion(
    empresaId,
    d.retRentaTipoId,
    "RENTA",
    comp.fechaEmision,
  );
  if (rRenta.error) return { error: rRenta.error };
  const rIva = await resolverTipoRetencion(
    empresaId,
    d.retIvaTipoId,
    "IVA",
    comp.fechaEmision,
  );
  if (rIva.error) return { error: rIva.error };

  const retRenta = redondear2(d.retRenta);
  const retIva = redondear2(d.retIva);
  if (retRenta + retIva > total) {
    return { error: "Las retenciones no pueden superar el total del comprobante." };
  }

  const observacion = `Comprobante SRI ${comp.claveAcceso}`.slice(0, 300);

  try {
    await prisma.$transaction(async (tx) => {
      const actual = await tx.comprobanteSri.findFirst({
        where: { id: comp.id, empresaId },
      });
      if (!actual) throw new ErrorNegocio("El comprobante ya no existe.");
      if (actual.fase !== "RECIBIDO") {
        throw new ErrorNegocio("El comprobante ya fue procesado.");
      }

      if (destino === "COMPRA") {
        const existente = await tx.compra.findUnique({
          where: {
            empresaId_numeroComprobante: {
              empresaId,
              numeroComprobante: actual.numero,
            },
          },
          include: { comprobanteSri: { select: { id: true } } },
        });
        let compraId: number;
        let creo = false;
        if (existente) {
          if (
            existente.comprobanteSri &&
            existente.comprobanteSri.id !== actual.id
          ) {
            throw new ErrorNegocio(
              `Ya existe una compra con el número ${actual.numero} vinculada a otro comprobante SRI.`,
            );
          }
          compraId = existente.id;
        } else {
          const rucProveedor =
            actual.direccion === "RECIBIDO"
              ? actual.rucEmisor
              : actual.rucReceptor;
          const nombreProveedor =
            (actual.direccion === "RECIBIDO"
              ? actual.razonSocialEmisor
              : actual.razonSocialReceptor) || rucProveedor;
          let proveedor = await tx.proveedor.findUnique({
            where: {
              empresaId_identificacion: {
                empresaId,
                identificacion: rucProveedor,
              },
            },
          });
          if (!proveedor) {
            proveedor = await tx.proveedor.create({
              data: {
                empresaId,
                tipoIdentificacion: tipoIdentificacionPorRuc(rucProveedor),
                identificacion: rucProveedor,
                razonSocial: nombreProveedor,
                sustento: SUSTENTO_TRIBUTARIO_DEFECTO,
                deducible: true,
              },
            });
          }
          const nueva = await tx.compra.create({
            data: {
              empresaId,
              proveedorId: proveedor.id,
              numeroComprobante: actual.numero,
              tipoComprobante: tipoCompraDesdeSri(actual.tipo),
              formaPago: d.formaPago,
              sustento: d.sustento || SUSTENTO_TRIBUTARIO_DEFECTO,
              fecha: actual.fechaEmision,
              subtotal: base,
              iva,
              total,
              retRenta,
              retIva,
              retRentaTipoId: rRenta.tipo?.id ?? null,
              retRentaPct: rRenta.tipo?.porcentaje ?? null,
              retIvaTipoId: rIva.tipo?.id ?? null,
              retIvaPct: rIva.tipo?.porcentaje ?? null,
              deducible: d.deducible,
              estado: "PENDIENTE",
              observacion,
            },
            select: { id: true },
          });
          compraId = nueva.id;
          creo = true;
        }
        await tx.comprobanteSri.update({
          where: { id: actual.id },
          data: { fase: "PROCESADO", compraId, ventaId: null, creoDocumento: creo },
        });
      } else {
        const existente = await tx.venta.findUnique({
          where: {
            empresaId_numeroComprobante: {
              empresaId,
              numeroComprobante: actual.numero,
            },
          },
          include: { comprobanteSri: { select: { id: true } } },
        });
        let ventaId: number;
        let creo = false;
        if (existente) {
          if (
            existente.comprobanteSri &&
            existente.comprobanteSri.id !== actual.id
          ) {
            throw new ErrorNegocio(
              `Ya existe una venta con el número ${actual.numero} vinculada a otro comprobante SRI.`,
            );
          }
          ventaId = existente.id;
        } else {
          const rucCliente =
            actual.direccion === "EMITIDO"
              ? actual.rucReceptor
              : actual.rucEmisor;
          const nombreCliente =
            (actual.direccion === "EMITIDO"
              ? actual.razonSocialReceptor
              : actual.razonSocialEmisor) || rucCliente;
          let cliente = await tx.cliente.findUnique({
            where: {
              empresaId_identificacion: {
                empresaId,
                identificacion: rucCliente,
              },
            },
          });
          if (!cliente) {
            cliente = await tx.cliente.create({
              data: {
                empresaId,
                tipoIdentificacion: tipoIdentificacionPorRuc(rucCliente),
                identificacion: rucCliente,
                razonSocial: nombreCliente,
              },
            });
          }
          const nueva = await tx.venta.create({
            data: {
              empresaId,
              clienteId: cliente.id,
              numeroComprobante: actual.numero,
              tipoComprobante: tipoVentaDesdeSri(actual.tipo),
              tipoIngreso: d.tipoIngreso,
              formaPago: d.formaPago,
              fecha: actual.fechaEmision,
              subtotal: base,
              iva,
              total,
              retRenta,
              retIva,
              retRentaTipoId: rRenta.tipo?.id ?? null,
              retRentaPct: rRenta.tipo?.porcentaje ?? null,
              retIvaTipoId: rIva.tipo?.id ?? null,
              retIvaPct: rIva.tipo?.porcentaje ?? null,
              estado: "PENDIENTE",
              observacion,
            },
            select: { id: true },
          });
          ventaId = nueva.id;
          creo = true;
        }
        await tx.comprobanteSri.update({
          where: { id: actual.id },
          data: { fase: "PROCESADO", ventaId, compraId: null, creoDocumento: creo },
        });
      }
    });
  } catch (e) {
    if (e instanceof ErrorNegocio) return { error: e.message };
    console.error("procesarComprobanteAction", e);
    return { error: "No se pudo procesar el comprobante. Intenta nuevamente." };
  }

  revalidar(empresaId);
  return {
    ok: true,
    mensaje: `Comprobante ${comp.numero} procesado.`,
  };
}

/**
 * Revisa y ajusta el borrador de Compra/Venta vinculada a un comprobante en
 * fase PROCESADO (tercero, montos, retenciones R2, forma de pago, sustento,
 * deducible o tipo de ingreso) y, según `modo`:
 *  - «guardar»: guarda los ajustes y deja el comprobante en PROCESADO.
 *  - «contabilizar»: guarda los ajustes y contabiliza en la misma transacción
 *    (estado CONTABILIZADA + asiento + fase CONTABILIZADO; rollback total si
 *    el asiento falla). Los datos del comprobante SRI original no cambian.
 */
export async function revisarComprobanteAction(
  empresaId: number,
  _prev: EstadoRevisarSri,
  formData: FormData,
): Promise<EstadoRevisarSri> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return {
      error: "Tu usuario es de solo lectura y no puede modificar comprobantes.",
    };
  }

  const parsed = revisarSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Revisa los datos del comprobante.",
    };
  }
  const d = parsed.data;

  const comp = await prisma.comprobanteSri.findFirst({
    where: { id: d.comprobanteId, empresaId },
    include: { compra: true, venta: true },
  });
  if (!comp) return { error: "El comprobante no existe en esta empresa." };
  if (comp.fase === "RECIBIDO") {
    return { error: "Primero debes procesar el comprobante antes de ajustarlo." };
  }
  if (comp.fase === "CONTABILIZADO") {
    return {
      error: "El comprobante ya está contabilizado y no se puede ajustar.",
    };
  }
  if (comp.estadoSri === "ANULADO") {
    return { error: "Un comprobante anulado no se puede ajustar." };
  }
  if (comp.estadoSri !== "AUTORIZADO") {
    return { error: "Solo se pueden ajustar comprobantes autorizados por el SRI." };
  }

  const esCompra = Boolean(comp.compra);
  const doc = comp.compra ?? comp.venta;
  if (!doc) {
    return {
      error:
        "El comprobante no tiene una compra o venta vinculada que se pueda ajustar.",
    };
  }
  if (doc.estado !== "PENDIENTE") {
    return {
      error:
        "El documento vinculado ya no está pendiente; no se puede ajustar desde la bandeja.",
    };
  }

  if (esCompra) {
    const proveedor = await prisma.proveedor.findFirst({
      where: { id: d.terceroId, empresaId },
      select: { id: true },
    });
    if (!proveedor) {
      return { error: "El proveedor seleccionado no pertenece a esta empresa." };
    }
  } else {
    const cliente = await prisma.cliente.findFirst({
      where: { id: d.terceroId, empresaId },
      select: { id: true },
    });
    if (!cliente) {
      return { error: "El cliente seleccionado no pertenece a esta empresa." };
    }
  }

  const rRenta = await resolverTipoRetencion(
    empresaId,
    d.retRentaTipoId,
    "RENTA",
    comp.fechaEmision,
  );
  if (rRenta.error) return { error: rRenta.error };
  const rIva = await resolverTipoRetencion(
    empresaId,
    d.retIvaTipoId,
    "IVA",
    comp.fechaEmision,
  );
  if (rIva.error) return { error: rIva.error };

  const subtotal = redondear2(d.subtotal);
  const iva = redondear2(d.iva);
  const total = redondear2(subtotal + iva);
  const retRenta = redondear2(d.retRenta);
  const retIva = redondear2(d.retIva);
  if (retRenta + retIva > total) {
    return { error: "Las retenciones no pueden superar el total del comprobante." };
  }

  const contabilizar = d.modo === "contabilizar";
  const datosBase = {
    subtotal,
    iva,
    total,
    retRenta,
    retRentaTipoId: rRenta.tipo?.id ?? null,
    retRentaPct: rRenta.tipo?.porcentaje ?? null,
    retIva,
    retIvaTipoId: rIva.tipo?.id ?? null,
    retIvaPct: rIva.tipo?.porcentaje ?? null,
    formaPago: d.formaPago,
    estado: contabilizar
      ? ("CONTABILIZADA" as const)
      : ("PENDIENTE" as const),
  };

  try {
    await prisma.$transaction(async (tx) => {
      const actual = await tx.comprobanteSri.findFirst({
        where: { id: comp.id, empresaId },
        include: {
          compra: { select: { id: true, estado: true } },
          venta: { select: { id: true, estado: true } },
        },
      });
      if (!actual) throw new ErrorNegocio("El comprobante ya no existe.");
      if (actual.fase !== "PROCESADO") {
        throw new ErrorNegocio("El comprobante ya no está en fase Procesado.");
      }

      if (esCompra) {
        if (!actual.compraId || !actual.compra) {
          throw new ErrorNegocio("La compra vinculada ya no existe.");
        }
        if (actual.compra.estado !== "PENDIENTE") {
          throw new ErrorNegocio(
            "La compra vinculada ya no está pendiente; no se puede ajustar.",
          );
        }
        await tx.compra.update({
          where: { id: actual.compraId },
          data: {
            ...datosBase,
            proveedorId: d.terceroId,
            sustento: d.sustento || SUSTENTO_TRIBUTARIO_DEFECTO,
            deducible: d.deducible,
          },
        });
        if (contabilizar) {
          const r = await generarAsientoCompra(empresaId, actual.compraId, tx);
          if (!r.ok) throw new ErrorNegocio(r.error);
        }
      } else {
        if (!actual.ventaId || !actual.venta) {
          throw new ErrorNegocio("La venta vinculada ya no existe.");
        }
        if (actual.venta.estado !== "PENDIENTE") {
          throw new ErrorNegocio(
            "La venta vinculada ya no está pendiente; no se puede ajustar.",
          );
        }
        await tx.venta.update({
          where: { id: actual.ventaId },
          data: {
            ...datosBase,
            clienteId: d.terceroId,
            tipoIngreso: d.tipoIngreso,
          },
        });
        if (contabilizar) {
          const r = await generarAsientoVenta(empresaId, actual.ventaId, tx);
          if (!r.ok) throw new ErrorNegocio(r.error);
        }
      }

      if (contabilizar) {
        await tx.comprobanteSri.update({
          where: { id: comp.id },
          data: { fase: "CONTABILIZADO" },
        });
      }
    });
  } catch (e) {
    const prefijo = contabilizar
      ? "No se pudo contabilizar el comprobante"
      : "No se pudo guardar el ajuste del comprobante";
    if (e instanceof ErrorNegocio) return { error: `${prefijo}: ${e.message}` };
    console.error("revisarComprobanteAction", e);
    return { error: `${prefijo}. Intenta nuevamente.` };
  }

  revalidar(empresaId);
  return {
    ok: true,
    mensaje: contabilizar ? "Comprobante contabilizado." : "Ajustes guardados.",
  };
}

/**
 * Avanza un comprobante de PROCESADO a CONTABILIZADO: contabiliza la
 * Compra/Venta vinculada (estado CONTABILIZADA + asiento en la misma
 * transacción). Si el asiento falla se revierte todo y el comprobante queda
 * procesado. Queda bloqueado (no se puede volver atrás ni anular).
 */
export async function contabilizarComprobanteAction(
  empresaId: number,
  comprobanteId: number,
): Promise<ResultadoComprobanteSri> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede contabilizar comprobantes." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const c = await tx.comprobanteSri.findFirst({
        where: { id: comprobanteId, empresaId },
      });
      if (!c) throw new ErrorNegocio("El comprobante no existe en esta empresa.");
      if (c.fase === "CONTABILIZADO") {
        throw new ErrorNegocio("El comprobante ya está contabilizado.");
      }
      if (c.fase !== "PROCESADO") {
        throw new ErrorNegocio(
          "Primero debes procesar el comprobante antes de contabilizarlo.",
        );
      }
      if (c.estadoSri === "ANULADO") {
        throw new ErrorNegocio("Un comprobante anulado no se puede contabilizar.");
      }
      if (c.estadoSri !== "AUTORIZADO") {
        throw new ErrorNegocio(
          "Solo se pueden contabilizar comprobantes autorizados por el SRI.",
        );
      }

      if (c.compraId) {
        const compra = await tx.compra.findFirst({
          where: { id: c.compraId, empresaId },
          select: { id: true, estado: true },
        });
        if (!compra) throw new ErrorNegocio("La compra vinculada ya no existe.");
        if (compra.estado === "ANULADA") {
          throw new ErrorNegocio("La compra vinculada está anulada.");
        }
        if (compra.estado !== "CONTABILIZADA") {
          await tx.compra.update({
            where: { id: compra.id },
            data: { estado: "CONTABILIZADA" },
          });
        }
        const r = await generarAsientoCompra(empresaId, compra.id, tx);
        if (!r.ok) throw new ErrorNegocio(r.error);
      } else if (c.ventaId) {
        const venta = await tx.venta.findFirst({
          where: { id: c.ventaId, empresaId },
          select: { id: true, estado: true },
        });
        if (!venta) throw new ErrorNegocio("La venta vinculada ya no existe.");
        if (venta.estado === "ANULADA") {
          throw new ErrorNegocio("La venta vinculada está anulada.");
        }
        if (venta.estado !== "CONTABILIZADA") {
          await tx.venta.update({
            where: { id: venta.id },
            data: { estado: "CONTABILIZADA" },
          });
        }
        const r = await generarAsientoVenta(empresaId, venta.id, tx);
        if (!r.ok) throw new ErrorNegocio(r.error);
      } else {
        throw new ErrorNegocio(
          "Este comprobante no tiene una compra o venta vinculada; no genera asiento contable.",
        );
      }

      await tx.comprobanteSri.update({
        where: { id: c.id },
        data: { fase: "CONTABILIZADO" },
      });
    });
  } catch (e) {
    if (e instanceof ErrorNegocio) {
      return { error: `No se pudo contabilizar el comprobante: ${e.message}` };
    }
    console.error("contabilizarComprobanteAction", e);
    return { error: "No se pudo contabilizar el comprobante. Intenta nuevamente." };
  }

  revalidar(empresaId);
  return {};
}

/**
 * Devuelve un comprobante PROCESADO a RECIBIDO: si la Compra/Venta vinculada
 * está Pendiente, la elimina (si la creó el procesamiento) o la desvincula (si
 * ya existía). No permitido si ya está contabilizado.
 */
export async function volverARecibidoAction(
  empresaId: number,
  comprobanteId: number,
): Promise<ResultadoComprobanteSri> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede modificar comprobantes." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const c = await tx.comprobanteSri.findFirst({
        where: { id: comprobanteId, empresaId },
        include: { compra: { select: { id: true, estado: true } }, venta: { select: { id: true, estado: true } } },
      });
      if (!c) throw new ErrorNegocio("El comprobante no existe en esta empresa.");
      if (c.fase === "CONTABILIZADO") {
        throw new ErrorNegocio(
          "El comprobante ya está contabilizado y queda bloqueado.",
        );
      }
      if (c.fase !== "PROCESADO") {
        throw new ErrorNegocio("El comprobante ya está en fase Recibido.");
      }

      if (c.compraId) {
        if (c.compra && c.compra.estado !== "PENDIENTE") {
          throw new ErrorNegocio(
            "La compra vinculada ya no está pendiente; no se puede desvincular desde la bandeja.",
          );
        }
        await eliminarAsientosDeOrigen(tx, empresaId, "COMPRA", c.compraId);
        if (c.creoDocumento && c.compra) {
          await tx.compra.delete({ where: { id: c.compra.id } });
        }
      }
      if (c.ventaId) {
        if (c.venta && c.venta.estado !== "PENDIENTE") {
          throw new ErrorNegocio(
            "La venta vinculada ya no está pendiente; no se puede desvincular desde la bandeja.",
          );
        }
        await eliminarAsientosDeOrigen(tx, empresaId, "VENTA", c.ventaId);
        if (c.creoDocumento && c.venta) {
          await tx.venta.delete({ where: { id: c.venta.id } });
        }
      }

      await tx.comprobanteSri.update({
        where: { id: c.id },
        data: {
          fase: "RECIBIDO",
          compraId: null,
          ventaId: null,
          creoDocumento: false,
        },
      });
    });
  } catch (e) {
    if (e instanceof ErrorNegocio) return { error: e.message };
    console.error("volverARecibidoAction", e);
    return { error: "No se pudo devolver el comprobante a Recibido. Intenta nuevamente." };
  }

  revalidar(empresaId);
  return {};
}

/**
 * Marca un comprobante como ANULADO (si aún no está contabilizado). Si estaba
 * procesado con una Compra/Venta PENDIENTE, la desvincula/elimina y lo devuelve
 * a RECIBIDO: un anulado no se procesa ni contabiliza.
 */
export async function anularComprobanteAction(
  empresaId: number,
  comprobanteId: number,
): Promise<ResultadoComprobanteSri> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede anular comprobantes." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const c = await tx.comprobanteSri.findFirst({
        where: { id: comprobanteId, empresaId },
        include: { compra: { select: { id: true, estado: true } }, venta: { select: { id: true, estado: true } } },
      });
      if (!c) throw new ErrorNegocio("El comprobante no existe en esta empresa.");
      if (c.fase === "CONTABILIZADO") {
        throw new ErrorNegocio(
          "No se puede anular un comprobante ya contabilizado.",
        );
      }
      if (c.estadoSri === "ANULADO") {
        throw new ErrorNegocio("El comprobante ya está anulado.");
      }

      if (c.compraId) {
        if (c.compra && c.compra.estado !== "PENDIENTE") {
          throw new ErrorNegocio(
            "La compra vinculada ya no está pendiente; no se puede anular desde la bandeja.",
          );
        }
        await eliminarAsientosDeOrigen(tx, empresaId, "COMPRA", c.compraId);
        if (c.creoDocumento && c.compra) {
          await tx.compra.delete({ where: { id: c.compra.id } });
        }
      }
      if (c.ventaId) {
        if (c.venta && c.venta.estado !== "PENDIENTE") {
          throw new ErrorNegocio(
            "La venta vinculada ya no está pendiente; no se puede anular desde la bandeja.",
          );
        }
        await eliminarAsientosDeOrigen(tx, empresaId, "VENTA", c.ventaId);
        if (c.creoDocumento && c.venta) {
          await tx.venta.delete({ where: { id: c.venta.id } });
        }
      }

      await tx.comprobanteSri.update({
        where: { id: c.id },
        data: {
          estadoSri: "ANULADO",
          fase: "RECIBIDO",
          compraId: null,
          ventaId: null,
          creoDocumento: false,
        },
      });
    });
  } catch (e) {
    if (e instanceof ErrorNegocio) return { error: e.message };
    console.error("anularComprobanteAction", e);
    return { error: "No se pudo anular el comprobante. Intenta nuevamente." };
  }

  revalidar(empresaId);
  return {};
}

/** Reactiva un comprobante ANULADO en fase RECIBIDO (lo vuelve AUTORIZADO). */
export async function reactivarComprobanteAction(
  empresaId: number,
  comprobanteId: number,
): Promise<ResultadoComprobanteSri> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede modificar comprobantes." };
  }

  const c = await prisma.comprobanteSri.findFirst({
    where: { id: comprobanteId, empresaId },
    select: { id: true, fase: true, estadoSri: true },
  });
  if (!c) return { error: "El comprobante no existe en esta empresa." };
  if (c.estadoSri !== "ANULADO") {
    return { error: "El comprobante no está anulado." };
  }
  if (c.fase !== "RECIBIDO") {
    return { error: "Solo se puede reactivar un comprobante en fase Recibido." };
  }

  await prisma.comprobanteSri.update({
    where: { id: c.id },
    data: { estadoSri: "AUTORIZADO" },
  });
  revalidar(empresaId);
  return {};
}

/** Elimina un comprobante solo si está en fase RECIBIDO y sin documento vinculado. */
export async function eliminarComprobanteSriAction(
  empresaId: number,
  comprobanteId: number,
): Promise<ResultadoComprobanteSri> {
  const ctx = await requireEmpresa(String(empresaId));
  if (ctx.empresa.plan !== "CONTABILIDAD") {
    return { error: "Este módulo requiere el plan Contabilidad." };
  }
  if (!ctx.esContador) {
    return { error: "Tu usuario es de solo lectura y no puede eliminar comprobantes." };
  }

  const c = await prisma.comprobanteSri.findFirst({
    where: { id: comprobanteId, empresaId },
    select: { id: true, fase: true, compraId: true, ventaId: true },
  });
  if (!c) return { error: "El comprobante no existe en esta empresa." };
  if (c.fase !== "RECIBIDO") {
    return {
      error:
        "Solo se pueden eliminar comprobantes en fase Recibido. Si ya fue procesado, vuelve a Recibido primero.",
    };
  }
  if (c.compraId || c.ventaId) {
    return { error: "El comprobante tiene un documento contable vinculado." };
  }

  await prisma.comprobanteSri.delete({ where: { id: c.id } });
  revalidar(empresaId);
  return {};
}
