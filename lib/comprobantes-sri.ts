// Catálogo de tipos, estados y fases de comprobantes electrónicos del SRI (R4).
// Archivo seguro para cliente y servidor: no importa Prisma ni módulos server-only.

export const DIRECCIONES_COMPROBANTE = ["RECIBIDO", "EMITIDO"] as const;
export type DireccionComprobanteValor = (typeof DIRECCIONES_COMPROBANTE)[number];

export const DIRECCION_COMPROBANTE_LABEL: Record<
  DireccionComprobanteValor,
  string
> = {
  RECIBIDO: "Recibido",
  EMITIDO: "Emitido",
};

export function direccionComprobanteLabel(valor: string) {
  return (
    DIRECCION_COMPROBANTE_LABEL[valor as DireccionComprobanteValor] ?? valor
  );
}

export const TIPOS_COMPROBANTE_SRI = [
  "FACTURA",
  "NOTA_CREDITO",
  "NOTA_DEBITO",
  "COMPROBANTE_RETENCION",
  "GUIA_REMISION",
  "LIQUIDACION_COMPRA",
  "NOTA_VENTA",
] as const;
export type TipoComprobanteSriValor = (typeof TIPOS_COMPROBANTE_SRI)[number];

export const TIPO_COMPROBANTE_SRI_LABEL: Record<
  TipoComprobanteSriValor,
  string
> = {
  FACTURA: "Factura",
  NOTA_CREDITO: "Nota de crédito",
  NOTA_DEBITO: "Nota de débito",
  COMPROBANTE_RETENCION: "Comprobante de retención",
  GUIA_REMISION: "Guía de remisión",
  LIQUIDACION_COMPRA: "Liquidación de compra",
  NOTA_VENTA: "Nota de venta",
};

export function tipoComprobanteSriLabel(valor: string) {
  return (
    TIPO_COMPROBANTE_SRI_LABEL[valor as TipoComprobanteSriValor] ?? valor
  );
}

export const ESTADOS_SRI = ["AUTORIZADO", "ANULADO", "NO_AUTORIZADO"] as const;
export type EstadoSriValor = (typeof ESTADOS_SRI)[number];

export const ESTADO_SRI_LABEL: Record<EstadoSriValor, string> = {
  AUTORIZADO: "Autorizado",
  ANULADO: "Anulado",
  NO_AUTORIZADO: "No autorizado",
};

export function estadoSriLabel(valor: string) {
  return ESTADO_SRI_LABEL[valor as EstadoSriValor] ?? valor;
}

export const FASES_COMPROBANTE = [
  "RECIBIDO",
  "PROCESADO",
  "CONTABILIZADO",
] as const;
export type FaseComprobanteValor = (typeof FASES_COMPROBANTE)[number];

export const FASE_COMPROBANTE_LABEL: Record<FaseComprobanteValor, string> = {
  RECIBIDO: "Recibido",
  PROCESADO: "Procesado",
  CONTABILIZADO: "Contabilizado",
};

export function faseComprobanteLabel(valor: string) {
  return FASE_COMPROBANTE_LABEL[valor as FaseComprobanteValor] ?? valor;
}

/**
 * Documento contable (Compra o Venta) que genera un comprobante al procesarse.
 * Las guías de remisión y comprobantes de retención no generan Compra/Venta
 * (se archivan como procesados). La liquidación de compra siempre es una
 * compra; las notas de crédito/débito y facturas siguen la dirección.
 */
export function destinoContable(
  direccion: string,
  tipo: string,
): "COMPRA" | "VENTA" | null {
  if (tipo === "GUIA_REMISION" || tipo === "COMPROBANTE_RETENCION") return null;
  if (tipo === "LIQUIDACION_COMPRA") return "COMPRA";
  return direccion === "RECIBIDO" ? "COMPRA" : "VENTA";
}

export function generaDocumentoContable(direccion: string, tipo: string) {
  return destinoContable(direccion, tipo) !== null;
}

export const FORMAS_PAGO_SRI = ["CREDITO", "CAJA", "BANCO"] as const;
export const TIPOS_INGRESO_SRI = ["BIENES", "SERVICIOS"] as const;
