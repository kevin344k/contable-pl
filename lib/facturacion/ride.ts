import "server-only";

import { generarRideFactura } from "@betalyx/facturacion-ec/ride";
import type { DatosFactura } from "@betalyx/facturacion-ec";
import { prisma } from "@/lib/prisma";
import {
  calcularTotalesFactura,
  type LineaFacturaEntrada,
} from "@/lib/facturacion/calculos";
import {
  configuracionEmisor,
  tipoIdentificacionDesdeCodigo,
  type EmpresaParaFacturar,
} from "@/lib/facturacion/emisor";

export async function generarRideDeFactura(
  empresaId: number,
  facturaId: number,
): Promise<{ pdf: Buffer; numeroComprobante: string }> {
  const factura = await prisma.facturaElectronica.findFirst({
    where: { id: facturaId, empresaId },
    include: { detalles: { orderBy: { id: "asc" } } },
  });
  if (!factura) throw new Error("Factura no encontrada.");
  if (!factura.claveAcceso) {
    throw new Error("La factura aún no tiene clave de acceso del SRI.");
  }

  const empresa = await prisma.empresa.findUnique({
    where: { id: empresaId },
    select: {
      identificacion: true,
      razonSocial: true,
      nombreComercial: true,
      regimen: true,
      direccion: true,
      direccionEstablecimiento: true,
      establecimientoSri: true,
      puntoEmisionSri: true,
      ambienteSri: true,
      obligadoContabilidad: true,
      contribuyenteEspecial: true,
      agenteRetencion: true,
    },
  });
  if (!empresa) throw new Error("Empresa no encontrada.");

  const lineas: LineaFacturaEntrada[] = factura.detalles.map((d) => ({
    codigoPrincipal: d.codigoPrincipal,
    descripcion: d.descripcion,
    cantidad: Number(d.cantidad),
    precioUnitario: Number(d.precioUnitario),
    descuento: Number(d.descuento),
    codigoPorcentajeIva: d.codigoPorcentajeIva,
  }));
  const totales = calcularTotalesFactura(lineas, Number(factura.propina));

  const datosFactura: DatosFactura = {
    fechaEmision: factura.fechaEmision,
    tipoIdentificacionComprador: tipoIdentificacionDesdeCodigo(
      factura.tipoIdentificacionComprador,
    ),
    identificacionComprador: factura.identificacionComprador,
    razonSocialComprador: factura.razonSocialComprador,
    direccionComprador: factura.direccionComprador ?? undefined,
    correoComprador: factura.correoComprador ?? undefined,
    totalSinImpuestos: totales.subtotal,
    totalDescuento: totales.descuento,
    totalConImpuestos: totales.porTarifa.map((g) => ({
      codigo: "2",
      codigoPorcentaje: g.codigo,
      tarifa: g.tarifa,
      baseImponible: g.baseImponible,
      valor: g.valor,
    })),
    propina: totales.propina,
    importeTotal: totales.total,
    moneda: "DOLAR",
    pagos: [{ formaPago: factura.formaPago, total: totales.total }],
    detalles: totales.lineas.map((l) => ({
      codigoPrincipal: l.codigoPrincipal || "SERVICIO",
      descripcion: l.descripcion,
      cantidad: l.cantidad,
      precioUnitario: l.precioUnitario,
      descuento: l.descuento,
      precioTotalSinImpuesto: l.subtotal,
      impuestos: [
        {
          codigo: "2",
          codigoPorcentaje: l.codigoPorcentajeIva,
          tarifa: l.tarifa,
          baseImponible: l.subtotal,
          valor: l.valorIva,
        },
      ],
    })),
  };

  const pdf = await generarRideFactura({
    emisor: configuracionEmisor(empresa as EmpresaParaFacturar),
    factura: datosFactura,
    claveAcceso: factura.claveAcceso,
    fechaAutorizacion: factura.fechaAutorizacion?.toISOString(),
  });

  return {
    pdf: Buffer.from(pdf),
    numeroComprobante: factura.numeroComprobante,
  };
}
