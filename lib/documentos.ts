import { aNumero, fechaCorta } from "./format";
import { porcentajeTexto } from "./retenciones";
import {
  estadoSriLabel,
  faseComprobanteLabel,
  tipoComprobanteSriLabel,
} from "./comprobantes-sri";
import {
  ESTADO_ASIENTO_LABEL,
  formatearNumeroAsiento,
  formaPagoLabel,
  tipoIngresoLabel,
  type EstadoAsientoValor,
} from "./reglas-contables";

export type EstadoDocumentoVista = "PENDIENTE" | "CONTABILIZADA" | "ANULADA";

export type CampoVista = {
  etiqueta: string;
  valor: string;
  mono?: boolean;
};

export type MontoVista = {
  etiqueta: string;
  valor: number;
  tono: "normal" | "total" | "descuento" | "neto";
};

export type LineaAsientoVista = {
  cuenta: string;
  nombre: string;
  debe: number;
  haber: number;
};

export type AsientoVista = {
  numero: string;
  fecha: string;
  concepto: string;
  estado: string;
  lineas: LineaAsientoVista[];
  totalDebe: number;
  totalHaber: number;
};

export type AsientoVistaInput = {
  numero: number;
  fecha: Date;
  concepto: string;
  estado: string;
  detalles: {
    debe: unknown;
    haber: unknown;
    cuenta: { codigo: string; nombre: string };
  }[];
};

/** Convierte un asiento con sus detalles en la vista que muestra la ventana «Ver». */
export function vistaAsiento(a: AsientoVistaInput): AsientoVista {
  const lineas: LineaAsientoVista[] = a.detalles.map((d) => ({
    cuenta: d.cuenta.codigo,
    nombre: d.cuenta.nombre,
    debe: aNumero(d.debe),
    haber: aNumero(d.haber),
  }));
  const totalDebe =
    Math.round(lineas.reduce((s, l) => s + l.debe, 0) * 100) / 100;
  const totalHaber =
    Math.round(lineas.reduce((s, l) => s + l.haber, 0) * 100) / 100;
  return {
    numero: formatearNumeroAsiento(a.numero),
    fecha: fechaCorta(a.fecha),
    concepto: a.concepto,
    estado: ESTADO_ASIENTO_LABEL[a.estado as EstadoAsientoValor] ?? a.estado,
    lineas,
    totalDebe,
    totalHaber,
  };
}

/**
 * Datos ya formateados que consume la ventana de solo lectura «Ver» (R3).
 * Se arma en el servidor para no exponer Decimals ni fechas al cliente.
 */
export type DocumentoVista = {
  tipo: "venta" | "compra" | "gasto" | "comprobante-sri";
  titulo: string;
  referencia: string;
  estado: EstadoDocumentoVista;
  campos: CampoVista[];
  montos: MontoVista[];
  observacion?: string;
  /** URL del PDF/RIDE del comprobante SRI (si está disponible). */
  pdfUrl?: string;
  /** Texto propio para el bloque «sin asiento» (opcional). */
  sinAsientoTexto?: string;
  asiento?: AsientoVista | null;
};

const TIPO_COMPROBANTE: Record<string, string> = {
  FACTURA: "Factura",
  NOTA_VENTA: "Nota de venta",
  NOTA_CREDITO: "Nota de crédito",
  NOTA_DEBITO: "Nota de débito",
  LIQUIDACION_COMPRA: "Liquidación de compra",
  OTRO: "Otro",
};

const TIPO_IDENTIFICACION: Record<string, string> = {
  RUC: "RUC",
  CEDULA: "Cédula",
  PASAPORTE: "Pasaporte",
  CONSUMIDOR_FINAL: "Consumidor final",
};

export function tipoComprobanteLabel(tipo: string) {
  return TIPO_COMPROBANTE[tipo] ?? tipo;
}

export function tipoIdentificacionLabel(tipo: string) {
  return TIPO_IDENTIFICACION[tipo] ?? tipo;
}

type TerceroVista = {
  razonSocial: string;
  identificacion: string;
  tipoIdentificacion: string;
  correo?: string | null;
  telefono?: string | null;
};

