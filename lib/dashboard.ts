import { prisma } from "./prisma";
import { aNumero, MESES, MESES_LARGOS } from "./format";
import { ahoraEcuador } from "./tiempo";
import { vencimientoParaPeriodo } from "./sri";
import { contarDocumentosSinAsientoEnRango } from "./contabilidad/generador";
import { Prisma } from "@prisma/client";

type Fila = {
  fecha: Date;
  subtotal: Prisma.Decimal;
  iva: Prisma.Decimal;
  retRenta: Prisma.Decimal;
  retIva: Prisma.Decimal;
  estado: string;
};

function mesDe(d: Date) {
  return d.getFullYear() * 12 + d.getMonth();
}

function desplazar(anio: number, mes: number, delta: number) {
  const d = new Date(anio, mes + delta, 1);
  return { anio: d.getFullYear(), mes: d.getMonth() };
}

function suma(filas: Fila[], campo: keyof Omit<Fila, "fecha" | "estado">, anio: number, mes: number) {
  let total = 0;
  for (const f of filas) {
    if (f.fecha.getFullYear() === anio && f.fecha.getMonth() === mes) {
      total += aNumero(f[campo]);
    }
  }
  return total;
}

function contarPendientes(filas: Fila[], anio: number, mes: number) {
  return filas.filter(
    (f) =>
      f.estado === "PENDIENTE" &&
      f.fecha.getFullYear() === anio &&
      f.fecha.getMonth() === mes,
  ).length;
}

function delta(actual: number, referencia: number) {
  if (!referencia) return null;
  return ((actual - referencia) / Math.abs(referencia)) * 100;
}

const SELECT = {
  fecha: true,
  subtotal: true,
  iva: true,
  retRenta: true,
  retIva: true,
  estado: true,
} as const;

