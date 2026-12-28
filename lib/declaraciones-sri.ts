// Utilidades y tipos compartidos por cliente y servidor para Declaraciones SRI.
// No importar Prisma ni módulos server-only aquí.

import { MESES_LARGOS, money } from "./format";

export const FORMULARIO_104 = "104";
export const PERIODO_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

export const TIPO_DECLARACION_LABEL = {
  ORIGINAL: "Original",
  SUSTITUTIVA: "Sustitutiva",
} as const;

export const ESTADO_DECLARACION_LABEL = {
  BORRADOR: "Borrador",
  PRESENTADA: "Presentada",
} as const;

export type TipoDeclaracionValor = keyof typeof TIPO_DECLARACION_LABEL;
export type EstadoDeclaracionValor = keyof typeof ESTADO_DECLARACION_LABEL;

export type SeccionCasillero =
  | "VENTAS"
  | "COMPRAS"
  | "RETENCIONES"
  | "RESULTADO";

export const SECCION_CASILLERO_LABEL: Record<SeccionCasillero, string> = {
  VENTAS: "Ventas",
  COMPRAS: "Compras y gastos · IVA crédito",
  RETENCIONES: "Retenciones de IVA",
  RESULTADO: "Liquidación del período",
};

export type OperacionCasillero = "suma" | "resta" | "total" | "info";

export type Casillero = {
  seccion: SeccionCasillero;
  etiqueta: string;
  base: number | null;
  valor: number;
  operacion?: OperacionCasillero;
  nota?: string;
};

export type ResumenDeclaracion104 = {
  formulario: "104";
  periodo: string;
  anio: number;
  mes: number;
  /** Fecha de vencimiento del período en formato YYYY-MM-DD. */
  vencimiento: string;
  ventas: {
    documentos: number;
    baseGravada: number;
    baseTarifa0: number;
    ivaGenerado: number;
    retIvaSufrida: number;
  };
  compras: {
    documentos: number;
    baseGravada: number;
    baseTarifa0: number;
    ivaCredito: number;
    retIvaPracticada: number;
  };
  gastos: {
    documentos: number;
    baseGravada: number;
    baseTarifa0: number;
    ivaCredito: number;
  };
  totales: {
    baseVentas: number;
    baseCompras: number;
    ivaGenerado: number;
    ivaCredito: number;
    retIvaSufrida: number;
    retIvaPracticada: number;
    /** Retenciones sufridas menos retenciones practicadas (reducen el IVA). */
    retencionesNetas: number;
    /** Positivo = IVA a pagar; negativo = crédito tributario a favor. */
    resultado: number;
    valorAPagar: number;
    creditoTributario: number;
  };
};

/** Valida un período YYYY-MM y devuelve año/mes (mes 1–12). */
export function parsePeriodo(
  periodo: string,
): { anio: number; mes: number } | null {
  if (!PERIODO_REGEX.test(periodo)) return null;
  const [anioStr, mesStr] = periodo.split("-");
  const anio = Number(anioStr);
  const mes = Number(mesStr);
  if (!Number.isInteger(anio) || anio < 2000 || anio > 2100) return null;
  if (!Number.isInteger(mes) || mes < 1 || mes > 12) return null;
  return { anio, mes };
}

/** Período YYYY-MM a partir de un Date (usa la fecha local). */
export function periodoDeFecha(fecha: Date) {
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}`;
}

export function periodoAnterior(periodo: string) {
  const p = parsePeriodo(periodo);
  if (!p) return periodo;
  const d = new Date(p.anio, p.mes - 2, 1);
  return periodoDeFecha(d);
}

export function periodoSiguiente(periodo: string) {
  const p = parsePeriodo(periodo);
  if (!p) return periodo;
  const d = new Date(p.anio, p.mes, 1);
  return periodoDeFecha(d);
}

/** "2026-11" → "noviembre 2026" (o "Noviembre 2026" con capitalizar). */
export function periodoLabel(periodo: string, capitalizar = false) {
  const p = parsePeriodo(periodo);
  if (!p) return periodo;
  const mes = MESES_LARGOS[p.mes - 1];
  return `${capitalizar ? mes.charAt(0).toUpperCase() + mes.slice(1) : mes} ${p.anio}`;
}

/** Texto del valor de un casillero, con signo menos en las restas del 104. */
export function valorCasillero(casillero: Casillero) {
  const conSignoMenos =
    (casillero.seccion === "RETENCIONES" ||
      casillero.seccion === "RESULTADO") &&
    casillero.operacion === "resta";
  return `${conSignoMenos ? "− " : ""}${money(casillero.valor)}`;
}

/** Resultado legible de una declaración: "A pagar" o "Crédito a favor". */
export function resultadoDeclaracion(resumen: {
  resultado?: number;
  valorAPagar?: number;
  creditoTributario?: number;
}) {
  const valor =
    typeof resumen.resultado === "number"
      ? resumen.resultado
      : Number(resumen.valorAPagar ?? 0) - Number(resumen.creditoTributario ?? 0);
  return {
    esCredito: valor < 0,
    etiqueta: valor < 0 ? "Crédito tributario" : "IVA a pagar",
    valor: Math.abs(valor),
  };
}
