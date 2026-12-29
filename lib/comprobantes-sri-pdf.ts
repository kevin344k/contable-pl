import "server-only";

import PDFDocument from "pdfkit";
import {
  Ambiente,
  TipoEmision,
  TipoIdentificacion,
  type ConfiguracionEmisor,
  type DatosFactura,
  type DetalleFactura,
  type FormaPago,
  type TotalImpuesto,
} from "@betalyx/facturacion-ec";
import { generarRideFactura } from "@betalyx/facturacion-ec/ride";
import { prisma } from "@/lib/prisma";
import { aNumero, fechaCorta, money } from "@/lib/format";
import {
  estadoSriLabel,
  tipoComprobanteSriLabel,
} from "@/lib/comprobantes-sri";

const W = 595.28;
const MARGEN = 40;
const ANCHO = W - MARGEN * 2;
const NAVY = "#012257";
const BLUE = "#005ACE";
const GRAY = "#5a6475";
const LINE = "#dce3ee";
const LIGHT = "#f2f6fb";

type XmlDatos = {
  dirMatriz?: string;
  dirEstablecimiento?: string;
  direccionComprador?: string;
  obligadoContabilidad: boolean;
  contribuyenteEspecial?: string;
  agenteRetencion?: string;
  detalles: DetalleFactura[];
  pagos: FormaPago[];
  infoAdicional: { nombre: string; valor: string }[];
};

function decodificar(valor: string) {
  return valor
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .trim();
}

function limpiarXml(xml: string) {
  return xml
    .replace(/^\uFEFF/, "")
    .replace(/<\?xml[\s\S]*?\?>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(\/?)[A-Za-z0-9_.-]+:/g, "<$1");
}

function tag(xml: string, nombre: string): string | undefined {
  const m = new RegExp(
    `<${nombre}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${nombre}>`,
    "i",
  ).exec(xml);
  return m ? decodificar(m[1]) : undefined;
}

