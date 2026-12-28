import "server-only";

import PDFDocument from "pdfkit";
import {
  ESTADO_DECLARACION_LABEL,
  SECCION_CASILLERO_LABEL,
  TIPO_DECLARACION_LABEL,
  periodoLabel,
  resultadoDeclaracion,
  valorCasillero,
  type Casillero,
  type EstadoDeclaracionValor,
  type ResumenDeclaracion104,
  type SeccionCasillero,
  type TipoDeclaracionValor,
} from "@/lib/declaraciones-sri";
import { fechaCorta, money } from "@/lib/format";

const W = 595.28;
const MARGEN = 40;
const ANCHO = W - MARGEN * 2;
const NAVY = "#012257";
const BLUE = "#005ACE";
const TEAL = "#02A7B8";
const GRAY = "#5a6475";
const LINE = "#dce3ee";
const LIGHT = "#f2f6fb";

export type DatosPdfDeclaracion = {
  empresa: { razonSocial: string; identificacion: string };
  declaracion: {
    periodo: string;
    tipo: string;
    estado: string;
    numeroDeclaracion: string | null;
    fechaPresentacion: Date | null;
    observacion: string | null;
    casilleros: Casillero[];
    resumen: ResumenDeclaracion104;
    createdAt: Date;
  };
};

function fechaLarga(valor: string) {
  const [anio, mes, dia] = valor.split("-");
  return dia && mes && anio ? `${dia}/${mes}/${anio}` : valor;
}

/**
 * Genera el PDF del Formulario 104 guardado (borrador o presentada) con el
 * resumen de casilleros y la nota de que es un documento de trabajo.
 */
