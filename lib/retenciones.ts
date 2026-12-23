// Catálogo base y utilidades de retenciones (R2).
// Archivo seguro para cliente y servidor: no importa Prisma ni módulos server-only.

export const IMPUESTOS_RETENCION = ["RENTA", "IVA"] as const;
export type ImpuestoRetencionValor = (typeof IMPUESTOS_RETENCION)[number];

export const IMPUESTO_RETENCION_LABEL: Record<ImpuestoRetencionValor, string> = {
  RENTA: "Renta",
  IVA: "IVA",
};

export function impuestoRetencionLabel(valor: string) {
  return (
    IMPUESTO_RETENCION_LABEL[valor as ImpuestoRetencionValor] ?? valor
  );
}

export type DefinicionTipoRetencion = {
  codigo: string;
  descripcion: string;
  impuesto: ImpuestoRetencionValor;
  porcentaje: number;
};

/**
 * Tipos de retención precargados por empresa (tabla referencial del SRI).
 * Son valores iniciales editables: cada empresa puede ajustar el porcentaje,
 * la descripción o la vigencia, y desactivar los que no use.
 *
 * Nota: la tabla oficial del SRI no estaba disponible en línea al momento de
 * implementar; estos códigos/porcentajes son referenciales y quedan abiertos a
 * confirmación con L. Almeida (ver docs/requerimientos-cliente.md, R2).
 */
export const RETENCIONES_BASE: DefinicionTipoRetencion[] = [
  {
    codigo: "303",
    descripcion: "Honorarios profesionales y demás servicios profesionales",
    impuesto: "RENTA",
    porcentaje: 10,
  },
  {
    codigo: "304",
    descripcion: "Servicios (predomina el intelecto)",
    impuesto: "RENTA",
    porcentaje: 2,
  },
  {
    codigo: "307",
    descripcion: "Adquisición de bienes",
    impuesto: "RENTA",
    porcentaje: 1,
  },
  {
    codigo: "309",
    descripcion: "Arrendamiento de bienes inmuebles",
    impuesto: "RENTA",
    porcentaje: 10,
  },
  {
    codigo: "721",
    descripcion: "Retención de IVA 10%",
    impuesto: "IVA",
    porcentaje: 10,
  },
  {
    codigo: "723",
    descripcion: "Retención de IVA 20%",
    impuesto: "IVA",
    porcentaje: 20,
  },
  {
    codigo: "725",
    descripcion: "Retención de IVA 30%",
    impuesto: "IVA",
    porcentaje: 30,
  },
  {
    codigo: "727",
    descripcion: "Retención de IVA 70%",
    impuesto: "IVA",
    porcentaje: 70,
  },
  {
    codigo: "729",
    descripcion: "Retención de IVA 100%",
    impuesto: "IVA",
    porcentaje: 100,
  },
];

/** Tipo de retención tal como lo consumen los formularios de venta y compra. */
export type TipoRetencionOpcion = {
  id: number;
  codigo: string;
  descripcion: string;
  impuesto: ImpuestoRetencionValor;
  porcentaje: number;
};

export function redondear2(n: number) {
  return Math.round(n * 100) / 100;
}

/**
 * Calcula el valor sugerido de una retención: base × porcentaje / 100,
 * redondeado a dos decimales. El usuario puede editar el monto después.
 */
export function calcularRetencion(base: number, porcentaje: number) {
  if (
    !Number.isFinite(base) ||
    !Number.isFinite(porcentaje) ||
    base <= 0 ||
    porcentaje <= 0
  ) {
    return 0;
  }
  return redondear2((base * porcentaje) / 100);
}

/** Formatea un porcentaje almacenado (p. ej. 1 → «1%», 1.5 → «1.5%»). */
export function porcentajeTexto(valor: unknown): string {
  if (valor === null || valor === undefined || valor === "") return "—";
  const n = Number(valor);
  if (!Number.isFinite(n)) return "—";
  return `${Number.isInteger(n) ? n : String(Math.round(n * 100) / 100)}%`;
}