function aNumeroXml(raw: string | undefined) {
  if (!raw) return 0;
  const n = Number(raw.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

function extraerXml(xml: string | null): XmlDatos {
  if (!xml) {
    return {
      obligadoContabilidad: false,
      detalles: [],
      pagos: [],
      infoAdicional: [],
    };
  }
  const limpio = limpiarXml(xml);
  const detalles: DetalleFactura[] = [];

  for (const m of limpio.matchAll(
    /<detalle(?:\s[^>]*)?>([\s\S]*?)<\/detalle>/gi,
  )) {
    const bloque = m[1];
    const impuestos: DetalleFactura["impuestos"] = [];
    for (const im of bloque.matchAll(
      /<impuesto(?:\s[^>]*)?>([\s\S]*?)<\/impuesto>/gi,
    )) {
      const b = im[1];
      const codigo = tag(b, "codigo") ?? "2";
      const codigoPorcentaje = tag(b, "codigoPorcentaje") ?? "0";
      const tarifa = aNumeroXml(tag(b, "tarifa"));
      const baseImponible = aNumeroXml(tag(b, "baseImponible"));
      const valor = aNumeroXml(tag(b, "valor"));
      impuestos.push({
        codigo,
        codigoPorcentaje,
        tarifa,
        baseImponible,
        valor,
      });
    }
    const descripcion = tag(bloque, "descripcion") ?? "";
    const cantidad = aNumeroXml(tag(bloque, "cantidad")) || 1;
    const precioUnitario = aNumeroXml(tag(bloque, "precioUnitario"));
    const descuento = aNumeroXml(tag(bloque, "descuento"));
    const precioTotalSinImpuesto =
      aNumeroXml(tag(bloque, "precioTotalSinImpuesto")) ||
      Math.max(0, cantidad * precioUnitario - descuento);
    detalles.push({
      codigoPrincipal: tag(bloque, "codigoPrincipal") || "S/N",
      codigoAuxiliar: tag(bloque, "codigoAuxiliar") || undefined,
      descripcion: descripcion || "Bienes y/o servicios",
      cantidad,
      precioUnitario,
      descuento,
      precioTotalSinImpuesto,
      impuestos,
    });
  }

  const pagos: FormaPago[] = [];
  for (const m of limpio.matchAll(
    /<pago(?:\s[^>]*)?>([\s\S]*?)<\/pago>/gi,
  )) {
    const bloque = m[1];
    const formaPago = tag(bloque, "formaPago") || "NO INFORMADO";
    const total = aNumeroXml(tag(bloque, "total"));
    const plazo = aNumeroXml(tag(bloque, "plazo"));
    const unidadRaw = (tag(bloque, "unidadTiempo") ?? "").toLowerCase();
    const unidadTiempo =
      unidadRaw === "meses" || unidadRaw === "anios" || unidadRaw === "dias"
        ? unidadRaw
        : undefined;
    pagos.push({
      formaPago,
      total,
      plazo: plazo > 0 ? plazo : undefined,
      unidadTiempo,
    });
  }

  const infoAdicional: { nombre: string; valor: string }[] = [];
  for (const m of limpio.matchAll(
    /<campoAdicional([^>]*)>([\s\S]*?)<\/campoAdicional>/gi,
  )) {
    const nombre =
      /nombre\s*=\s*["']([^"']+)["']/i.exec(m[1])?.[1] ?? "Campo adicional";
    const valor = decodificar(m[2]);
    if (valor) infoAdicional.push({ nombre, valor });
  }

  const obligado = (tag(limpio, "obligadoContabilidad") ?? "").toUpperCase();
  const especial = tag(limpio, "contribuyenteEspecial");
  const agente = tag(limpio, "agenteRetencion");

  return {
    dirMatriz: tag(limpio, "dirMatriz") || undefined,
    dirEstablecimiento: tag(limpio, "dirEstablecimiento") || undefined,
    direccionComprador: tag(limpio, "direccionComprador") || undefined,
    obligadoContabilidad: obligado === "SI",
    contribuyenteEspecial:
      especial && especial.toUpperCase() !== "NO" ? especial : undefined,
    agenteRetencion:
      agente && agente.toUpperCase() === "SI" ? agente : undefined,
    detalles,
    pagos,
    infoAdicional: infoAdicional.slice(0, 14),
  };
}

function tipoIdentificacionComprador(identificacion: string) {
  const limpio = identificacion.replace(/\D/g, "");
  if (limpio === "9999999999999") {
    return TipoIdentificacion.VENTA_CONSUMIDOR_FINAL;
  }
  if (limpio.length === 13) return TipoIdentificacion.RUC;
  if (limpio.length === 10) return TipoIdentificacion.CEDULA;
  return TipoIdentificacion.PASAPORTE;
}

function ivaDesdeTotales(base: number, iva: number) {
  if (iva <= 0) return { codigoPorcentaje: "0", tarifa: 0 };
  const tasa = base > 0 ? (iva / base) * 100 : 15;
  const opciones = [
    { codigoPorcentaje: "4", tarifa: 15 },
    { codigoPorcentaje: "5", tarifa: 5 },
  ];
  return opciones.reduce((mejor, opcion) =>
    Math.abs(opcion.tarifa - tasa) < Math.abs(mejor.tarifa - tasa)
      ? opcion
      : mejor,
  );
}

function construirDatosFactura(
  c: {
    fechaEmision: Date;
    numero: string;
    rucEmisor: string;
    razonSocialEmisor: string;
    rucReceptor: string;
    razonSocialReceptor: string;
    baseImponible: unknown;
    iva: unknown;
    total: unknown;
    claveAcceso: string;
  },
  xml: XmlDatos,
): DatosFactura {
  const base = aNumero(c.baseImponible);
  const iva = aNumero(c.iva);
  const total = aNumero(c.total);
  const infoIva = ivaDesdeTotales(base, iva);
  const totalImpuesto: TotalImpuesto = {
    codigo: "2",
    codigoPorcentaje: infoIva.codigoPorcentaje,
    baseImponible: base,
    tarifa: infoIva.tarifa,
    valor: iva,
  };

  const detalles: DetalleFactura[] =
    xml.detalles.length > 0
      ? xml.detalles
      : [
          {
            codigoPrincipal: "S/N",
            descripcion: "Bienes y/o servicios según comprobante electrónico SRI",
            cantidad: 1,
            precioUnitario: base,
            descuento: 0,
            precioTotalSinImpuesto: base,
            impuestos: [
              {
                codigo: "2",
                codigoPorcentaje: infoIva.codigoPorcentaje,
                tarifa: infoIva.tarifa,
                baseImponible: base,
                valor: iva,
              },
            ],
          },
        ];

  return {
    fechaEmision: c.fechaEmision,
    tipoIdentificacionComprador: tipoIdentificacionComprador(c.rucReceptor),
    identificacionComprador: c.rucReceptor,
    razonSocialComprador: c.razonSocialReceptor,
    direccionComprador: xml.direccionComprador,
    totalSinImpuestos: base,
    totalDescuento: 0,
    totalConImpuestos: [totalImpuesto],
    propina: 0,
    importeTotal: total,
    moneda: "DOLAR",
    pagos:
      xml.pagos.length > 0
        ? xml.pagos
        : [{ formaPago: "NO INFORMADO", total }],
    detalles,
    infoAdicional: xml.infoAdicional.length > 0 ? xml.infoAdicional : undefined,
  };
}

function configuracionEmisorDesdeComprobante(
  c: {
    numero: string;
    rucEmisor: string;
    razonSocialEmisor: string;
    claveAcceso: string;
  },
  xml: XmlDatos,
): ConfiguracionEmisor {
  const [estab, ptoEmi] = c.numero.split("-");
  const clave = c.claveAcceso.trim();
  const ambiente =
    clave.length === 49 && clave[23] === "1"
      ? Ambiente.PRUEBAS
      : Ambiente.PRODUCCION;
  const tipoEmision =
    clave.length === 49 && clave[39] === "2"
      ? TipoEmision.CONTINGENCIA
      : TipoEmision.NORMAL;
  const direccionMatriz = xml.dirMatriz || "S/N";
  return {
    ruc: c.rucEmisor,
    razonSocial: c.razonSocialEmisor,
    direccionMatriz,
    direccionEstablecimiento:
      xml.dirEstablecimiento || xml.dirMatriz || direccionMatriz,
    codigoEstablecimiento: estab || "001",
    puntoEmision: ptoEmi || "001",
    obligadoContabilidad: xml.obligadoContabilidad,
    contribuyenteEspecial: xml.contribuyenteEspecial,
    agenteRetencion: xml.agenteRetencion,
    ambiente,
    tipoEmision,
  };
}

function generarPdfResumen(
  c: {
    tipo: string;
    numero: string;
    claveAcceso: string;
    fechaEmision: Date;
    rucEmisor: string;
    razonSocialEmisor: string;
    rucReceptor: string;
    razonSocialReceptor: string;
    estadoSri: string;
    baseImponible: unknown;
    iva: unknown;
    total: unknown;
    documentoRelacionado: string | null;
  },
  xml: XmlDatos,
): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: MARGEN });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const terminado = new Promise<Buffer>((resolve) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });

  const titulo = tipoComprobanteSriLabel(c.tipo).toUpperCase();
  doc.rect(0, 0, W, 8).fill(BLUE);
  doc.font("Helvetica-Bold").fontSize(15).fillColor(NAVY);
  doc.text(titulo, MARGEN, 28, { lineBreak: false });
  doc.font("Helvetica").fontSize(8).fillColor(GRAY);
  doc.text("Representación gráfica del comprobante electrónico", MARGEN, 49, {
    width: ANCHO,
    lineBreak: false,
  });

  doc.roundedRect(MARGEN, 72, 315, 78, 6).fill(LIGHT);
  doc.font("Helvetica-Bold").fontSize(7).fillColor(GRAY);
  doc.text("EMISOR", MARGEN + 10, 82, { lineBreak: false });
  doc.font("Helvetica-Bold").fontSize(10).fillColor(NAVY);
  doc.text(c.razonSocialEmisor, MARGEN + 10, 95, { width: 295 });
  doc.font("Helvetica").fontSize(8.5).fillColor(GRAY);
  doc.text(`RUC: ${c.rucEmisor}`, MARGEN + 10, 112, { lineBreak: false });
  if (xml.dirMatriz) {
    doc.text(`Dirección: ${xml.dirMatriz}`, MARGEN + 10, 127, {
      width: 295,
    });
  }

  doc.roundedRect(367, 72, 188, 78, 6).fill(LIGHT);
  doc.font("Helvetica-Bold").fontSize(7).fillColor(GRAY);
  doc.text("COMPROBANTE", 377, 82, { lineBreak: false });
  doc.font("Helvetica-Bold").fontSize(9.5).fillColor(NAVY);
  doc.text(`N.º ${c.numero}`, 377, 95, { width: 170 });
  doc.font("Helvetica").fontSize(8).fillColor(GRAY);
  doc.text(`Fecha emisión: ${fechaCorta(c.fechaEmision)}`, 377, 112, {
    lineBreak: false,
  });
  doc.text(`Estado SRI: ${estadoSriLabel(c.estadoSri)}`, 377, 127, {
    lineBreak: false,
  });

  doc.roundedRect(MARGEN, 160, ANCHO, 64, 6).fill(LIGHT);
  doc.font("Helvetica-Bold").fontSize(7).fillColor(GRAY);
  doc.text("RECEPTOR", MARGEN + 10, 170, { lineBreak: false });
  doc.font("Helvetica-Bold").fontSize(10).fillColor(NAVY);
  doc.text(c.razonSocialReceptor, MARGEN + 10, 183, { width: ANCHO - 20 });
  doc.font("Helvetica").fontSize(8.5).fillColor(GRAY);
  doc.text(`Identificación: ${c.rucReceptor}`, MARGEN + 10, 200, {
    lineBreak: false,
  });
  if (c.documentoRelacionado) {
    doc.text(`Documento relacionado: ${c.documentoRelacionado}`, MARGEN + 10, 212, {
      lineBreak: false,
    });
  }

  let y = 242;
  doc.rect(MARGEN, y, ANCHO, 22).fill(NAVY);
  doc.font("Helvetica-Bold").fontSize(8).fillColor("#ffffff");
  doc.text("DESCRIPCIÓN", MARGEN + 8, y + 7, { width: 245, lineBreak: false });
  doc.text("BASE", 305, y + 7, { width: 75, align: "right", lineBreak: false });
  doc.text("IVA", 385, y + 7, { width: 75, align: "right", lineBreak: false });
  doc.text("TOTAL", 465, y + 7, { width: 83, align: "right", lineBreak: false });
  y += 22;

  const filas =
    xml.detalles.length > 0
      ? xml.detalles.map((d) => ({
          descripcion: d.descripcion,
          base: d.precioTotalSinImpuesto,
          total:
            d.precioTotalSinImpuesto +
            d.impuestos.reduce((s, i) => s + i.valor, 0),
        }))
      : [
          {
            descripcion:
              "Bienes y/o servicios según comprobante electrónico SRI",
            base: aNumero(c.baseImponible),
            total: aNumero(c.total),
          },
        ];

  for (const fila of filas) {
    doc.font("Helvetica").fontSize(8.5);
    const alto = Math.max(
      22,
      doc.heightOfString(fila.descripcion, { width: 245 }) + 10,
    );
    if (y + alto > 735) {
      doc.addPage();
      y = 48;
    }
    doc.fillColor(NAVY).text(fila.descripcion, MARGEN + 8, y + 6, {
      width: 245,
    });
    doc.fillColor(GRAY);
    doc.text(money(fila.base), 305, y + 6, {
      width: 75,
      align: "right",
      lineBreak: false,
    });
    doc.text("—", 385, y + 6, {
      width: 75,
      align: "right",
      lineBreak: false,
    });
    doc.fillColor(NAVY).text(money(fila.total), 465, y + 6, {
      width: 83,
      align: "right",
      lineBreak: false,
    });
    doc
      .moveTo(MARGEN, y + alto)
      .lineTo(MARGEN + ANCHO, y + alto)
      .strokeColor(LINE)
      .lineWidth(0.5)
      .stroke();
    y += alto;
  }

  y += 14;
  const totales = [
    ["Base imponible", money(aNumero(c.baseImponible))],
    ["IVA", money(aNumero(c.iva))],
    ["Total", money(aNumero(c.total))],
  ];
  totales.forEach(([label, valor], i) => {
    const esTotal = i === totales.length - 1;
    if (esTotal) {
      doc.roundedRect(340, y, 215, 23, 4).fill("#e8f1fb");
    }
    doc
      .font(esTotal ? "Helvetica-Bold" : "Helvetica")
      .fontSize(esTotal ? 9.5 : 8.5)
      .fillColor(NAVY)
      .text(label, 350, y + 6, { lineBreak: false });
    doc.text(valor, 445, y + 6, {
      width: 100,
      align: "right",
      lineBreak: false,
    });
    y += 24;
  });

  y += 10;
  doc.roundedRect(MARGEN, y, ANCHO, 42, 5).fill(LIGHT);
  doc.font("Helvetica-Bold").fontSize(7).fillColor(GRAY);
  doc.text("CLAVE DE ACCESO / N.º DE AUTORIZACIÓN", MARGEN + 10, y + 8, {
    lineBreak: false,
  });
  doc.font("Courier").fontSize(7.5).fillColor(NAVY);
  doc.text(c.claveAcceso, MARGEN + 10, y + 21, { width: ANCHO - 20 });

  doc.font("Helvetica").fontSize(7).fillColor(GRAY);
  doc.text(
    "Documento generado desde EasyContab con los datos importados del SRI.",
    MARGEN,
    790,
    { width: ANCHO, align: "center", lineBreak: false },
  );

  doc.end();
  return terminado;
}

