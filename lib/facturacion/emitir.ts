import "server-only";

import { Prisma, type EstadoFacturaElectronica } from "@prisma/client";
import {
  crearCliente,
  EstadoSri,
  TipoIdentificacion,
  mapearErrorLocal,
  mensajeAmigableSri,
  verificarCertificado,
  type DatosFactura,
  type ResultadoEmision,
} from "@betalyx/facturacion-ec";
import { prisma } from "@/lib/prisma";
import { descifrarSecreto } from "@/lib/cifrado-secretos";
import {
  identificacionCertificadoCoincide,
  rucDeCertificado,
} from "@/lib/certificado-identificacion";
import {
  calcularTotalesFactura,
  type LineaFacturaEntrada,
} from "@/lib/facturacion/calculos";
import {
  configuracionEmisor,
  tipoIdentificacionSri,
  type EmpresaParaFacturar,
} from "@/lib/facturacion/emisor";

export class ErrorFacturacion extends Error {}

export type EntradaEmisionFactura = {
  empresaId: number;
  usuarioId: number;
  clienteId: number | null;
  fechaEmision: Date;
  formaPago: string;
  propina: number;
  lineas: LineaFacturaEntrada[];
  direccionComprador?: string;
  correoComprador?: string;
};

export type ResultadoEmisionFactura =
  | {
      ok: true;
      facturaId: number;
      numeroComprobante: string;
      estado: EstadoFacturaElectronica;
      claveAcceso: string;
      mensaje: string;
    }
  | {
      ok: false;
      facturaId?: number;
      numeroComprobante?: string;
      estado?: EstadoFacturaElectronica;
      error: string;
    };

function mapearEstado(estado: EstadoSri): EstadoFacturaElectronica {
  switch (estado) {
    case EstadoSri.PENDIENTE:
      return "PENDIENTE";
    case EstadoSri.RECIBIDA:
      return "RECIBIDA";
    case EstadoSri.DEVUELTA:
      return "DEVUELTA";
    case EstadoSri.AUTORIZADO:
      return "AUTORIZADO";
    case EstadoSri.NO_AUTORIZADO:
      return "NO_AUTORIZADO";
    case EstadoSri.EN_PROCESO:
      return "EN_PROCESO";
    default:
      return "ERROR";
  }
}