function camposTercero(
  tercero: TerceroVista | null | undefined,
  etiqueta: string,
  vacio: string,
): CampoVista[] {
  if (!tercero) return [{ etiqueta, valor: vacio }];
  const campos: CampoVista[] = [
    { etiqueta, valor: tercero.razonSocial },
    {
      etiqueta: "Identificación",
      valor: `${tipoIdentificacionLabel(tercero.tipoIdentificacion)} · ${tercero.identificacion}`,
    },
  ];
  if (tercero.correo) campos.push({ etiqueta: "Correo", valor: tercero.correo });
  if (tercero.telefono) campos.push({ etiqueta: "Teléfono", valor: tercero.telefono });
  return campos;
}

type RetencionTipoVista = {
  codigo: string;
  descripcion: string;
};

type MontosComprobante = {
  subtotal: unknown;
  iva: unknown;
  total: unknown;
  retRenta: unknown;
  retIva: unknown;
  retRentaPct?: unknown;
  retRentaTipo?: RetencionTipoVista | null;
  retIvaPct?: unknown;
  retIvaTipo?: RetencionTipoVista | null;
};

function etiquetaRetencion(
  base: string,
  pct: unknown,
  tipo: RetencionTipoVista | null | undefined,
) {
  const p = porcentajeTexto(pct);
  if (p === "—") return base;
  return `${base} (${tipo?.codigo ? `${tipo.codigo} · ` : ""}${p})`;
}

function montosComprobante(
  d: MontosComprobante,
  etiquetaTotal: string,
  etiquetaNeto: string,
): MontoVista[] {
  const subtotal = aNumero(d.subtotal);
  const iva = aNumero(d.iva);
  const total = aNumero(d.total);
  const retRenta = aNumero(d.retRenta);
  const retIva = aNumero(d.retIva);

  const montos: MontoVista[] = [
    { etiqueta: "Subtotal", valor: subtotal, tono: "normal" },
    { etiqueta: "IVA", valor: iva, tono: "normal" },
    { etiqueta: etiquetaTotal, valor: total, tono: "total" },
  ];
  if (retRenta > 0) {
    montos.push({
      etiqueta: etiquetaRetencion(
        "Retención en la fuente (renta)",
        d.retRentaPct,
        d.retRentaTipo,
      ),
      valor: retRenta,
      tono: "descuento",
    });
  }
  if (retIva > 0) {
    montos.push({
      etiqueta: etiquetaRetencion("Retención de IVA", d.retIvaPct, d.retIvaTipo),
      valor: retIva,
      tono: "descuento",
    });
  }
  if (retRenta > 0 || retIva > 0) {
    montos.push({
      etiqueta: etiquetaNeto,
      valor: Math.round((total - retRenta - retIva) * 100) / 100,
      tono: "neto",
    });
  }
  return montos;
}

export type VentaVistaInput = {
  tipoComprobante: string;
  tipoIngreso?: string | null;
  formaPago?: string | null;
  numeroComprobante: string;
  fecha: Date;
  estado: EstadoDocumentoVista;
  subtotal: unknown;
  iva: unknown;
  total: unknown;
  retRenta: unknown;
  retIva: unknown;
  retRentaPct?: unknown;
  retRentaTipo?: RetencionTipoVista | null;
  retIvaPct?: unknown;
  retIvaTipo?: RetencionTipoVista | null;
  observacion: string | null;
  createdAt: Date;
  cliente: TerceroVista | null;
};

