// Reglas y catálogos del generador de diarios.
// Archivo seguro para cliente y servidor: no importa Prisma ni módulos server-only.

export const TIPOS_INGRESO = ["BIENES", "SERVICIOS"] as const;
export type TipoIngresoValor = (typeof TIPOS_INGRESO)[number];

export const TIPO_INGRESO_LABEL: Record<TipoIngresoValor, string> = {
  BIENES: "Venta de bienes",
  SERVICIOS: "Prestación de servicios",
};

export const FORMAS_PAGO = ["CREDITO", "CAJA", "BANCO"] as const;
export type FormaPagoValor = (typeof FORMAS_PAGO)[number];

export const FORMA_PAGO_LABEL: Record<FormaPagoValor, string> = {
  CREDITO: "Crédito",
  CAJA: "Caja (efectivo)",
  BANCO: "Banco",
};

export const FORMAS_PAGO_GASTO = ["CAJA", "BANCO"] as const;
export type FormaPagoGastoValor = (typeof FORMAS_PAGO_GASTO)[number];

export function formaPagoLabel(valor: string) {
  return FORMA_PAGO_LABEL[valor as FormaPagoValor] ?? valor;
}

export function tipoIngresoLabel(valor: string) {
  return TIPO_INGRESO_LABEL[valor as TipoIngresoValor] ?? valor;
}

export const ORIGENES_ASIENTO = ["MANUAL", "VENTA", "COMPRA", "GASTO"] as const;
export type OrigenAsientoValor = (typeof ORIGENES_ASIENTO)[number];

export const ORIGEN_ASIENTO_LABEL: Record<OrigenAsientoValor, string> = {
  MANUAL: "Manual",
  VENTA: "Venta",
  COMPRA: "Compra",
  GASTO: "Gasto",
};

export const ESTADOS_ASIENTO = ["CONTABILIZADO", "ANULADO"] as const;
export type EstadoAsientoValor = (typeof ESTADOS_ASIENTO)[number];

export const ESTADO_ASIENTO_LABEL: Record<EstadoAsientoValor, string> = {
  CONTABILIZADO: "Contabilizado",
  ANULADO: "Anulado",
};

/** Número de asiento con ceros a la izquierda (p. ej. 000123). */
export function formatearNumeroAsiento(numero: number) {
  return String(numero).padStart(6, "0");
}

/**
 * Cuenta de gasto SCVS que usa el generador para cada categoría del módulo
 * Gastos. Son cuentas base del catálogo oficial; si se desactivan o dejan de
 * ser imputables, el generador rechaza el gasto con un mensaje claro.
 */
export const CUENTA_GASTO_POR_CATEGORIA: Record<
  string,
  { codigo: string; nombre: string }
> = {
  Arrendamiento: {
    codigo: "520109",
    nombre: "ARRENDAMIENTO OPERATIVO",
  },
  Servicios: {
    codigo: "520118",
    nombre: "AGUA, ENERGÍA, LUZ Y TELECOMUNICACIONES",
  },
  Transporte: {
    codigo: "520115",
    nombre: "TRANSPORTE",
  },
  Suministros: {
    codigo: "520128",
    nombre: "OTROS GASTOS",
  },
  Honorarios: {
    codigo: "520105",
    nombre: "HONORARIOS, COMISIONES Y DIETAS A PERSONAS NATURALES",
  },
  Marketing: {
    codigo: "520111",
    nombre: "PROMOCIÓN Y PUBLICIDAD",
  },
  Otros: {
    codigo: "520128",
    nombre: "OTROS GASTOS",
  },
};

export const CATEGORIAS_GASTO = Object.keys(CUENTA_GASTO_POR_CATEGORIA);

export function cuentaGastoPorCategoria(categoria: string) {
  return (
    CUENTA_GASTO_POR_CATEGORIA[categoria] ?? CUENTA_GASTO_POR_CATEGORIA.Otros
  );
}
