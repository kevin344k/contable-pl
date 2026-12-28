import "server-only";

import { prisma } from "@/lib/prisma";
import { fechaInput } from "@/lib/format";
import { redondear2 } from "@/lib/retenciones";
import { vencimientoParaPeriodo } from "@/lib/sri";
import {
  FORMULARIO_104,
  parsePeriodo,
  type Casillero,
  type ResumenDeclaracion104,
} from "@/lib/declaraciones-sri";

export type DocumentoDeclaracion = {
  id: number;
  fecha: Date;
  numero: string;
  tercero: string;
  base: number;
  iva: number;
  retIva: number;
  estado: string;
  categoria?: string;
};

export type CalculoDeclaracion104 = {
  casilleros: Casillero[];
  resumen: ResumenDeclaracion104;
  documentos: {
    ventas: DocumentoDeclaracion[];
    compras: DocumentoDeclaracion[];
    gastos: DocumentoDeclaracion[];
  };
};

function sumar<T>(filas: T[], selector: (fila: T) => number) {
  let total = 0;
  for (const fila of filas) total += selector(fila);
  return redondear2(total);
}

/**
 * Calcula el borrador preliminar del Formulario 104 (IVA) de un período
 * mensual a partir de ventas, compras y gastos registrados en la empresa.
 *
 * Criterios de la fase 1:
 * - Se excluyen documentos con estado ANULADA (y gastos anulados).
 * - Ventas: base gravada cuando el IVA del documento es mayor a 0; el resto se
 *   muestra como tarifa 0 %. El IVA generado es la suma del IVA de ventas.
 * - Compras y gastos: su IVA registrado se toma como crédito tributario.
 * - Retenciones de IVA: las sufridas en ventas restan y las practicadas en
 *   compras suman al resultado (retenciones netas = sufridas − practicadas).
 */