export function vistaVenta(
  v: VentaVistaInput,
  asiento?: AsientoVista | null,
): DocumentoVista {
  const campos: CampoVista[] = [
    { etiqueta: "Tipo de comprobante", valor: tipoComprobanteLabel(v.tipoComprobante) },
    { etiqueta: "Número", valor: v.numeroComprobante, mono: true },
    { etiqueta: "Fecha de emisión", valor: fechaCorta(v.fecha) },
  ];
  if (v.tipoIngreso) {
    campos.push({ etiqueta: "Tipo de ingreso", valor: tipoIngresoLabel(v.tipoIngreso) });
  }
  if (v.formaPago) {
    campos.push({ etiqueta: "Forma de pago", valor: formaPagoLabel(v.formaPago) });
  }
  campos.push(
    ...camposTercero(v.cliente, "Cliente", "Consumidor final"),
    { etiqueta: "Registrado", valor: fechaCorta(v.createdAt) },
  );
  return {
    tipo: "venta",
    titulo: "Venta",
    referencia: v.numeroComprobante,
    estado: v.estado,
    campos,
    montos: montosComprobante(v, "Total del comprobante", "Neto a cobrar"),
    observacion: v.observacion?.trim() || undefined,
    asiento: asiento ?? null,
  };
}

export type CompraVistaInput = {
  tipoComprobante: string;
  formaPago?: string | null;
  numeroComprobante: string;
  sustento: string | null;
  fecha: Date;
  estado: EstadoDocumentoVista;
  subtotal: unknown;
  iva: unknown;
  total: unknown;
  retRenta: unknown;
  retIva: unknown;
  retRentaPct?: unknown;
  retRentaTipo?: RetencionTipoVista | null;
  retIvaPct?: unknown;
  retIvaTipo?: RetencionTipoVista | null;
  deducible: boolean;
  observacion: string | null;
  createdAt: Date;
  proveedor: TerceroVista | null;
};

export function vistaCompra(
  c: CompraVistaInput,
  asiento?: AsientoVista | null,
): DocumentoVista {
  const campos: CampoVista[] = [
    { etiqueta: "Tipo de comprobante", valor: tipoComprobanteLabel(c.tipoComprobante) },
    { etiqueta: "Número", valor: c.numeroComprobante, mono: true },
    { etiqueta: "Fecha de emisión", valor: fechaCorta(c.fecha) },
  ];
  if (c.formaPago) {
    campos.push({ etiqueta: "Forma de pago", valor: formaPagoLabel(c.formaPago) });
  }
  campos.push(
    ...camposTercero(c.proveedor, "Proveedor", "Sin proveedor"),
    { etiqueta: "Sustento tributario", valor: c.sustento?.trim() || "No especificado" },
    { etiqueta: "Deducible", valor: c.deducible ? "Sí" : "No" },
    { etiqueta: "Registrado", valor: fechaCorta(c.createdAt) },
  );
  return {
    tipo: "compra",
    titulo: "Compra",
    referencia: c.numeroComprobante,
    estado: c.estado,
    campos,
    montos: montosComprobante(c, "Total del comprobante", "Neto a pagar"),
    observacion: c.observacion?.trim() || undefined,
    asiento: asiento ?? null,
  };
}

export type ComprobanteSriVistaInput = {
  tipo: string;
  numero: string;
  claveAcceso: string;
  fechaEmision: Date;
  rucEmisor: string;
  razonSocialEmisor: string;
  rucReceptor: string;
  razonSocialReceptor: string;
  estadoSri: string;
  fase: string;
  baseImponible: unknown;
  iva: unknown;
  total: unknown;
  documentoRelacionado: string | null;
  xml: string | null;
  createdAt: Date;
};

/**
 * Vista de solo lectura de un comprobante de la bandeja del SRI (R4). Muestra
 * los datos del comprobante, su estado SRI y fase, el documento contable
 * vinculado (si ya fue procesado) y su asiento (si está contabilizado).
 */