export async function obtenerDashboard(
  empresaId: number,
  ruc: string,
  periodo?: { anio: number; mes: number },
) {
  const hoy = ahoraEcuador();
  const anioReal = hoy.getFullYear();
  const mesReal = hoy.getMonth();

  // Mes seleccionado (mes 0-based como Date.getMonth()).
  let anio = periodo?.anio ?? anioReal;
  let mes = periodo?.mes ?? mesReal;
  if (
    !Number.isFinite(anio) ||
    !Number.isFinite(mes) ||
    anio > anioReal ||
    (anio === anioReal && mes > mesReal) ||
    mes < 0 ||
    mes > 11
  ) {
    anio = anioReal;
    mes = mesReal;
  }

  const esMesActual = anio === anioReal && mes === mesReal;
  const anterior = desplazar(anio, mes, -1);
  const anioAnterior = anio - 1;

  // Ventana de 12 meses terminando en el mes seleccionado, más los 12 meses
  // previos necesarios para la línea comparativa del año anterior.
  const inicioVentana = desplazar(anio, mes, -11);
  const inicioRango = desplazar(anio, mes, -23);
  const finRango = desplazar(anio, mes, 1);
  const desde = new Date(inicioRango.anio, inicioRango.mes, 1);
  const hasta = new Date(finRango.anio, finRango.mes, 1);
  const rango = { gte: desde, lt: hasta };

  const [ventas, compras, asientosNoMayorizados] = await Promise.all([
    prisma.venta.findMany({
      where: { empresaId, fecha: rango },
      select: SELECT,
      orderBy: { fecha: "asc" },
    }),
    prisma.compra.findMany({
      where: { empresaId, fecha: rango },
      select: SELECT,
      orderBy: { fecha: "asc" },
    }),
    contarDocumentosSinAsientoEnRango(
      empresaId,
      new Date(anio, mes, 1),
      new Date(anio, mes + 1, 1),
    ),
  ]);

  // KPIs del mes seleccionado
  const ventasNeto = suma(ventas, "subtotal", anio, mes);
  const ventasIva = suma(ventas, "iva", anio, mes);
  const ventasNetoAnt = suma(ventas, "subtotal", anterior.anio, anterior.mes);
  const ventasNetoAnioAnt = suma(ventas, "subtotal", anioAnterior, mes);

  const comprasNeto = suma(compras, "subtotal", anio, mes);
  const comprasIva = suma(compras, "iva", anio, mes);
  const comprasNetoAnt = suma(compras, "subtotal", anterior.anio, anterior.mes);
  const comprasNetoAnioAnt = suma(compras, "subtotal", anioAnterior, mes);

  const ivaNeto = ventasIva - comprasIva;
  const ivaNetoAnt =
    suma(ventas, "iva", anterior.anio, anterior.mes) -
    suma(compras, "iva", anterior.anio, anterior.mes);

  const retRenta = suma(ventas, "retRenta", anio, mes);
  const retIva = suma(ventas, "retIva", anio, mes);
  const retTotalAnt =
    suma(ventas, "retRenta", anterior.anio, anterior.mes) +
    suma(ventas, "retIva", anterior.anio, anterior.mes);

  // Serie móvil de 12 meses (del más antiguo al mes seleccionado)
  const ventana = Array.from({ length: 12 }, (_, i) =>
    desplazar(anio, mes, i - 11),
  );
  const series = {
    meses: ventana.map((v) => MESES[v.mes]),
    rangoLabel: `${MESES_LARGOS[inicioVentana.mes]} ${inicioVentana.anio} – ${MESES_LARGOS[mes]} ${anio}`,
    ventasActual: ventana.map((v) => suma(ventas, "subtotal", v.anio, v.mes)),
    ventasAnterior: ventana.map((v) =>
      suma(ventas, "subtotal", v.anio - 1, v.mes),
    ),
    comprasActual: ventana.map((v) => suma(compras, "subtotal", v.anio, v.mes)),
    comprasAnterior: ventana.map((v) =>
      suma(compras, "subtotal", v.anio - 1, v.mes),
    ),
  };

  const baseVencimiento = vencimientoParaPeriodo(ruc, anio, mes + 1, hoy);
  const vencimiento = {
    ...baseVencimiento,
    formularios: [
      { codigo: "104", etiqueta: "IVA" },
      { codigo: "103", etiqueta: "Renta" },
      { codigo: "ATS", etiqueta: "Anexo" },
    ],
  };

  const estadoMesAnterior = {
    periodo: `${MESES[mes]} ${anio}`,
    ventasPendientes: contarPendientes(ventas, anio, mes),
    comprasPendientes: contarPendientes(compras, anio, mes),
    asientosNoMayorizados,
  };

  const pendientesMesActual = {
    ventasPendientes: contarPendientes(ventas, anioReal, mesReal),
    comprasPendientes: contarPendientes(compras, anioReal, mesReal),
  };

  return {
    periodo: {
      mesActual: `${anio}-${String(mes + 1).padStart(2, "0")}`,
      mesLabel: `${MESES[mes]} ${anio}`,
      mesAnterior: `${anterior.mes + 1}`,
      anio,
      mes,
      esMesActual,
    },
    kpis: {
      ventas: {
        neto: ventasNeto,
        iva: ventasIva,
        deltaMes: delta(ventasNeto, ventasNetoAnt),
        deltaAnio: delta(ventasNeto, ventasNetoAnioAnt),
      },
      compras: {
        neto: comprasNeto,
        iva: comprasIva,
        deltaMes: delta(comprasNeto, comprasNetoAnt),
        deltaAnio: delta(comprasNeto, comprasNetoAnioAnt),
      },
      ivaNeto: {
        valor: ivaNeto,
        tipo: ivaNeto < 0 ? ("credito" as const) : ("por_pagar" as const),
        deltaMes: delta(ivaNeto, ivaNetoAnt),
      },
      retenciones: {
        renta: retRenta,
        iva: retIva,
        deltaMes: delta(retRenta + retIva, retTotalAnt),
      },
    },
    series,
    vencimiento,
    estadoMesAnterior,
    pendientesMesActual,
    mesContable: mesDe(hoy),
  };
}

export type DashboardData = Awaited<ReturnType<typeof obtenerDashboard>>;
