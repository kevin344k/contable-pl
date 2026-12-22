// Constantes y definiciones del plan de cuentas.
// Archivo seguro para cliente y servidor: no importa Prisma ni módulos server-only.

export const TIPOS_CUENTA = [
  "ACTIVO",
  "PASIVO",
  "PATRIMONIO",
  "INGRESO",
  "COSTO",
  "GASTO",
  "RESULTADO",
  "ORDEN",
] as const;

export type TipoCuentaValor = (typeof TIPOS_CUENTA)[number];

export const TIPO_CUENTA_LABEL: Record<TipoCuentaValor, string> = {
  ACTIVO: "Activo",
  PASIVO: "Pasivo",
  PATRIMONIO: "Patrimonio",
  INGRESO: "Ingreso",
  COSTO: "Costo",
  GASTO: "Gasto",
  RESULTADO: "Resultado",
  ORDEN: "Orden",
};

/** Los seis tipos que corresponden a cuentas contables reales (no informativas). */
export const TIPOS_CONTABLES: TipoCuentaValor[] = [
  "ACTIVO",
  "PASIVO",
  "PATRIMONIO",
  "INGRESO",
  "COSTO",
  "GASTO",
];

export const NATURALEZAS = ["DEUDORA", "ACREEDORA"] as const;
export type NaturalezaValor = (typeof NATURALEZAS)[number];

export const NATURALEZA_LABEL: Record<NaturalezaValor, string> = {
  DEUDORA: "Deudora",
  ACREEDORA: "Acreedora",
};

export const SECCIONES = [
  "SITUACION_FINANCIERA",
  "RESULTADO_INTEGRAL",
  "FLUJO_EFECTIVO",
  "CAMBIO_PATRIMONIO",
] as const;
export type SeccionValor = (typeof SECCIONES)[number];

export const SECCION_LABEL: Record<SeccionValor, string> = {
  SITUACION_FINANCIERA: "Estado de situación financiera",
  RESULTADO_INTEGRAL: "Estado de resultado integral",
  FLUJO_EFECTIVO: "Estado de flujo de efectivo",
  CAMBIO_PATRIMONIO: "Estado de cambios en el patrimonio",
};

export const SECCION_CORTA: Record<SeccionValor, string> = {
  SITUACION_FINANCIERA: "Situación financiera",
  RESULTADO_INTEGRAL: "Resultado integral",
  FLUJO_EFECTIVO: "Flujo de efectivo",
  CAMBIO_PATRIMONIO: "Cambios en el patrimonio",
};

export const SIGNO_SCVS_LABEL: Record<string, string> = {
  P: "Positivo",
  N: "Negativo (contra-cuenta)",
  D: "Doble (deudor o acreedor)",
};

export type UsoCuentaValor =
  | "CLIENTES"
  | "PROVEEDORES"
  | "CAJA"
  | "BANCOS"
  | "VENTAS_BIENES"
  | "VENTAS_SERVICIOS"
  | "IVA_VENTAS"
  | "IVA_COMPRAS"
  | "RET_IVA_VENTAS"
  | "RET_RENTA_VENTAS"
  | "RET_IVA_COMPRAS"
  | "RET_RENTA_COMPRAS"
  | "INVENTARIO"
  | "COSTO_VENTAS";

export type DefinicionCuentaPorDefecto = {
  uso: UsoCuentaValor;
  etiqueta: string;
  descripcion: string;
  grupo: string;
  /** Tipos de cuenta permitidos para este uso (solo cuentas activas e imputables). */
  tipos: TipoCuentaValor[];
  /** Código SCVS sugerido por defecto; null si el catálogo no trae una cuenta clara. */
  codigoSugerido: string | null;
  /** Cuenta padre sugerida cuando hay que crear una subcuenta propia (ej. costo de ventas bajo 5101). */
  codigoPadreSugerido?: string;
};

/**
 * Cuentas por defecto de la empresa para el generador de asientos
 * (equivalente a los «codigocontable_*» de los parámetros de Contafácil,
 * adaptados al catálogo oficial de la Superintendencia de Compañías).
 */