function fechaAutorizacionDate(valor: string | undefined): Date | null {
  if (!valor) return null;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function emitirFacturaElectronica(
  entrada: EntradaEmisionFactura,
): Promise<ResultadoEmisionFactura> {
  const empresa = await prisma.empresa.findUnique({
    where: { id: entrada.empresaId },
    select: {
      id: true,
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
      plan: true,
      certificado: {
        select: {
          archivoCifrado: true,
          claveCifrada: true,
          validoHasta: true,
          identificacion: true,
          titular: true,
        },
      },
    },
  });
  if (!empresa) throw new ErrorFacturacion("La empresa no existe.");
  if (!empresa.certificado) {
    throw new ErrorFacturacion(
      "Primero sube el certificado de firma electrónica (.p12) en Firma y acceso SRI.",
    );
  }
  if (
    empresa.certificado.validoHasta &&
    empresa.certificado.validoHasta.getTime() < Date.now()
  ) {
    throw new ErrorFacturacion(
      "El certificado de firma electrónica está vencido. Sube un certificado vigente.",
    );
  }
  if (
    !identificacionCertificadoCoincide(
      empresa.certificado.identificacion,
      empresa.identificacion,
    )
  ) {
    const rucCert = rucDeCertificado(empresa.certificado.identificacion);
    const titular = empresa.certificado.titular
      ? ` (${empresa.certificado.titular})`
      : "";
    throw new ErrorFacturacion(
      `El certificado de firma electrónica no corresponde al RUC de la empresa. El SRI exige que el RUC del certificado coincida con el RUC del emisor: empresa ${empresa.identificacion}; certificado ${rucCert ?? "desconocido"}${titular}. Sube un certificado emitido a nombre de la empresa o emite desde la empresa cuyo RUC coincide con el certificado.`,
    );
  }

  let p12Buffer: Buffer;
  let p12Clave: string;
  try {
    p12Buffer = Buffer.from(
      descifrarSecreto(empresa.certificado.archivoCifrado),
      "base64",
    );
    p12Clave = descifrarSecreto(empresa.certificado.claveCifrada);
  } catch {
    throw new ErrorFacturacion(
      "No se pudo leer el certificado guardado. Vuelve a subirlo en Firma y acceso SRI.",
    );
  }

  const certificado = { buffer: p12Buffer, clave: p12Clave };
  const verificacion = verificarCertificado(certificado);
  if (!verificacion.valido) {
    throw new ErrorFacturacion(
      `El certificado no es válido para firmar: ${verificacion.error ?? "revisa su vigencia y contraseña."}`,
    );
  }

  const lineas = entrada.lineas
    .map((l) => ({ ...l, descripcion: l.descripcion.trim() }))
    .filter((l) => l.descripcion.length > 0);
  if (lineas.length === 0) {
    throw new ErrorFacturacion("Agrega al menos una línea de detalle a la factura.");
  }
  if (lineas.some((l) => !Number.isFinite(l.cantidad) || l.cantidad <= 0)) {
    throw new ErrorFacturacion("Todas las cantidades deben ser mayores a 0.");
  }
  if (
    lineas.some(
      (l) => !Number.isFinite(l.precioUnitario) || l.precioUnitario < 0,
    )
  ) {
    throw new ErrorFacturacion("Los precios unitarios no pueden ser negativos.");
  }
  const totales = calcularTotalesFactura(lineas, entrada.propina);
  if (totales.total <= 0) {
    throw new ErrorFacturacion("El total de la factura debe ser mayor a 0.");
  }

  const cliente = entrada.clienteId
    ? await prisma.cliente.findFirst({
        where: { id: entrada.clienteId, empresaId: entrada.empresaId },
        select: {
          id: true,
          tipoIdentificacion: true,
          identificacion: true,
          razonSocial: true,
          direccion: true,
          correo: true,
        },
      })
    : null;
  if (entrada.clienteId && !cliente) {
    throw new ErrorFacturacion("El cliente seleccionado no existe en esta empresa.");
  }

  const tipoId = cliente
    ? tipoIdentificacionSri(cliente.tipoIdentificacion)
    : tipoIdentificacionSri("CONSUMIDOR_FINAL");
  const identificacionComprador = cliente
    ? cliente.identificacion
    : "9999999999999";
  const razonSocialComprador = cliente
    ? cliente.razonSocial
    : "CONSUMIDOR FINAL";
  const direccionComprador =
    entrada.direccionComprador?.trim() || cliente?.direccion || undefined;
  const correoComprador =
    entrada.correoComprador?.trim() || cliente?.correo || undefined;

  const esConsumidorFinal =
    !cliente || tipoId === TipoIdentificacion.VENTA_CONSUMIDOR_FINAL;
  if (esConsumidorFinal && totales.total > 50) {
    throw new ErrorFacturacion(
      `El SRI no permite facturas a CONSUMIDOR FINAL por más de USD 50.00 (total actual: ${totales.total.toFixed(2)}). Selecciona un cliente con RUC o cédula, o divide la factura en comprobantes de hasta USD 50.00.`,
    );
  }

  const emisor = configuracionEmisor(empresa as EmpresaParaFacturar);
  const establecimiento = emisor.codigoEstablecimiento;
  const puntoEmision = emisor.puntoEmision;
  const ambiente = empresa.ambienteSri === "2" ? "2" : "1";

  let factura: {
    id: number;
    numeroComprobante: string;
    secuencial: string;
    fechaEmision: Date;
  };
  try {
    factura = await prisma.$transaction(async (tx) => {
      const secuencia = await tx.secuenciaSri.upsert({
        where: {
          empresaId_tipoComprobante_ambiente_establecimiento_puntoEmision: {
            empresaId: empresa.id,
            tipoComprobante: "01",
            ambiente,
            establecimiento,
            puntoEmision,
          },
        },
        create: {
          empresaId: empresa.id,
          tipoComprobante: "01",
          ambiente,
          establecimiento,
          puntoEmision,
          ultimoSecuencial: 1,
        },
        update: { ultimoSecuencial: { increment: 1 } },
      });
      const secuencial = String(secuencia.ultimoSecuencial).padStart(9, "0");
      const numeroComprobante = `${establecimiento}-${puntoEmision}-${secuencial}`;
      const creada = await tx.facturaElectronica.create({
        data: {
          empresaId: empresa.id,
          clienteId: cliente?.id ?? null,
          numeroComprobante,
          establecimiento,
          puntoEmision,
          secuencial,
          ambiente,
          fechaEmision: entrada.fechaEmision,
          tipoIdentificacionComprador: tipoId,
          identificacionComprador,
          razonSocialComprador,
          direccionComprador: direccionComprador || null,
          correoComprador: correoComprador || null,
          subtotal: totales.subtotal,
          descuento: totales.descuento,
          iva: totales.iva,
          propina: totales.propina,
          total: totales.total,
          formaPago: entrada.formaPago,
          estado: "BORRADOR",
          creadoPorId: entrada.usuarioId,
          detalles: {
            create: totales.lineas.map((l) => ({
              codigoPrincipal: l.codigoPrincipal,
              descripcion: l.descripcion,
              cantidad: l.cantidad,
              precioUnitario: l.precioUnitario,
              descuento: l.descuento,
              subtotal: l.subtotal,
              tarifaIva: l.tarifa,
              codigoPorcentajeIva: l.codigoPorcentajeIva,
              valorIva: l.valorIva,
              total: l.total,
            })),
          },
        },
        select: {
          id: true,
          numeroComprobante: true,
          secuencial: true,
          fechaEmision: true,
        },
      });
      return creada;
    });
  } catch (error) {
    console.error("emitirFacturaElectronica:crear", error);
    throw new ErrorFacturacion(
      "No se pudo reservar el secuencial de la factura. Intenta nuevamente.",
    );
  }

  const datosFactura: DatosFactura = {
    fechaEmision: factura.fechaEmision,
    tipoIdentificacionComprador: tipoId,
    identificacionComprador,
    razonSocialComprador,
    direccionComprador,
    correoComprador,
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
    pagos: [{ formaPago: entrada.formaPago, total: totales.total }],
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

  let resultado: ResultadoEmision;
  try {
    const clienteSri = crearCliente({
      emisor,
      certificado,
      timeoutMs: 25_000,
      maxIntentos: 3,
    });
    resultado = await clienteSri.emitirFactura(datosFactura, factura.secuencial);
  } catch (error) {
    const diagnostico = mapearErrorLocal(
      error instanceof Error ? error : new Error(String(error)),
    );
    const mensaje = mensajeAmigableSri("ERROR", [diagnostico]);
    await prisma.facturaElectronica
      .update({
        where: { id: factura.id },
        data: {
          estado: "ERROR",
          mensaje,
          diagnostico: diagnostico as unknown as Prisma.InputJsonValue,
        },
      })
      .catch(() => undefined);
    return {
      ok: false,
      facturaId: factura.id,
      numeroComprobante: factura.numeroComprobante,
      estado: "ERROR",
      error: mensaje,
    };
  }

  const estado = mapearEstado(resultado.estado);
  const detalleSri = resultado.mensajes
    .map((m) =>
      [
        m.identificador ? `[${m.identificador}]` : "",
        m.mensaje,
        m.informacionAdicional ? `— ${m.informacionAdicional}` : "",
      ]
        .filter(Boolean)
        .join(" "),
    )
    .filter(Boolean)
    .join(" | ");
  const mensaje = resultado.mensajeAmigable
    ? `${resultado.mensajeAmigable}${
        !resultado.exito && detalleSri ? ` Detalle del SRI: ${detalleSri}` : ""
      }`
    : detalleSri || "Sin respuesta del SRI.";

  try {
    await prisma.facturaElectronica.update({
      where: { id: factura.id },
      data: {
        estado,
        claveAcceso: resultado.claveAcceso || null,
        numeroAutorizacion: resultado.numeroAutorizacion ?? null,
        fechaAutorizacion: fechaAutorizacionDate(resultado.fechaAutorizacion),
        xmlFirmado: resultado.xmlFirmado ?? null,
        xmlAutorizado: resultado.xmlAutorizado ?? null,
        mensaje,
        diagnostico: resultado.diagnostico
          ? (resultado.diagnostico as unknown as Prisma.InputJsonValue)
          : undefined,
      },
    });
  } catch (error) {
    console.error("emitirFacturaElectronica:guardar-resultado", error);
  }

  if (resultado.exito && resultado.estado === EstadoSri.AUTORIZADO) {
    if (empresa.plan === "CONTABILIDAD") {
      await registrarEnContabilidad({
        empresaId: empresa.id,
        empresaIdentificacion: empresa.identificacion,
        empresaRazonSocial: empresa.razonSocial,
        facturaId: factura.id,
        clienteId: cliente?.id ?? null,
        numeroComprobante: factura.numeroComprobante,
        fechaEmision: factura.fechaEmision,
        identificacionComprador,
        razonSocialComprador,
        subtotal: totales.subtotal,
        iva: totales.iva,
        total: totales.total,
        claveAcceso: resultado.claveAcceso,
        xml: resultado.xmlAutorizado ?? resultado.xmlFirmado ?? null,
        formaPago: entrada.formaPago,
      }).catch((error) => {
        console.error("emitirFacturaElectronica:contabilidad", error);
      });
    }
    return {
      ok: true,
      facturaId: factura.id,
      numeroComprobante: factura.numeroComprobante,
      estado,
      claveAcceso: resultado.claveAcceso,
      mensaje,
    };
  }

  return {
    ok: false,
    facturaId: factura.id,
    numeroComprobante: factura.numeroComprobante,
    estado,
    error: mensaje,
  };
}

async function registrarEnContabilidad(datos: {
  empresaId: number;
  empresaIdentificacion: string;
  empresaRazonSocial: string;
  facturaId: number;
  clienteId: number | null;
  numeroComprobante: string;
  fechaEmision: Date;
  identificacionComprador: string;
  razonSocialComprador: string;
  subtotal: number;
  iva: number;
  total: number;
  claveAcceso: string;
  xml: string | null;
  formaPago: string;
}) {
  await prisma.$transaction(async (tx) => {
    const ventaExistente = await tx.venta.findUnique({
      where: {
        empresaId_numeroComprobante: {
          empresaId: datos.empresaId,
          numeroComprobante: datos.numeroComprobante,
        },
      },
      select: { id: true },
    });
    let ventaId = ventaExistente?.id;
    if (!ventaId) {
      const venta = await tx.venta.create({
        data: {
          empresaId: datos.empresaId,
          clienteId: datos.clienteId,
          numeroComprobante: datos.numeroComprobante,
          tipoComprobante: "FACTURA",
          formaPago: datos.formaPago === "01" ? "CAJA" : "CREDITO",
          fecha: datos.fechaEmision,
          subtotal: datos.subtotal,
          iva: datos.iva,
          total: datos.total,
          estado: "PENDIENTE",
          observacion: `Factura electrónica SRI ${datos.claveAcceso}`,
        },
        select: { id: true },
      });
      ventaId = venta.id;
    }

    const comprobanteExistente = await tx.comprobanteSri.findFirst({
      where: { empresaId: datos.empresaId, claveAcceso: datos.claveAcceso },
      select: { id: true },
    });
    if (!comprobanteExistente) {
      await tx.comprobanteSri.create({
        data: {
          empresaId: datos.empresaId,
          direccion: "EMITIDO",
          tipo: "FACTURA",
          claveAcceso: datos.claveAcceso,
          numero: datos.numeroComprobante,
          fechaEmision: datos.fechaEmision,
          rucEmisor: datos.empresaIdentificacion,
          razonSocialEmisor: datos.empresaRazonSocial,
          rucReceptor: datos.identificacionComprador,
          razonSocialReceptor: datos.razonSocialComprador,
          baseImponible: datos.subtotal,
          iva: datos.iva,
          total: datos.total,
          estadoSri: "AUTORIZADO",
          fase: "PROCESADO",
          xml: datos.xml,
          ventaId,
          creoDocumento: true,
        },
      });
    }
  });
}
