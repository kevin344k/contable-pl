import { prisma } from "./prisma";
import { aNumero, MESES } from "./format";
import { ahoraEcuador } from "./tiempo";
import { vencimientoSRI } from "./sri";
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

export async function obtenerDashboard(empresaId: number, ruc: string) {
  const hoy = ahoraEcuador();
  const anio = hoy.getFullYear();
  const mes = hoy.getMonth();
  const desde = new Date(anio - 1, 0, 1);
  const hasta = new Date(anio, mes + 1, 1);

  const rango = { gte: desde, lt: hasta };

  const mesAnt = mes === 0 ? 11 : mes - 1;
  const anioAnt = mes === 0 ? anio - 1 : anio;
  const anioAnterior = anio - 1;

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
      new Date(anioAnt, mesAnt, 1),
      new Date(anioAnt, mesAnt + 1, 1),
    ),
  ]);

  // KPIs del mes actual
  const ventasNeto = suma(ventas, "subtotal", anio, mes);
  const ventasIva = suma(ventas, "iva", anio, mes);
  const ventasNetoAnt = suma(ventas, "subtotal", anioAnt, mesAnt);
  const ventasNetoAnioAnt = suma(ventas, "subtotal", anioAnterior, mes);

  const comprasNeto = suma(compras, "subtotal", anio, mes);
  const comprasIva = suma(compras, "iva", anio, mes);
  const comprasNetoAnt = suma(compras, "subtotal", anioAnt, mesAnt);
  const comprasNetoAnioAnt = suma(compras, "subtotal", anioAnterior, mes);

  const ivaNeto = ventasIva - comprasIva;
  const ivaNetoAnt =
    suma(ventas, "iva", anioAnt, mesAnt) -
    suma(compras, "iva", anioAnt, mesAnt);

  const retRenta = suma(ventas, "retRenta", anio, mes);
  const retIva = suma(ventas, "retIva", anio, mes);
  const retTotalAnt =
    suma(ventas, "retRenta", anioAnt, mesAnt) +
    suma(ventas, "retIva", anioAnt, mesAnt);

  // Serie de 12 meses (año actual vs año anterior)
  const serie = (filas: Fila[], campo: "subtotal", anioSerie: number) =>
    Array.from({ length: 12 }, (_, m) => suma(filas, campo, anioSerie, m));

  const series = {
    meses: MESES,
    ventasActual: serie(ventas, "subtotal", anio),
    ventasAnterior: serie(ventas, "subtotal", anioAnterior),
    comprasActual: serie(compras, "subtotal", anio),
    comprasAnterior: serie(compras, "subtotal", anioAnterior),
  };

  const vencimiento = vencimientoSRI(ruc, hoy);

  const estadoMesAnterior = {
    periodo: `${MESES[mesAnt]} ${anioAnt}`,
    ventasPendientes: contarPendientes(ventas, anioAnt, mesAnt),
    comprasPendientes: contarPendientes(compras, anioAnt, mesAnt),
    asientosNoMayorizados,
  };

  const pendientesMesActual = {
    ventasPendientes: contarPendientes(ventas, anio, mes),
    comprasPendientes: contarPendientes(compras, anio, mes),
  };

  return {
    periodo: {
      mesActual: `${anio}-${String(mes + 1).padStart(2, "0")}`,
      mesLabel: `${MESES[mes]} ${anio}`,
      mesAnterior: `${mesAnt + 1}`,
      anio,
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
