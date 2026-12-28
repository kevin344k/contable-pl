// Cálculos de facturación electrónica compartidos entre la UI (vista previa)
// y el servidor (emisión). Sin dependencias de Node ni de Prisma.

export type CodigoIva = "0" | "4" | "5" | "6" | "7";

export const OPCIONES_IVA: {
  codigo: CodigoIva;
  tarifa: number;
  label: string;
}[] = [
  { codigo: "4", tarifa: 15, label: "IVA 15%" },
  { codigo: "5", tarifa: 5, label: "IVA 5%" },
  { codigo: "0", tarifa: 0, label: "IVA 0%" },
  { codigo: "7", tarifa: 0, label: "Exento de IVA" },
  { codigo: "6", tarifa: 0, label: "No objeto de IVA" },
];

export const OPCIONES_FORMA_PAGO: { codigo: string; label: string }[] = [
  { codigo: "01", label: "Sin utilización del sistema financiero" },
  { codigo: "20", label: "Otros con utilización del sistema financiero" },
  { codigo: "19", label: "Tarjeta de crédito" },
  { codigo: "16", label: "Tarjeta de débito" },
  { codigo: "17", label: "Dinero electrónico" },
  { codigo: "15", label: "Compensación de deudas" },
  { codigo: "21", label: "Endoso de títulos" },
];

export function opcionIva(codigo: string) {
  return OPCIONES_IVA.find((o) => o.codigo === codigo) ?? OPCIONES_IVA[0];
}

export const redondear2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export type LineaFacturaEntrada = {
  codigoPrincipal?: string;
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
  descuento?: number;
  codigoPorcentajeIva: string;
};

export type LineaFacturaCalculada = {
  codigoPrincipal: string;
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
  descuento: number;
  subtotal: number;
  tarifa: number;
  codigoPorcentajeIva: string;
  valorIva: number;
  total: number;
};

export type GrupoImpuesto = {
  codigo: string;
  tarifa: number;
  baseImponible: number;
  valor: number;
};

export type TotalesFacturaCalculados = {
  lineas: LineaFacturaCalculada[];
  subtotal: number;
  descuento: number;
  iva: number;
  propina: number;
  total: number;
  porTarifa: GrupoImpuesto[];
};

export function calcularTotalesFactura(
  lineas: LineaFacturaEntrada[],
  propina = 0,
): TotalesFacturaCalculados {
  const calculadas: LineaFacturaCalculada[] = lineas.map((linea) => {
    const opcion = opcionIva(linea.codigoPorcentajeIva);
    const cantidad = Number(linea.cantidad) || 0;
    const precioUnitario = Number(linea.precioUnitario) || 0;
    const descuento = Math.max(0, Number(linea.descuento) || 0);
    const bruto = cantidad * precioUnitario;
    const subtotal = redondear2(Math.max(0, bruto - descuento));
    const valorIva = redondear2((subtotal * opcion.tarifa) / 100);
    return {
      codigoPrincipal: (linea.codigoPrincipal ?? "").trim(),
      descripcion: linea.descripcion.trim(),
      cantidad,
      precioUnitario,
      descuento,
      subtotal,
      tarifa: opcion.tarifa,
      codigoPorcentajeIva: opcion.codigo,
      valorIva,
      total: redondear2(subtotal + valorIva),
    };
  });

  const grupos = new Map<string, GrupoImpuesto>();
  let subtotal = 0;
  let descuento = 0;
  let iva = 0;
  for (const l of calculadas) {
    subtotal = redondear2(subtotal + l.subtotal);
    descuento = redondear2(descuento + l.descuento);
    iva = redondear2(iva + l.valorIva);
    const key = `${l.codigoPorcentajeIva}:${l.tarifa}`;
    const actual = grupos.get(key);
    if (actual) {
      actual.baseImponible = redondear2(actual.baseImponible + l.subtotal);
      actual.valor = redondear2(actual.valor + l.valorIva);
    } else {
      grupos.set(key, {
        codigo: l.codigoPorcentajeIva,
        tarifa: l.tarifa,
        baseImponible: l.subtotal,
        valor: l.valorIva,
      });
    }
  }

  const propinaNum = Math.max(0, redondear2(Number(propina) || 0));
  return {
    lineas: calculadas,
    subtotal,
    descuento,
    iva,
    propina: propinaNum,
    total: redondear2(subtotal + iva + propinaNum),
    porTarifa: [...grupos.values()],
  };
}
