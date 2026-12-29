import { fechaCorta } from "./format";
import { destinoContable } from "./comprobantes-sri";

/**
 * Plazo para emitir/entregar el comprobante de retención al proveedor:
 * 5 días hábiles contados desde la presentación del comprobante de venta
 * (en facturación electrónica online, desde la fecha de autorización).
 *
 * La base de datos solo guarda la fecha de emisión, así que el cálculo se
 * hace desde esa fecha (criterio conservador). El conteo de días hábiles
 * excluye sábados y domingos; no contempla feriados nacionales.
 */
export const DIAS_HABILES_RETENCION = 5;
/** Desde 1 o 2 días hábiles restantes se muestra como prioridad media (por vencer). */
export const DIAS_UMBRAL_POR_VENCER = 2;

export type EstadoPlazoRetencion = "a_tiempo" | "por_vencer" | "vencido";
export type PrioridadPlazoRetencion = "alta" | "media" | "baja";

const PRIORIDAD_POR_ESTADO: Record<
  EstadoPlazoRetencion,
  PrioridadPlazoRetencion
> = {
  vencido: "alta",
  por_vencer: "media",
  a_tiempo: "baja",
};

export type PlazoRetencion = {
  /** Último día hábil para emitir/entregar el comprobante de retención. */
  vence: Date;
  /** Días hábiles que faltan (0 si vence hoy o ya venció). */
  diasHabilesRestantes: number;
  /** Días calendario transcurridos desde el vencimiento (0 si no ha vencido). */
  diasVencidos: number;
  estado: EstadoPlazoRetencion;
  /** Prioridad de atención: vencido = alta, por vencer = media, a tiempo = baja. */
  prioridad: PrioridadPlazoRetencion;
  /** Texto corto listo para mostrar en una etiqueta. */
  etiqueta: string;
  /** Texto explicativo para tooltip/accesibilidad. */
  detalle: string;
};

function soloFecha(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function esDiaHabil(d: Date) {
  const dia = d.getDay();
  return dia !== 0 && dia !== 6;
}

function sumarDiasHabiles(fecha: Date, dias: number) {
  const d = soloFecha(fecha);
  let restantes = dias;
  while (restantes > 0) {
    d.setDate(d.getDate() + 1);
    if (esDiaHabil(d)) restantes--;
  }
  return d;
}

/** Días hábiles entre dos fechas: excluye `desde`, incluye `hasta`. */
function contarDiasHabiles(desde: Date, hasta: Date) {
  const d = soloFecha(desde);
  const fin = soloFecha(hasta);
  let total = 0;
  while (d < fin) {
    d.setDate(d.getDate() + 1);
    if (esDiaHabil(d)) total++;
  }
  return total;
}

function diasCalendario(desde: Date, hasta: Date) {
  return Math.round(
    (soloFecha(hasta).getTime() - soloFecha(desde).getTime()) / 86_400_000,
  );
}

/**
 * Indica si un comprobante recibido necesita seguimiento del plazo de
 * retención: compras pendientes de procesar (fase Recibido), autorizadas por
 * el SRI y que generan Compra. Aplica para todas las empresas, sin exigir que
 * estén marcadas como agente de retención.
 */
export function esPendienteRetencion(comprobante: {
  direccion: string;
  tipo: string;
  estadoSri: string;
  fase: string;
}) {
  if (comprobante.direccion !== "RECIBIDO") return false;
  if (comprobante.estadoSri !== "AUTORIZADO") return false;
  if (comprobante.fase !== "RECIBIDO") return false;
  return destinoContable(comprobante.direccion, comprobante.tipo) === "COMPRA";
}

export function calcularPlazoRetencion(
  fechaEmision: Date,
  hoy: Date = new Date(),
): PlazoRetencion {
  const emision = soloFecha(fechaEmision);
  const actual = soloFecha(hoy);
  const vence = sumarDiasHabiles(emision, DIAS_HABILES_RETENCION);
  const detalleBase = `Plazo de ${DIAS_HABILES_RETENCION} días hábiles desde el ${fechaCorta(
    emision,
  )} · vence el ${fechaCorta(vence)} (lunes a viernes, sin feriados).`;

  if (actual > vence) {
    const diasVencidos = diasCalendario(vence, actual);
    const etiqueta = `Vencido hace ${diasVencidos} ${
      diasVencidos === 1 ? "día" : "días"
    }`;
    return {
      vence,
      diasHabilesRestantes: 0,
      diasVencidos,
      estado: "vencido",
      prioridad: PRIORIDAD_POR_ESTADO.vencido,
      etiqueta,
      detalle: detalleBase,
    };
  }

  if (actual.getTime() === vence.getTime()) {
    return {
      vence,
      diasHabilesRestantes: 0,
      diasVencidos: 0,
      estado: "por_vencer",
      prioridad: PRIORIDAD_POR_ESTADO.por_vencer,
      etiqueta: "Vence hoy",
      detalle: detalleBase,
    };
  }

  const diasHabilesRestantes = contarDiasHabiles(actual, vence);
  const estado: EstadoPlazoRetencion =
    diasHabilesRestantes <= DIAS_UMBRAL_POR_VENCER
      ? "por_vencer"
      : "a_tiempo";
  const etiqueta =
    diasHabilesRestantes === 1
      ? "Queda 1 día hábil"
      : `Quedan ${diasHabilesRestantes} días hábiles`;

  return {
    vence,
    diasHabilesRestantes,
    diasVencidos: 0,
    estado,
    prioridad: PRIORIDAD_POR_ESTADO[estado],
    etiqueta,
    detalle: detalleBase,
  };
}

export const ESTADO_PLAZO_LABEL: Record<EstadoPlazoRetencion, string> = {
  a_tiempo: "A tiempo",
  por_vencer: "Por vencer",
  vencido: "Vencido",
};

export const PRIORIDAD_PLAZO_LABEL: Record<PrioridadPlazoRetencion, string> = {
  alta: "Alta",
  media: "Media",
  baja: "Baja",
};
