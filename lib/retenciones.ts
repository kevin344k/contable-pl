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
  impuesto?: ImpuestoRetencionValor | null;
  porcentaje: number | null;
};

/**
 * Casilleros de retención precargados por empresa (listado oficial enviado por
 * la contadora). Son valores iniciales editables: cada empresa puede ajustar
 * el porcentaje, la descripción o el impuesto, y desactivar los
 * que no use.
 *
 * Notas:
 * - El impuesto (RENTA/IVA) queda vacío (null) para definirlo luego.
 * - Los casilleros sin porcentaje en el listado quedan en null y se muestran
 *   como «Por definir».
 * - Un porcentaje 0.00 % (no sujetos a retención) se guarda como 0.
 */
export const RETENCIONES_BASE: DefinicionTipoRetencion[] = [
  {
    codigo: "302",
    descripcion: "EN RELACION DE DEPENDENCIA",
    porcentaje: null,
  },
  {
    codigo: "303",
    descripcion: "HONORARIOS PROFESIONALES",
    porcentaje: 10,
  },
  {
    codigo: "303A",
    descripcion: "Servicios Profesionales prestados por sociedades residentes",
    porcentaje: 5,
  },
  {
    codigo: "304",
    descripcion: "PREDOMINA EL INTELECTO",
    porcentaje: 10,
  },
  {
    codigo: "304A",
    descripcion: "COMISIONES Y DEMAS PAGOS DONDE PREDOMINA EL INTELECTO",
    porcentaje: 10,
  },
  {
    codigo: "307",
    descripcion: "PREDOMINA LA MANO DE OBRA",
    porcentaje: 2,
  },
  {
    codigo: "308",
    descripcion: "UTILIZACION O COMPENSACION",
    porcentaje: null,
  },
  {
    codigo: "309",
    descripcion: "PUBLICIDAD",
    porcentaje: 3,
  },
  {
    codigo: "310",
    descripcion: "TRANSPORTE PRIVADO",
    porcentaje: 1,
  },
  {
    codigo: "311",
    descripcion: "A TRAVES DE LIQUIDACIONES DE COMPRA NIVEL CULTURAL",
    porcentaje: 3,
  },
  {
    codigo: "312",
    descripcion: "TRANSFERENCIA DE BIENES DE NATURALEZA CORPORAL",
    porcentaje: 2,
  },
  {
    codigo: "312A",
    descripcion: "COMPRA DE BIENES DE NATURALEZA AGRICOLA ACUICOLA",
    porcentaje: 1,
  },
  {
    codigo: "312C",
    descripcion:
      "Compras al comercializador de bienes origen bioacuatico, forestal, etc.",
    porcentaje: 1.75,
  },
  {
    codigo: "314",
    descripcion: "POR REGALIAS",
    porcentaje: null,
  },
  {
    codigo: "319",
    descripcion: "ARRENDAMIENTO MERCANTIL",
    porcentaje: null,
  },
  {
    codigo: "320",
    descripcion: "ARRENDAMIENTO BIENES INMUEBLES",
    porcentaje: 10,
  },
  {
    codigo: "322",
    descripcion: "SEGUROS Y REASEGUROS",
    porcentaje: 1,
  },
  {
    codigo: "323",
    descripcion:
      "Por rendimientos financieros pagados a naturales y sociedades (No a IFIs)",
    porcentaje: 2,
  },
  {
    codigo: "323Q",
    descripcion: "RENDIMIENTOS FINANCIEROS",
    porcentaje: 2,
  },
  {
    codigo: "324",
    descripcion:
      "RENDIMIENTOS FINANCIEROS ENTRE INSTITUCIONES DEL SISTEMA FINANCIERO",
    porcentaje: null,
  },
  {
    codigo: "332",
    descripcion: "PAGOS DE BIENES Y SERVICIOS NO SUJETOS A RETENCION",
    porcentaje: 0,
  },
  {
    codigo: "332B",
    descripcion: "COMPRA DE BIENES INMUEBLES",
    porcentaje: 0,
  },
  {
    codigo: "333",
    descripcion: "GANANCIA EN LA ENAJENACION DE DERECHOS DE REPRESENTACION",
    porcentaje: null,
  },
  {
    codigo: "334",
    descripcion:
      "CONTRAPRESTACION EN LA ENAJENACION DE DERECHOS REPRESENTATIVOS",
    porcentaje: null,
  },
  {
    codigo: "343",
    descripcion: "OTRAS RETENCIONES 1%",
    porcentaje: 1,
  },
  {
    codigo: "343B",
    descripcion:
      "Actividades de construcción de obra material inmueble, urbanización, lotización o actividades similares",
    porcentaje: 2,
  },
  {
    codigo: "344",
    descripcion: "OTRAS RETENCIONES 2%",
    porcentaje: 2,
  },
  {
    codigo: "3440",
    descripcion: "OTRAS RETENCIONES 2.75%",
    porcentaje: 3,
  },
  {
    codigo: "346",
    descripcion: "APLICABLES OTROS PORCENTAJES",
    porcentaje: 1.75,
  },
  {
    codigo: "501",
    descripcion: "Pago al exterior - Beneficios Empresariales",
    porcentaje: 25,
  },
  {
    codigo: "349",
    descripcion: "SUBTOTAL OPERACIONES EN EL PAIS",
    porcentaje: null,
  },
  {
    codigo: "3481",
    descripcion: "Autoretencion Gran contribuyente",
    porcentaje: 1.75,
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