export async function calcularFormulario104(
  empresaId: number,
  periodo: string,
  ruc: string,
): Promise<CalculoDeclaracion104 | null> {
  const p = parsePeriodo(periodo);
  if (!p) return null;

  const inicio = new Date(p.anio, p.mes - 1, 1);
  const fin = new Date(p.anio, p.mes, 1);

  const [ventas, compras, gastos] = await Promise.all([
    prisma.venta.findMany({
      where: {
        empresaId,
        fecha: { gte: inicio, lt: fin },
        estado: { not: "ANULADA" },
      },
      select: {
        id: true,
        fecha: true,
        numeroComprobante: true,
        subtotal: true,
        iva: true,
        retIva: true,
        estado: true,
        cliente: { select: { razonSocial: true } },
      },
      orderBy: [{ fecha: "asc" }, { id: "asc" }],
    }),
    prisma.compra.findMany({
      where: {
        empresaId,
        fecha: { gte: inicio, lt: fin },
        estado: { not: "ANULADA" },
      },
      select: {
        id: true,
        fecha: true,
        numeroComprobante: true,
        subtotal: true,
        iva: true,
        retIva: true,
        estado: true,
        proveedor: { select: { razonSocial: true } },
      },
      orderBy: [{ fecha: "asc" }, { id: "asc" }],
    }),
    prisma.gasto.findMany({
      where: {
        empresaId,
        fecha: { gte: inicio, lt: fin },
        estado: { not: "ANULADA" },
      },
      select: {
        id: true,
        fecha: true,
        concepto: true,
        categoria: true,
        subtotal: true,
        iva: true,
        estado: true,
      },
      orderBy: [{ fecha: "asc" }, { id: "asc" }],
    }),
  ]);

  const ventasDoc: DocumentoDeclaracion[] = ventas.map((v) => ({
    id: v.id,
    fecha: v.fecha,
    numero: v.numeroComprobante,
    tercero: v.cliente?.razonSocial ?? "Consumidor final",
    base: Number(v.subtotal),
    iva: Number(v.iva),
    retIva: Number(v.retIva),
    estado: v.estado,
  }));

  const comprasDoc: DocumentoDeclaracion[] = compras.map((c) => ({
    id: c.id,
    fecha: c.fecha,
    numero: c.numeroComprobante,
    tercero: c.proveedor?.razonSocial ?? "Sin proveedor",
    base: Number(c.subtotal),
    iva: Number(c.iva),
    retIva: Number(c.retIva),
    estado: c.estado,
  }));

  const gastosDoc: DocumentoDeclaracion[] = gastos.map((g) => ({
    id: g.id,
    fecha: g.fecha,
    numero: g.categoria,
    tercero: g.concepto,
    base: Number(g.subtotal),
    iva: Number(g.iva),
    retIva: 0,
    estado: g.estado,
    categoria: g.categoria,
  }));

  const ventasGravadas = ventasDoc.filter((d) => d.iva > 0);
  const ventasTarifa0 = ventasDoc.filter((d) => d.iva <= 0);
  const comprasGravadas = comprasDoc.filter((d) => d.iva > 0);
  const comprasTarifa0 = comprasDoc.filter((d) => d.iva <= 0);
  const gastosGravados = gastosDoc.filter((d) => d.iva > 0);
  const gastosTarifa0 = gastosDoc.filter((d) => d.iva <= 0);

  const ventasBaseGravada = sumar(ventasGravadas, (d) => d.base);
  const ventasBaseTarifa0 = sumar(ventasTarifa0, (d) => d.base);
  const ivaGenerado = sumar(ventasDoc, (d) => d.iva);
  const retIvaSufrida = sumar(ventasDoc, (d) => d.retIva);

  const comprasBaseGravada = sumar(comprasGravadas, (d) => d.base);
  const comprasBaseTarifa0 = sumar(comprasTarifa0, (d) => d.base);
  const ivaCompras = sumar(comprasDoc, (d) => d.iva);
  const retIvaPracticada = sumar(comprasDoc, (d) => d.retIva);

  const gastosBaseGravada = sumar(gastosGravados, (d) => d.base);
  const gastosBaseTarifa0 = sumar(gastosTarifa0, (d) => d.base);
  const ivaGastos = sumar(gastosDoc, (d) => d.iva);

  const baseVentas = redondear2(ventasBaseGravada + ventasBaseTarifa0);
  const baseCompras = redondear2(
    comprasBaseGravada + comprasBaseTarifa0 + gastosBaseGravada + gastosBaseTarifa0,
  );
  const ivaCredito = redondear2(ivaCompras + ivaGastos);
  const retencionesNetas = redondear2(retIvaSufrida - retIvaPracticada);
  const resultado = redondear2(
    ivaGenerado - ivaCredito - retIvaSufrida + retIvaPracticada,
  );
  const valorAPagar = resultado > 0 ? resultado : 0;
  const creditoTributario = resultado < 0 ? redondear2(Math.abs(resultado)) : 0;

  const casilleros: Casillero[] = [
    // Ventas
    {
      seccion: "VENTAS",
      etiqueta: "Ventas locales gravadas (IVA 15 %)",
      base: ventasBaseGravada,
      valor: ivaGenerado,
    },
    {
      seccion: "VENTAS",
      etiqueta: "Ventas locales tarifa 0 %",
      base: ventasBaseTarifa0,
      valor: 0,
    },
    {
      seccion: "VENTAS",
      etiqueta: "Subtotal ventas",
      base: baseVentas,
      valor: ivaGenerado,
      operacion: "total",
    },
    // Compras y gastos
    {
      seccion: "COMPRAS",
      etiqueta: "Compras locales gravadas (IVA 15 %)",
      base: comprasBaseGravada,
      valor: ivaCompras,
    },
    {
      seccion: "COMPRAS",
      etiqueta: "Compras locales tarifa 0 %",
      base: comprasBaseTarifa0,
      valor: 0,
    },
    {
      seccion: "COMPRAS",
      etiqueta: "Gastos con IVA",
      base: gastosBaseGravada,
      valor: ivaGastos,
    },
    {
      seccion: "COMPRAS",
      etiqueta: "Gastos sin IVA (tarifa 0 %)",
      base: gastosBaseTarifa0,
      valor: 0,
    },
    {
      seccion: "COMPRAS",
      etiqueta: "Subtotal IVA crédito (compras y gastos)",
      base: baseCompras,
      valor: ivaCredito,
      operacion: "total",
    },
    // Retenciones
    {
      seccion: "RETENCIONES",
      etiqueta: "Retenciones de IVA que le efectuaron (ventas)",
      base: null,
      valor: retIvaSufrida,
      operacion: "resta",
    },
    {
      seccion: "RETENCIONES",
      etiqueta: "Retenciones de IVA practicadas en compras",
      base: null,
      valor: retIvaPracticada,
      operacion: "suma",
    },
    // Liquidación
    {
      seccion: "RESULTADO",
      etiqueta: "IVA generado en ventas",
      base: null,
      valor: ivaGenerado,
      operacion: "suma",
    },
    {
      seccion: "RESULTADO",
      etiqueta: "IVA crédito en compras y gastos",
      base: null,
      valor: ivaCredito,
      operacion: "resta",
    },
    {
      seccion: "RESULTADO",
      etiqueta: "Retenciones de IVA que le efectuaron",
      base: null,
      valor: retIvaSufrida,
      operacion: "resta",
    },
    {
      seccion: "RESULTADO",
      etiqueta: "Retenciones de IVA practicadas",
      base: null,
      valor: retIvaPracticada,
      operacion: "suma",
    },
    {
      seccion: "RESULTADO",
      etiqueta: resultado >= 0 ? "IVA a pagar" : "Crédito tributario a favor",
      base: null,
      valor: Math.abs(resultado),
      operacion: "total",
    },
  ];

  const vencimiento = vencimientoParaPeriodo(ruc, p.anio, p.mes);

  const resumen: ResumenDeclaracion104 = {
    formulario: "104",
    periodo,
    anio: p.anio,
    mes: p.mes,
    vencimiento: fechaInput(vencimiento.vence),
    ventas: {
      documentos: ventasDoc.length,
      baseGravada: ventasBaseGravada,
      baseTarifa0: ventasBaseTarifa0,
      ivaGenerado,
      retIvaSufrida,
    },
    compras: {
      documentos: comprasDoc.length,
      baseGravada: comprasBaseGravada,
      baseTarifa0: comprasBaseTarifa0,
      ivaCredito: ivaCompras,
      retIvaPracticada,
    },
    gastos: {
      documentos: gastosDoc.length,
      baseGravada: gastosBaseGravada,
      baseTarifa0: gastosBaseTarifa0,
      ivaCredito: ivaGastos,
    },
    totales: {
      baseVentas,
      baseCompras,
      ivaGenerado,
      ivaCredito,
      retIvaSufrida,
      retIvaPracticada,
      retencionesNetas,
      resultado,
      valorAPagar,
      creditoTributario,
    },
  };

  return {
    casilleros,
    resumen,
    documentos: {
      ventas: ventasDoc,
      compras: comprasDoc,
      gastos: gastosDoc,
    },
  };
}

export { FORMULARIO_104 };