export const CUENTAS_POR_DEFECTO: DefinicionCuentaPorDefecto[] = [
  {
    uso: "CLIENTES",
    etiqueta: "Cuentas por cobrar clientes",
    descripcion:
      "Cuenta de activo donde se registran las ventas a crédito (documentos y cuentas por cobrar clientes no relacionados).",
    grupo: "Cobros y pagos",
    tipos: ["ACTIVO"],
    codigoSugerido: "101020502",
  },
  {
    uso: "PROVEEDORES",
    etiqueta: "Cuentas por pagar proveedores",
    descripcion:
      "Cuenta de pasivo donde se registran las compras a crédito (cuentas y documentos por pagar locales).",
    grupo: "Cobros y pagos",
    tipos: ["PASIVO"],
    codigoSugerido: "2010301",
  },
  {
    uso: "CAJA",
    etiqueta: "Caja general",
    descripcion:
      "Efectivo para ventas y compras al contado. El catálogo SCVS trae 10101 (efectivo y equivalentes) sin subcuentas: si quieres separar caja y bancos, crea subcuentas bajo 10101 y asígnalas aquí.",
    grupo: "Cobros y pagos",
    tipos: ["ACTIVO"],
    codigoSugerido: "10101",
  },
  {
    uso: "BANCOS",
    etiqueta: "Bancos locales",
    descripcion:
      "Banco donde se registran cobros y pagos. Puedes crear una subcuenta por banco bajo 10101 (por ejemplo 1010101 Caja y 1010102 Bancos) y seleccionarla aquí.",
    grupo: "Cobros y pagos",
    tipos: ["ACTIVO"],
    codigoSugerido: "10101",
  },
  {
    uso: "VENTAS_BIENES",
    etiqueta: "Ingresos por venta de bienes",
    descripcion: "Cuenta de ingreso para facturas de venta de bienes.",
    grupo: "Ventas",
    tipos: ["INGRESO"],
    codigoSugerido: "4101",
  },
  {
    uso: "VENTAS_SERVICIOS",
    etiqueta: "Ingresos por prestación de servicios",
    descripcion: "Cuenta de ingreso para facturas de servicios.",
    grupo: "Ventas",
    tipos: ["INGRESO"],
    codigoSugerido: "4102",
  },
  {
    uso: "IVA_VENTAS",
    etiqueta: "IVA en ventas por pagar",
    descripcion:
      "IVA cobrado en ventas que se declara y paga al SRI (formulario 104).",
    grupo: "Impuestos",
    tipos: ["PASIVO"],
    codigoSugerido: "2010701",
  },
  {
    uso: "IVA_COMPRAS",
    etiqueta: "IVA en compras (crédito tributario)",
    descripcion:
      "IVA pagado en compras que se usa como crédito tributario a favor de la empresa.",
    grupo: "Impuestos",
    tipos: ["ACTIVO"],
    codigoSugerido: "1010501",
  },
  {
    uso: "RET_IVA_VENTAS",
    etiqueta: "Retención de IVA a clientes",
    descripcion:
      "Retención de IVA que los clientes practican a la empresa en sus ventas.",
    grupo: "Impuestos",
    tipos: ["ACTIVO"],
    codigoSugerido: "1010501",
  },
  {
    uso: "RET_RENTA_VENTAS",
    etiqueta: "Retención de renta a clientes",
    descripcion:
      "Retención de renta que los clientes practican a la empresa en sus ventas.",
    grupo: "Impuestos",
    tipos: ["ACTIVO"],
    codigoSugerido: "1010502",
  },
  {
    uso: "RET_IVA_COMPRAS",
    etiqueta: "Retención de IVA a proveedores",
    descripcion:
      "Retención de IVA que la empresa practica a sus proveedores y declara al SRI.",
    grupo: "Impuestos",
    tipos: ["PASIVO"],
    codigoSugerido: "2010701",
  },
  {
    uso: "RET_RENTA_COMPRAS",
    etiqueta: "Retención de renta a proveedores",
    descripcion:
      "Retención de renta que la empresa practica a sus proveedores y declara al SRI.",
    grupo: "Impuestos",
    tipos: ["PASIVO"],
    codigoSugerido: "2010701",
  },
  {
    uso: "INVENTARIO",
    etiqueta: "Inventario de mercadería",
    descripcion:
      "Inventario de productos terminados y mercadería comprada de terceros.",
    grupo: "Inventarios",
    tipos: ["ACTIVO"],
    codigoSugerido: "1010306",
  },
  {
    uso: "COSTO_VENTAS",
    etiqueta: "Costo de ventas",
    descripcion:
      "Cuenta de costo que se debita al vender inventario. El catálogo SCVS no trae una cuenta única de costo de ventas: crea una subcuenta bajo 5101 (por ejemplo 510113) y selecciónala aquí.",
    grupo: "Inventarios",
    tipos: ["COSTO"],
    codigoSugerido: null,
    codigoPadreSugerido: "5101",
  },
];

export const USOS_CUENTA: UsoCuentaValor[] = CUENTAS_POR_DEFECTO.map(
  (d) => d.uso,
);

export function definicionCuentaPorDefecto(uso: UsoCuentaValor) {
  return CUENTAS_POR_DEFECTO.find((d) => d.uso === uso);
}

/**
 * Sugiere el código de la siguiente subcuenta directa de `codigoPadre`
 * siguiendo la numeración SCVS (dos dígitos adicionales; p. ej., 10101 →
 * 1010101, 1010101 → 101010101). Si el padre ya tiene hijos, continúa desde
 * el mayor sufijo numérico existente.
 */
export function siguienteCodigoHijo(
  codigoPadre: string,
  codigosHijos: string[],
): string {
  let max = 0;
  let ancho = 2;
  for (const codigo of codigosHijos) {
    if (!codigo.startsWith(codigoPadre) || codigo.length <= codigoPadre.length) {
      continue;
    }
    const sufijo = codigo.slice(codigoPadre.length);
    if (!/^\d+$/.test(sufijo)) continue;
    ancho = Math.max(ancho, sufijo.length);
    const n = Number(sufijo);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return codigoPadre + String(max + 1).padStart(ancho, "0");
}

/** Normaliza texto para búsquedas (minúsculas y sin tildes). */
export function normalizarTexto(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