export function vistaComprobanteSri(
  c: ComprobanteSriVistaInput,
  opciones?: {
    documentoVinculado?: string | null;
    asiento?: AsientoVista | null;
    pdfUrl?: string;
  },
): DocumentoVista {
  const campos: CampoVista[] = [
    { etiqueta: "Tipo de comprobante", valor: tipoComprobanteSriLabel(c.tipo) },
    { etiqueta: "Número", valor: c.numero, mono: true },
    { etiqueta: "Clave de acceso", valor: c.claveAcceso, mono: true },
    { etiqueta: "Fecha de emisión", valor: fechaCorta(c.fechaEmision) },
    { etiqueta: "Emisor", valor: c.razonSocialEmisor },
    { etiqueta: "RUC emisor", valor: c.rucEmisor, mono: true },
    { etiqueta: "Receptor", valor: c.razonSocialReceptor },
    { etiqueta: "RUC receptor", valor: c.rucReceptor, mono: true },
    { etiqueta: "Estado SRI", valor: estadoSriLabel(c.estadoSri) },
    { etiqueta: "Fase del flujo", valor: faseComprobanteLabel(c.fase) },
  ];
  if (c.documentoRelacionado) {
    campos.push({
      etiqueta: "Documento relacionado",
      valor: c.documentoRelacionado,
      mono: true,
    });
  }
  if (opciones?.documentoVinculado) {
    campos.push({
      etiqueta: "Documento vinculado",
      valor: opciones.documentoVinculado,
    });
  }
  campos.push(
    {
      etiqueta: "Origen",
      valor: c.xml ? "XML del SRI" : "Importado por TXT/CSV",
    },
    { etiqueta: "Registrado", valor: fechaCorta(c.createdAt) },
  );

  const estado: EstadoDocumentoVista =
    c.estadoSri === "ANULADO"
      ? "ANULADA"
      : c.fase === "CONTABILIZADO"
        ? "CONTABILIZADA"
        : "PENDIENTE";

  let sinAsientoTexto: string | undefined;
  if (c.estadoSri === "ANULADO") {
    sinAsientoTexto =
      "Comprobante anulado: no se procesa ni genera asiento contable.";
  } else if (c.fase === "RECIBIDO") {
    sinAsientoTexto =
      "Comprobante recibido en la bandeja: aún no se ha procesado. Al procesarlo y contabilizarlo se generará su asiento contable.";
  } else if (c.fase === "PROCESADO") {
    sinAsientoTexto = opciones?.documentoVinculado
      ? "Comprobante procesado: al contabilizarlo se generará el asiento de su compra/venta vinculada."
      : "Comprobante procesado y archivado: este tipo no genera compra/venta ni asiento contable.";
  }

  return {
    tipo: "comprobante-sri",
    titulo: "Comprobante SRI",
    referencia: c.numero,
    estado,
    campos,
    montos: [
      { etiqueta: "Base imponible", valor: aNumero(c.baseImponible), tono: "normal" },
      { etiqueta: "IVA", valor: aNumero(c.iva), tono: "normal" },
      { etiqueta: "Total del comprobante", valor: aNumero(c.total), tono: "total" },
    ],
    pdfUrl: opciones?.pdfUrl,
    sinAsientoTexto,
    asiento: opciones?.asiento ?? null,
  };
}

export type GastoVistaInput = {
  concepto: string;
  categoria: string;
  fecha: Date;
  estado: EstadoDocumentoVista;
  subtotal: unknown;
  iva: unknown;
  total: unknown;
  deducible: boolean;
  formaPago?: string | null;
  createdAt: Date;
};

export function vistaGasto(
  g: GastoVistaInput,
  asiento?: AsientoVista | null,
): DocumentoVista {
  const campos: CampoVista[] = [
    { etiqueta: "Concepto", valor: g.concepto },
    { etiqueta: "Categoría", valor: g.categoria },
    { etiqueta: "Fecha", valor: fechaCorta(g.fecha) },
    { etiqueta: "Deducible", valor: g.deducible ? "Sí" : "No" },
  ];
  if (g.formaPago) {
    campos.push({ etiqueta: "Forma de pago", valor: formaPagoLabel(g.formaPago) });
  }
  campos.push({ etiqueta: "Registrado", valor: fechaCorta(g.createdAt) });
  return {
    tipo: "gasto",
    titulo: "Gasto",
    referencia: g.concepto,
    estado: g.estado,
    campos,
    montos: [
      { etiqueta: "Subtotal", valor: aNumero(g.subtotal), tono: "normal" },
      { etiqueta: "IVA", valor: aNumero(g.iva), tono: "normal" },
      { etiqueta: "Total", valor: aNumero(g.total), tono: "total" },
    ],
    asiento: asiento ?? null,
  };
}