export function generarPdfDeclaracion104({
  empresa,
  declaracion,
}: DatosPdfDeclaracion): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: MARGEN });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const terminado = new Promise<Buffer>((resolve) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });

  const tipoLabel =
    TIPO_DECLARACION_LABEL[declaracion.tipo as TipoDeclaracionValor] ??
    declaracion.tipo;
  const estadoLabel =
    ESTADO_DECLARACION_LABEL[declaracion.estado as EstadoDeclaracionValor] ??
    declaracion.estado;
  const resumen = declaracion.resumen;
  const resultado = resultadoDeclaracion(resumen.totales);

  const pieDePagina = () => {
    doc
      .font("Helvetica")
      .fontSize(7)
      .fillColor(GRAY)
      .text(
        "EasyContab · Documento generado desde Declaraciones SRI",
        MARGEN,
        790,
        { width: ANCHO, lineBreak: false },
      );
    doc.text(
      `Formulario 104 · ${periodoLabel(declaracion.periodo)}`,
      MARGEN,
      790,
      { width: ANCHO, align: "right", lineBreak: false },
    );
  };
  doc.on("pageAdded", pieDePagina);

  const cabeceraTabla = (y: number) => {
    doc.rect(MARGEN, y, ANCHO, 22).fill(NAVY);
    doc.font("Helvetica-Bold").fontSize(8).fillColor("#ffffff");
    doc.text("CONCEPTO", MARGEN + 8, y + 7, { width: 280, lineBreak: false });
    doc.text("BASE IMPONIBLE", 335, y + 7, {
      width: 95,
      align: "right",
      lineBreak: false,
    });
    doc.text("VALOR", 440, y + 7, {
      width: 107,
      align: "right",
      lineBreak: false,
    });
    return y + 22;
  };

  // Cabecera
  doc.rect(0, 0, W, 7).fill(BLUE);
  doc.font("Helvetica-Bold").fontSize(16).fillColor(BLUE);
  doc.text("EasyContab", MARGEN, 28, { lineBreak: false });
  doc.font("Helvetica").fontSize(8.5).fillColor(GRAY);
  doc.text("Formulario 104 · Declaración de IVA", MARGEN, 34, {
    width: ANCHO,
    align: "right",
    lineBreak: false,
  });

  doc.font("Helvetica-Bold").fontSize(13).fillColor(NAVY);
  doc.text(empresa.razonSocial, MARGEN, 58, {
    width: ANCHO,
    lineBreak: false,
  });
  doc.font("Helvetica").fontSize(9).fillColor(GRAY);
  doc.text(`RUC ${empresa.identificacion}`, MARGEN, 77, {
    width: ANCHO,
    lineBreak: false,
  });

  doc
    .roundedRect(MARGEN, 98, ANCHO, 48, 6)
    .fill(LIGHT);
  doc.font("Helvetica-Bold").fontSize(10).fillColor(NAVY);
  doc.text(
    `Período: ${periodoLabel(declaracion.periodo, true)}   ·   Tipo: ${tipoLabel}   ·   Estado: ${estadoLabel}`,
    MARGEN + 10,
    108,
    { width: ANCHO - 20, lineBreak: false },
  );
  const detalles = [
    `Vencimiento SRI: ${fechaLarga(resumen.vencimiento)}`,
    declaracion.numeroDeclaracion
      ? `N.º declaración: ${declaracion.numeroDeclaracion}`
      : null,
    declaracion.fechaPresentacion
      ? `Fecha de presentación: ${fechaCorta(declaracion.fechaPresentacion)}`
      : null,
  ]
    .filter(Boolean)
    .join("   ·   ");
  doc.font("Helvetica").fontSize(8).fillColor(GRAY);
  doc.text(detalles, MARGEN + 10, 126, {
    width: ANCHO - 20,
    lineBreak: false,
  });

  const nota =
    declaracion.estado === "PRESENTADA"
      ? "Valores congelados al momento de registrar la declaración como presentada. Documento de archivo y control interno."
      : "Borrador preliminar sujeto a revisión del contador. No constituye una declaración presentada ante el SRI.";
  doc.rect(MARGEN, 154, ANCHO, 22).fill("#eef4ff");
  doc.font("Helvetica").fontSize(8).fillColor(NAVY);
  doc.text(nota, MARGEN + 8, 161, { width: ANCHO - 16, lineBreak: false });

  // Tarjetas de resumen
  const tarjetas = [
    { label: "IVA GENERADO", valor: money(resumen.totales.ivaGenerado) },
    { label: "IVA CRÉDITO", valor: money(resumen.totales.ivaCredito) },
    {
      label: "RETENCIONES NETAS",
      valor: money(resumen.totales.retencionesNetas),
    },
    {
      label: resultado.etiqueta.toUpperCase(),
      valor: money(resultado.valor),
      destacada: true,
    },
  ];
  const cardW = (ANCHO - 3 * 8) / 4;
  tarjetas.forEach((t, i) => {
    const x = MARGEN + i * (cardW + 8);
    doc
      .roundedRect(x, 186, cardW, 46, 5)
      .fill(t.destacada ? "#e6f7f9" : LIGHT);
    doc.font("Helvetica-Bold").fontSize(6.5).fillColor(GRAY);
    doc.text(t.label, x + 8, 194, { width: cardW - 16, lineBreak: false });
    doc
      .font("Helvetica-Bold")
      .fontSize(10.5)
      .fillColor(t.destacada ? TEAL : NAVY);
    doc.text(t.valor, x + 8, 208, { width: cardW - 16, lineBreak: false });
  });

  // Tabla de casilleros
  let y = 246;
  y = cabeceraTabla(y);

  const secciones: SeccionCasillero[] = [
    "VENTAS",
    "COMPRAS",
    "RETENCIONES",
    "RESULTADO",
  ];

  for (const seccion of secciones) {
    const filas = declaracion.casilleros.filter((c) => c.seccion === seccion);
    if (filas.length === 0) continue;

    if (y + 30 > 748) {
      doc.addPage();
      y = cabeceraTabla(48);
    }
    doc.rect(MARGEN, y, ANCHO, 19).fill("#e8f1fb");
    doc
      .font("Helvetica-Bold")
      .fontSize(8)
      .fillColor(NAVY)
      .text(SECCION_CASILLERO_LABEL[seccion].toUpperCase(), MARGEN + 8, y + 5, {
        width: ANCHO - 16,
        lineBreak: false,
      });
    y += 19;

    for (const fila of filas) {
      doc.font(fila.operacion === "total" ? "Helvetica-Bold" : "Helvetica").fontSize(8.5);
      const alto = Math.max(
        19,
        doc.heightOfString(fila.etiqueta, { width: 278 }) + 8,
      );
      if (y + alto > 748) {
        doc.addPage();
        y = cabeceraTabla(48);
      }
      if (fila.operacion === "total") {
        doc.rect(MARGEN, y, ANCHO, alto).fill("#f4f6fa");
      }
      doc
        .font(fila.operacion === "total" ? "Helvetica-Bold" : "Helvetica")
        .fontSize(8.5)
        .fillColor(NAVY)
        .text(fila.etiqueta, MARGEN + 8, y + 5, { width: 278 });
      doc
        .font("Helvetica")
        .fontSize(8.5)
        .fillColor(GRAY)
        .text(
          fila.base === null ? "—" : money(fila.base),
          335,
          y + 5,
          { width: 95, align: "right", lineBreak: false },
        );
      doc
        .font(fila.operacion === "total" ? "Helvetica-Bold" : "Helvetica")
        .fontSize(8.5)
        .fillColor(NAVY)
        .text(valorCasillero(fila).replace("−", "-"), 440, y + 5, {
          width: 107,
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
    y += 8;
  }

  // Pie de tabla: documentos y observación
  if (y + 60 > 748) {
    doc.addPage();
    y = 48;
  }
  y += 4;
  doc.font("Helvetica").fontSize(7.5).fillColor(GRAY);
  doc.text(
    `Documentos considerados: ${resumen.ventas.documentos} ventas · ${resumen.compras.documentos} compras · ${resumen.gastos.documentos} gastos (excluye anulados).`,
    MARGEN,
    y,
    { width: ANCHO },
  );
  y += 16;
  doc.text(
    "Criterio: ventas con IVA mayor a 0 se consideran gravadas al 15 % y el resto tarifa 0 %; el IVA de compras y gastos se toma como crédito tributario.",
    MARGEN,
    y,
    { width: ANCHO },
  );
  if (declaracion.observacion) {
    y += 20;
    doc.font("Helvetica-Bold").fontSize(8).fillColor(NAVY);
    doc.text("Observación:", MARGEN, y, { width: ANCHO, lineBreak: false });
    y += 11;
    doc.font("Helvetica").fontSize(8).fillColor(GRAY);
    doc.text(declaracion.observacion, MARGEN, y, { width: ANCHO });
  }

  pieDePagina();
  doc.end();
  return terminado;
}
