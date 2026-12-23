// Plantilla de plan de cuentas simplificado (R1 ampliado).
// Parte de códigos reales del catálogo SCVS (con sus ancestros) y agrega una
// cuenta base propia de costo de ventas (510113) para que la empresa tenga un
// plan corto, entendible y editable: puede modificar nombres, desactivar
// cuentas, crear subcuentas propias o ampliar al catálogo SCVS completo (445).

import {
  CATALOGO_SCVS,
  type EntradaCatalogoScvs,
} from "./catalogo-scvs";

/**
 * Códigos SCVS que forman la plantilla simplificada. Los ancestros se incluyen
 * automáticamente al construir el catálogo.
 */
export const CODIGOS_PLAN_SIMPLIFICADO = [
  // Activo corriente
  "10101", // Efectivo y equivalentes (caja/bancos)
  "1010208", // Otras cuentas por cobrar
  "101020502", // Cuentas por cobrar clientes
  "1010306", // Inventario de mercadería
  "1010501", // Crédito tributario IVA
  "1010502", // Crédito tributario renta (retenciones a clientes)
  // Activo no corriente
  "1020101", // Terrenos
  "1020102", // Edificios
  "1020105", // Muebles y enseres
  "1020106", // Maquinaria y equipo
  "1020108", // Equipo de computación
  "1020109", // Vehículos y equipo de transporte
  "1020112", // Depreciación acumulada PPE
  "1020402", // Marcas, patentes y similares
  "1020404", // Amortización acumulada intangible
  "1020406", // Otros intangibles
  // Pasivo corriente
  "2010301", // Cuentas por pagar proveedores locales
  "2010401", // Obligaciones con instituciones financieras locales
  "2010701", // Con la administración tributaria (IVA y retenciones)
  "2010702", // Impuesto a la renta por pagar
  "2010703", // Con el IESS
  "2010704", // Beneficios de ley a empleados
  "2010705", // Participación trabajadores por pagar
  "2010706", // Dividendos por pagar
  // Pasivo no corriente
  "2020201", // Cuentas y documentos por pagar locales (largo plazo)
  "2020301", // Obligaciones con instituciones financieras locales (largo plazo)
  // Patrimonio
  "30101", // Capital suscrito o asignado
  "30401", // Reserva legal
  "30601", // Ganancias acumuladas
  "30602", // Pérdidas acumuladas
  "30701", // Ganancia neta del periodo
  "30702", // Pérdida neta del periodo
  // Ingresos
  "4101", // Venta de bienes
  "4102", // Prestación de servicios
  "4109", // Otros ingresos de actividades ordinarias
  "4305", // Otras rentas
  // Costos
  "5101", // Materiales utilizados o productos vendidos (agrupación)
  // Gastos
  "520101", // Sueldos, salarios y demás remuneraciones
  "520102", // Aportes a la seguridad social
  "520103", // Beneficios sociales e indemnizaciones
  "520105", // Honorarios, comisiones y dietas
  "520108", // Mantenimiento y reparaciones
  "520109", // Arrendamiento operativo
  "520110", // Comisiones
  "520111", // Promoción y publicidad
  "520112", // Combustibles
  "520114", // Seguros y reaseguros
  "520115", // Transporte
  "520117", // Gastos de viaje
  "520118", // Agua, energía, luz y telecomunicaciones
  "520119", // Notarios y registradores
  "520128", // Otros gastos
] as const;

/** Cuenta base propia de la plantilla simplificada (no existe en el SCVS). */
const ENTRADA_COSTO_VENTAS: EntradaCatalogoScvs = {
  codigo: "510113",
  nombre: "COSTO DE VENTAS",
  padreCodigo: "5101",
  nivel: 3,
  tipo: "COSTO",
  naturaleza: "DEUDORA",
  seccion: "RESULTADO_INTEGRAL",
  imputable: true,
  activa: true,
  signoScvs: "P",
  tipoScvs: "D",
};

function construirCatalogoSimplificado(): EntradaCatalogoScvs[] {
  const porCodigo = new Map(CATALOGO_SCVS.map((e) => [e.codigo, e]));
  const incluidos = new Set<string>();

  const agregarConAncestros = (codigo: string) => {
    let actual = porCodigo.get(codigo);
    while (actual) {
      if (incluidos.has(actual.codigo)) break;
      incluidos.add(actual.codigo);
      actual = actual.padreCodigo
        ? porCodigo.get(actual.padreCodigo)
        : undefined;
    }
  };

  for (const codigo of CODIGOS_PLAN_SIMPLIFICADO) {
    if (!porCodigo.has(codigo)) {
      throw new Error(
        `El código ${codigo} de la plantilla simplificada no existe en el catálogo SCVS.`,
      );
    }
    agregarConAncestros(codigo);
  }

  const base = CATALOGO_SCVS.filter((e) => incluidos.has(e.codigo));
  const conCostoVentas = incluidos.has("5101")
    ? [...base, ENTRADA_COSTO_VENTAS]
    : base;

  return conCostoVentas.sort((a, b) => a.codigo.localeCompare(b.codigo));
}

export const CATALOGO_SIMPLIFICADO: EntradaCatalogoScvs[] =
  construirCatalogoSimplificado();

export const PLAN_CUENTAS_META = {
  SIMPLIFICADO: {
    etiqueta: "Plan simplificado",
    descripcion:
      "Plantilla corta basada en el catálogo SCVS, editable: puedes modificar nombres, desactivar cuentas y agregar subcuentas propias.",
    total: CATALOGO_SIMPLIFICADO.length,
  },
  COMPLETO_SCVS: {
    etiqueta: "Catálogo SCVS completo",
    descripcion:
      "Catálogo oficial completo de la Superintendencia de Compañías (NIIF), editable y ampliable con cuentas propias.",
    total: CATALOGO_SCVS.length,
  },
} as const;

export type PlanCuentasValor = keyof typeof PLAN_CUENTAS_META;