/**
 * Genera una representación PDF del comprobante importado. Para facturas con
 * clave de acceso válida usa el RIDE oficial de la librería SRI (con QR); para
 * el resto (o si falta detalle/clave) usa una representación gráfica equivalente.
 */
export async function generarPdfComprobanteSri(
  empresaId: number,
  comprobanteId: number,
): Promise<{ pdf: Buffer; numero: string }> {
  const [c, empresa] = await Promise.all([
    prisma.comprobanteSri.findFirst({
      where: { id: comprobanteId, empresaId },
    }),
    prisma.empresa.findUnique({
      where: { id: empresaId },
      select: { razonSocial: true, identificacion: true },
    }),
  ]);
  if (!c || !empresa) throw new Error("Comprobante no encontrado.");

  const nombreGuardado = c.razonSocialReceptor.trim();
  const esIdentificacion =
    !nombreGuardado || /^\d+$/.test(nombreGuardado);
  const nombreReceptor =
    esIdentificacion &&
    c.rucReceptor.replace(/\D/g, "") ===
      empresa.identificacion.replace(/\D/g, "")
      ? empresa.razonSocial
      : nombreGuardado || c.rucReceptor;
  const comprobante = { ...c, razonSocialReceptor: nombreReceptor };

  const xml = extraerXml(comprobante.xml);
  const clave = comprobante.claveAcceso.replace(/\s+/g, "");

  if (comprobante.tipo === "FACTURA" && /^\d{49}$/.test(clave)) {
    try {
      const emisor = configuracionEmisorDesdeComprobante(comprobante, xml);
      const factura = construirDatosFactura(comprobante, xml);
      const pdf = await generarRideFactura({
        emisor,
        factura,
        claveAcceso: clave,
        marca: {
          colorPrimario: "#012257",
          colorSecundario: "#eef2f7",
        },
      });
      return { pdf: Buffer.from(pdf), numero: comprobante.numero };
    } catch (error) {
      console.error("generarPdfComprobanteSri · RIDE factura", error);
    }
  }

  return {
    pdf: await generarPdfResumen(comprobante, xml),
    numero: comprobante.numero,
  };
}
