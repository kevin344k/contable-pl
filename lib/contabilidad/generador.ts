import { Prisma, type Gasto, type OrigenAsiento } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { aNumero, fechaCorta, money } from "@/lib/format";
import {
  TIPO_CUENTA_LABEL,
  definicionCuentaPorDefecto,
  type TipoCuentaValor,
  type UsoCuentaValor,
} from "@/lib/cuentas";
import {
  CUENTA_GASTO_POR_CATEGORIA,
  cuentaGastoPorCategoria,
} from "@/lib/reglas-contables";
import { tipoComprobanteLabel } from "@/lib/documentos";

type Db = Prisma.TransactionClient;

type CuentaCtx = {
  id: number;
  codigo: string;
  nombre: string;
  tipo: string;
  activa: boolean;
  imputable: boolean;
};

type Contexto = {
  db: Db;
  empresaId: number;
  parametros: Map<UsoCuentaValor, CuentaCtx>;
  cuentas: Map<string, CuentaCtx>;
  cuentasPorId: Map<number, CuentaCtx>;
  siguienteNumero: number;
};

export type LineaEntrada = {
  cuentaId: number;
  debe: number;
  haber: number;
  centroCostoId?: number | null;
  tercero?: string | null;
  documento?: string | null;
};

type Borrador = {
  fecha: Date;
  concepto: string;
  origen: OrigenAsiento;
  origenId: number | null;
  lineas: LineaEntrada[];
};

export type ResultadoGeneracion =
  | { ok: true; asientoId: number; numero: number; creado: boolean }
  | { ok: false; error: string };

export type ErrorGeneracion = {
  tipo: OrigenAsiento;
  referencia: string;
  error: string;
};

export type ResultadoPendientes = {
  generados: number;
  errores: ErrorGeneracion[];
};

const cent = (n: number) => Math.round(n * 100);

// ───────────────────────── Contexto y validaciones ─────────────────────────

async function cargarContexto(db: Db, empresaId: number): Promise<Contexto> {
  const [params, cuentas, ultimo] = await Promise.all([
    db.parametroCuenta.findMany({
      where: { empresaId },
      include: {
        cuenta: {
          select: {
            id: true,
            codigo: true,
            nombre: true,
            tipo: true,
            activa: true,
            imputable: true,
          },
        },
      },
    }),
    db.cuentaContable.findMany({
      where: { empresaId },
      select: {
        id: true,
        codigo: true,
        nombre: true,
        tipo: true,
        activa: true,
        imputable: true,
      },
    }),
    db.asiento.findFirst({
      where: { empresaId },
      orderBy: { numero: "desc" },
      select: { numero: true },
    }),
  ]);

  const parametros = new Map<UsoCuentaValor, CuentaCtx>();
  for (const p of params) parametros.set(p.uso as UsoCuentaValor, p.cuenta);

  const porCodigo = new Map<string, CuentaCtx>();
  const porId = new Map<number, CuentaCtx>();
  for (const c of cuentas) {
    porCodigo.set(c.codigo, c);
    porId.set(c.id, c);
  }

  return {
    db,
    empresaId,
    parametros,
    cuentas: porCodigo,
    cuentasPorId: porId,
    siguienteNumero: (ultimo?.numero ?? 0) + 1,
  };
}

type ResultadoCuenta =
  | { ok: true; cuenta: CuentaCtx }
  | { ok: false; error: string };

/** Valida la cuenta asignada a un uso por defecto: existe, activa, imputable y del tipo correcto. */
function exigirUso(ctx: Contexto, uso: UsoCuentaValor): ResultadoCuenta {
  const def = definicionCuentaPorDefecto(uso);
  const etiqueta = def?.etiqueta ?? uso;
  const cuenta = ctx.parametros.get(uso);
  if (!cuenta) {
    return {
      ok: false,
      error: `Falta configurar la cuenta por defecto «${etiqueta}». Configúrala en Contabilidad → Plan de cuentas → Cuentas por defecto.`,
    };
  }
  if (!cuenta.activa) {
    return {
      ok: false,
      error: `La cuenta por defecto «${etiqueta}» (${cuenta.codigo} ${cuenta.nombre}) está inactiva. Actívala o cambia la asignación en Cuentas por defecto.`,
    };
  }
  if (!cuenta.imputable) {
    return {
      ok: false,
      error: `La cuenta por defecto «${etiqueta}» (${cuenta.codigo} ${cuenta.nombre}) es de agrupación y no recibe movimientos. Asigna una cuenta imputable en Cuentas por defecto.`,
    };
  }
  if (def && !def.tipos.includes(cuenta.tipo as TipoCuentaValor)) {
    return {
      ok: false,
      error: `La cuenta por defecto «${etiqueta}» (${cuenta.codigo} ${cuenta.nombre}) es de tipo ${
        TIPO_CUENTA_LABEL[cuenta.tipo as TipoCuentaValor] ?? cuenta.tipo
      } y no corresponde a ese uso.`,
    };
  }
  return { ok: true, cuenta };
}

function exigirCuentaGasto(ctx: Contexto, categoria: string): ResultadoCuenta {
  const ref = cuentaGastoPorCategoria(categoria);
  const cuenta = ctx.cuentas.get(ref.codigo);
  if (!cuenta) {
    return {
      ok: false,
      error: `No existe en el plan de cuentas la cuenta ${ref.codigo} (${ref.nombre}) para la categoría «${categoria}» de gastos.`,
    };
  }
  if (!cuenta.activa) {
    return {
      ok: false,
      error: `La cuenta de gasto ${cuenta.codigo} ${cuenta.nombre} (categoría «${categoria}») está inactiva. Actívala para contabilizar gastos de esa categoría.`,
    };
  }
  if (!cuenta.imputable) {
    return {
      ok: false,
      error: `La cuenta de gasto ${cuenta.codigo} ${cuenta.nombre} (categoría «${categoria}») es de agrupación y no recibe movimientos.`,
    };
  }
  if (cuenta.tipo !== "GASTO") {
    return {
      ok: false,
      error: `La cuenta ${cuenta.codigo} ${cuenta.nombre} no es una cuenta de gasto.`,
    };
  }
  return { ok: true, cuenta };
}

/** Valida partida doble: al menos 2 líneas, una sola columna por línea y debe = haber. */
export function validarLineas(
  lineas: LineaEntrada[],
):
  | { ok: true; totalDebe: number; totalHaber: number }
  | { ok: false; error: string } {
  if (lineas.length < 2) {
    return { ok: false, error: "El asiento debe tener al menos dos líneas." };
  }
  let totalDebe = 0;
  let totalHaber = 0;
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    const rawDebe = Number(l.debe);
    const rawHaber = Number(l.haber);
    if (!Number.isFinite(rawDebe) || !Number.isFinite(rawHaber)) {
      return { ok: false, error: `La línea ${i + 1} tiene un valor inválido.` };
    }
    const d = cent(rawDebe);
    const h = cent(rawHaber);
    if (d < 0 || h < 0) {
      return {
        ok: false,
        error: `La línea ${i + 1} no puede tener valores negativos.`,
      };
    }
    if (d === 0 && h === 0) {
      return {
        ok: false,
        error: `La línea ${i + 1} debe tener un valor en el debe o en el haber.`,
      };
    }
    if (d > 0 && h > 0) {
      return {
        ok: false,
        error: `La línea ${i + 1} no puede tener valores en el debe y en el haber a la vez.`,
      };
    }
    totalDebe += d;
    totalHaber += h;
  }
  if (totalDebe <= 0) {
    return { ok: false, error: "El asiento no tiene valores." };
  }
  if (totalDebe !== totalHaber) {
    return {
      ok: false,
      error: `El asiento no cuadra: debe ${money(totalDebe / 100)} y haber ${money(totalHaber / 100)}.`,
    };
  }
  return { ok: true, totalDebe: totalDebe / 100, totalHaber: totalHaber / 100 };
}

/**
 * Verifica que cada línea use una cuenta de la empresa, activa, imputable y
 * (si viene) un centro de costo de la empresa que esté activo. Es la última
 * barrera antes de guardar: ningún asiento puede ir contra cuentas inactivas
 * o de agrupación.
 */
async function validarCuentasYCentros(
  ctx: Contexto,
  lineas: LineaEntrada[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  const centrosIds = [
    ...new Set(
      lineas
        .map((l) => l.centroCostoId)
        .filter((v): v is number => typeof v === "number" && v > 0),
    ),
  ];
  let centros = new Map<number, { nombre: string; activo: boolean }>();
  if (centrosIds.length > 0) {
    const filas = await ctx.db.centroCosto.findMany({
      where: { empresaId: ctx.empresaId, id: { in: centrosIds } },
      select: { id: true, nombre: true, activo: true },
    });
    centros = new Map(filas.map((c) => [c.id, c]));
  }

  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    const cuenta = ctx.cuentasPorId.get(l.cuentaId);
    if (!cuenta) {
      return {
        ok: false,
        error: `La línea ${i + 1} usa una cuenta que no pertenece a esta empresa.`,
      };
    }
    if (!cuenta.activa) {
      return {
        ok: false,
        error: `La línea ${i + 1} usa la cuenta ${cuenta.codigo} ${cuenta.nombre}, que está inactiva.`,
      };
    }
    if (!cuenta.imputable) {
      return {
        ok: false,
        error: `La línea ${i + 1} usa la cuenta ${cuenta.codigo} ${cuenta.nombre}, que es de agrupación y no recibe movimientos.`,
      };
    }
    if (l.centroCostoId != null) {
      if (!Number.isInteger(l.centroCostoId) || l.centroCostoId <= 0) {
        return {
          ok: false,
          error: `La línea ${i + 1} tiene un centro de costo inválido.`,
        };
      }
      const centro = centros.get(l.centroCostoId);
      if (!centro) {
        return {
          ok: false,
          error: `La línea ${i + 1} usa un centro de costo que no pertenece a esta empresa.`,
        };
      }
      if (!centro.activo) {
        return {
          ok: false,
          error: `La línea ${i + 1} usa el centro de costo «${centro.nombre}», que está inactivo.`,
        };
      }
    }
  }
  return { ok: true };
}

async function insertarAsiento(
  ctx: Contexto,
  borrador: Borrador,
): Promise<ResultadoGeneracion> {
  const v = validarLineas(borrador.lineas);
  if (!v.ok) return v;

  const cuentasOk = await validarCuentasYCentros(ctx, borrador.lineas);
  if (!cuentasOk.ok) return cuentasOk;

  const numero = ctx.siguienteNumero;
  try {
    const asiento = await ctx.db.asiento.create({
      data: {
        empresaId: ctx.empresaId,
        numero,
        fecha: borrador.fecha,
        concepto: borrador.concepto,
        estado: "CONTABILIZADO",
        origen: borrador.origen,
        origenId: borrador.origenId,
        detalles: {
          create: borrador.lineas.map((l) => ({
            cuentaId: l.cuentaId,
            centroCostoId: l.centroCostoId ?? null,
            debe: cent(l.debe) / 100,
            haber: cent(l.haber) / 100,
            tercero: l.tercero?.trim() || null,
            documento: l.documento?.trim() || null,
          })),
        },
      },
      select: { id: true, numero: true },
    });
    ctx.siguienteNumero = numero + 1;
    return { ok: true, asientoId: asiento.id, numero: asiento.numero, creado: true };
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      return {
        ok: false,
        error:
          "No se pudo guardar el asiento por un conflicto de numeración. Intenta nuevamente.",
      };
    }
    throw e;
  }
}

// ───────────────────────── Borradores por documento ─────────────────────────

type VentaParaAsiento = Prisma.VentaGetPayload<{
  include: { cliente: { select: { razonSocial: true } } };
}>;

type CompraParaAsiento = Prisma.CompraGetPayload<{
  include: { proveedor: { select: { razonSocial: true } } };
}>;

type ResultadoBorrador =
  | { ok: true; borrador: Borrador }
  | { ok: false; error: string };

/**
 * Regla de venta:
 *  - Debe: CLIENTES / CAJA / BANCOS según forma de pago (neto a cobrar).
 *  - Debe: RET_RENTA_VENTAS y RET_IVA_VENTAS si hubo retenciones.
 *  - Haber: VENTAS_BIENES o VENTAS_SERVICIOS según tipo de ingreso (subtotal).
 *  - Haber: IVA_VENTAS (IVA).
 *  - Las notas de crédito invierten debe y haber.
 */
function borradorVenta(
  ctx: Contexto,
  venta: VentaParaAsiento,
): ResultadoBorrador {
  if (venta.estado !== "CONTABILIZADA") {
    return {
      ok: false,
      error: "Solo se genera asiento para ventas en estado Contabilizada.",
    };
  }
  const subtotal = cent(aNumero(venta.subtotal));
  const iva = cent(aNumero(venta.iva));
  const total = subtotal + iva;
  const retRenta = cent(aNumero(venta.retRenta));
  const retIva = cent(aNumero(venta.retIva));
  if (cent(aNumero(venta.total)) !== total) {
    return {
      ok: false,
      error: `El total de la venta ${venta.numeroComprobante} no coincide con subtotal + IVA.`,
    };
  }
  if (subtotal <= 0) {
    return {
      ok: false,
      error: `La venta ${venta.numeroComprobante} no tiene subtotal.`,
    };
  }
  const neto = total - retRenta - retIva;
  if (neto < 0) {
    return {
      ok: false,
      error: `Las retenciones de la venta ${venta.numeroComprobante} superan su total.`,
    };
  }

  const usoCobro: UsoCuentaValor =
    venta.formaPago === "CAJA"
      ? "CAJA"
      : venta.formaPago === "BANCO"
        ? "BANCOS"
        : "CLIENTES";
  const cCobro = exigirUso(ctx, usoCobro);
  if (!cCobro.ok) return cCobro;

  const usoIngreso: UsoCuentaValor =
    venta.tipoIngreso === "SERVICIOS" ? "VENTAS_SERVICIOS" : "VENTAS_BIENES";
  const cIngreso = exigirUso(ctx, usoIngreso);
  if (!cIngreso.ok) return cIngreso;

  let cIva: CuentaCtx | null = null;
  if (iva > 0) {
    const r = exigirUso(ctx, "IVA_VENTAS");
    if (!r.ok) return r;
    cIva = r.cuenta;
  }
  let cRetRenta: CuentaCtx | null = null;
  if (retRenta > 0) {
    const r = exigirUso(ctx, "RET_RENTA_VENTAS");
    if (!r.ok) return r;
    cRetRenta = r.cuenta;
  }
  let cRetIva: CuentaCtx | null = null;
  if (retIva > 0) {
    const r = exigirUso(ctx, "RET_IVA_VENTAS");
    if (!r.ok) return r;
    cRetIva = r.cuenta;
  }

  const tercero = venta.cliente?.razonSocial ?? "Consumidor final";
  const documento = venta.numeroComprobante;
  const base = { tercero, documento };
  const lineas: LineaEntrada[] = [];
  if (neto > 0) {
    lineas.push({ cuentaId: cCobro.cuenta.id, debe: neto / 100, haber: 0, ...base });
  }
  if (retRenta > 0 && cRetRenta) {
    lineas.push({ cuentaId: cRetRenta.id, debe: retRenta / 100, haber: 0, ...base });
  }
  if (retIva > 0 && cRetIva) {
    lineas.push({ cuentaId: cRetIva.id, debe: retIva / 100, haber: 0, ...base });
  }
  lineas.push({
    cuentaId: cIngreso.cuenta.id,
    debe: 0,
    haber: subtotal / 100,
    ...base,
  });
  if (iva > 0 && cIva) {
    lineas.push({ cuentaId: cIva.id, debe: 0, haber: iva / 100, ...base });
  }

  const esNotaCredito = venta.tipoComprobante === "NOTA_CREDITO";
  const finales = esNotaCredito
    ? lineas.map((l) => ({ ...l, debe: l.haber, haber: l.debe }))
    : lineas;

  return {
    ok: true,
    borrador: {
      fecha: venta.fecha,
      concepto: `${
        esNotaCredito ? "Nota de crédito" : tipoComprobanteLabel(venta.tipoComprobante)
      } ${venta.numeroComprobante} · ${tercero}`,
      origen: "VENTA",
      origenId: venta.id,
      lineas: finales,
    },
  };
}

/**
 * Regla de compra:
 *  - Debe: INVENTARIO (subtotal) e IVA_COMPRAS (IVA deducible).
 *    Si la compra no es deducible, el IVA se suma al costo (INVENTARIO).
 *  - Haber: PROVEEDORES / CAJA / BANCOS según forma de pago (neto a pagar).
 *  - Haber: RET_RENTA_COMPRAS y RET_IVA_COMPRAS si hubo retenciones.
 */
function borradorCompra(
  ctx: Contexto,
  compra: CompraParaAsiento,
): ResultadoBorrador {
  if (compra.estado !== "CONTABILIZADA") {
    return {
      ok: false,
      error: "Solo se genera asiento para compras en estado Contabilizada.",
    };
  }
  const subtotal = cent(aNumero(compra.subtotal));
  const iva = cent(aNumero(compra.iva));
  const total = subtotal + iva;
  const retRenta = cent(aNumero(compra.retRenta));
  const retIva = cent(aNumero(compra.retIva));
  if (cent(aNumero(compra.total)) !== total) {
    return {
      ok: false,
      error: `El total de la compra ${compra.numeroComprobante} no coincide con subtotal + IVA.`,
    };
  }
  if (subtotal <= 0) {
    return {
      ok: false,
      error: `La compra ${compra.numeroComprobante} no tiene subtotal.`,
    };
  }
  const neto = total - retRenta - retIva;
  if (neto < 0) {
    return {
      ok: false,
      error: `Las retenciones de la compra ${compra.numeroComprobante} superan su total.`,
    };
  }

  const cInventario = exigirUso(ctx, "INVENTARIO");
  if (!cInventario.ok) return cInventario;

  let cIva: CuentaCtx | null = null;
  if (iva > 0 && compra.deducible) {
    const r = exigirUso(ctx, "IVA_COMPRAS");
    if (!r.ok) return r;
    cIva = r.cuenta;
  }

  const usoPago: UsoCuentaValor =
    compra.formaPago === "CAJA"
      ? "CAJA"
      : compra.formaPago === "BANCO"
        ? "BANCOS"
        : "PROVEEDORES";
  const cPago = exigirUso(ctx, usoPago);
  if (!cPago.ok) return cPago;

  let cRetRenta: CuentaCtx | null = null;
  if (retRenta > 0) {
    const r = exigirUso(ctx, "RET_RENTA_COMPRAS");
    if (!r.ok) return r;
    cRetRenta = r.cuenta;
  }
  let cRetIva: CuentaCtx | null = null;
  if (retIva > 0) {
    const r = exigirUso(ctx, "RET_IVA_COMPRAS");
    if (!r.ok) return r;
    cRetIva = r.cuenta;
  }

  const tercero = compra.proveedor?.razonSocial ?? "Sin proveedor";
  const documento = compra.numeroComprobante;
  const base = { tercero, documento };
  const costoDebe = (subtotal + (iva > 0 && !compra.deducible ? iva : 0)) / 100;
  const lineas: LineaEntrada[] = [
    { cuentaId: cInventario.cuenta.id, debe: costoDebe, haber: 0, ...base },
  ];
  if (iva > 0 && cIva) {
    lineas.push({ cuentaId: cIva.id, debe: iva / 100, haber: 0, ...base });
  }
  if (neto > 0) {
    lineas.push({ cuentaId: cPago.cuenta.id, debe: 0, haber: neto / 100, ...base });
  }
  if (retRenta > 0 && cRetRenta) {
    lineas.push({ cuentaId: cRetRenta.id, debe: 0, haber: retRenta / 100, ...base });
  }
  if (retIva > 0 && cRetIva) {
    lineas.push({ cuentaId: cRetIva.id, debe: 0, haber: retIva / 100, ...base });
  }

  // Nota de crédito de compra: revierte el asiento de una compra normal
  // (invierte debe y haber). Se contabiliza como ajuste/reverso, no como una
  // compra normal.
  const esNotaCredito = compra.tipoComprobante === "NOTA_CREDITO";
  const finales = esNotaCredito
    ? lineas.map((l) => ({ ...l, debe: l.haber, haber: l.debe }))
    : lineas;

  return {
    ok: true,
    borrador: {
      fecha: compra.fecha,
      concepto: `${esNotaCredito ? "Nota de crédito" : tipoComprobanteLabel(compra.tipoComprobante)} ${compra.numeroComprobante} · ${tercero}`,
      origen: "COMPRA",
      origenId: compra.id,
      lineas: finales,
    },
  };
}

/**
 * Regla de gasto:
 *  - Debe: cuenta de gasto SCVS según la categoría (ver CUENTA_GASTO_POR_CATEGORIA)
 *    e IVA_COMPRAS (IVA deducible). Si el gasto no es deducible, el IVA se suma
 *    al gasto.
 *  - Haber: CAJA o BANCOS según forma de pago (total).
 */
function borradorGasto(ctx: Contexto, gasto: Gasto): ResultadoBorrador {
  if (gasto.estado !== "CONTABILIZADA") {
    return {
      ok: false,
      error: "Solo se genera asiento para gastos en estado Contabilizada.",
    };
  }
  const subtotal = cent(aNumero(gasto.subtotal));
  const iva = cent(aNumero(gasto.iva));
  const total = subtotal + iva;
  if (cent(aNumero(gasto.total)) !== total) {
    return {
      ok: false,
      error: `El total del gasto «${gasto.concepto}» no coincide con subtotal + IVA.`,
    };
  }
  if (subtotal <= 0) {
    return { ok: false, error: `El gasto «${gasto.concepto}» no tiene subtotal.` };
  }

  const cGasto = exigirCuentaGasto(ctx, gasto.categoria);
  if (!cGasto.ok) return cGasto;

  let cIva: CuentaCtx | null = null;
  if (iva > 0 && gasto.deducible) {
    const r = exigirUso(ctx, "IVA_COMPRAS");
    if (!r.ok) return r;
    cIva = r.cuenta;
  }

  const cPago = exigirUso(ctx, gasto.formaPago === "BANCO" ? "BANCOS" : "CAJA");
  if (!cPago.ok) return cPago;

  const gastoDebe = (subtotal + (iva > 0 && !gasto.deducible ? iva : 0)) / 100;
  const lineas: LineaEntrada[] = [
    { cuentaId: cGasto.cuenta.id, debe: gastoDebe, haber: 0 },
  ];
  if (iva > 0 && cIva) {
    lineas.push({ cuentaId: cIva.id, debe: iva / 100, haber: 0 });
  }
  lineas.push({ cuentaId: cPago.cuenta.id, debe: 0, haber: total / 100 });

  return {
    ok: true,
    borrador: {
      fecha: gasto.fecha,
      concepto: `Gasto · ${gasto.concepto}`,
      origen: "GASTO",
      origenId: gasto.id,
      lineas,
    },
  };
}

// ───────────────────────── API pública ─────────────────────────

async function buscarAsientoExistente(
  db: Db,
  empresaId: number,
  origen: OrigenAsiento,
  origenId: number,
) {
  return db.asiento.findFirst({
    where: { empresaId, origen, origenId, estado: "CONTABILIZADO" },
    select: { id: true, numero: true },
  });
}

export async function generarAsientoVenta(
  empresaId: number,
  ventaId: number,
  db: Db = prisma,
): Promise<ResultadoGeneracion> {
  const existente = await buscarAsientoExistente(db, empresaId, "VENTA", ventaId);
  if (existente) {
    return { ok: true, asientoId: existente.id, numero: existente.numero, creado: false };
  }
  const venta = await db.venta.findFirst({
    where: { id: ventaId, empresaId },
    include: { cliente: { select: { razonSocial: true } } },
  });
  if (!venta) return { ok: false, error: "La venta no existe en esta empresa." };
  const ctx = await cargarContexto(db, empresaId);
  const r = borradorVenta(ctx, venta);
  if (!r.ok) return r;
  return insertarAsiento(ctx, r.borrador);
}

export async function generarAsientoCompra(
  empresaId: number,
  compraId: number,
  db: Db = prisma,
): Promise<ResultadoGeneracion> {
  const existente = await buscarAsientoExistente(db, empresaId, "COMPRA", compraId);
  if (existente) {
    return { ok: true, asientoId: existente.id, numero: existente.numero, creado: false };
  }
  const compra = await db.compra.findFirst({
    where: { id: compraId, empresaId },
    include: { proveedor: { select: { razonSocial: true } } },
  });
  if (!compra) return { ok: false, error: "La compra no existe en esta empresa." };
  const ctx = await cargarContexto(db, empresaId);
  const r = borradorCompra(ctx, compra);
  if (!r.ok) return r;
  return insertarAsiento(ctx, r.borrador);
}

export async function generarAsientoGasto(
  empresaId: number,
  gastoId: number,
  db: Db = prisma,
): Promise<ResultadoGeneracion> {
  const existente = await buscarAsientoExistente(db, empresaId, "GASTO", gastoId);
  if (existente) {
    return { ok: true, asientoId: existente.id, numero: existente.numero, creado: false };
  }
  const gasto = await db.gasto.findFirst({ where: { id: gastoId, empresaId } });
  if (!gasto) return { ok: false, error: "El gasto no existe en esta empresa." };
  const ctx = await cargarContexto(db, empresaId);
  const r = borradorGasto(ctx, gasto);
  if (!r.ok) return r;
  return insertarAsiento(ctx, r.borrador);
}

export async function eliminarAsientosDeOrigen(
  db: Db,
  empresaId: number,
  origen: OrigenAsiento,
  origenId: number,
) {
  await db.asiento.deleteMany({ where: { empresaId, origen, origenId } });
}

export async function crearAsientoManual(
  empresaId: number,
  datos: { fecha: Date; concepto: string; lineas: LineaEntrada[] },
  db: Db = prisma,
): Promise<ResultadoGeneracion> {
  const ctx = await cargarContexto(db, empresaId);
  return insertarAsiento(ctx, {
    fecha: datos.fecha,
    concepto: datos.concepto,
    origen: "MANUAL",
    origenId: null,
    lineas: datos.lineas,
  });
}

async function documentosPendientes(empresaId: number, db: Db) {
  const [ventas, compras, gastos, existentes] = await Promise.all([
    db.venta.findMany({
      where: { empresaId, estado: "CONTABILIZADA" },
      include: { cliente: { select: { razonSocial: true } } },
      orderBy: [{ fecha: "asc" }, { id: "asc" }],
    }),
    db.compra.findMany({
      where: { empresaId, estado: "CONTABILIZADA" },
      include: { proveedor: { select: { razonSocial: true } } },
      orderBy: [{ fecha: "asc" }, { id: "asc" }],
    }),
    db.gasto.findMany({
      where: { empresaId, estado: "CONTABILIZADA" },
      orderBy: [{ fecha: "asc" }, { id: "asc" }],
    }),
    db.asiento.findMany({
      where: {
        empresaId,
        estado: "CONTABILIZADO",
        origen: { in: ["VENTA", "COMPRA", "GASTO"] },
      },
      select: { origen: true, origenId: true },
    }),
  ]);
  const conAsiento = new Set(
    existentes.map((a) => `${a.origen}:${a.origenId ?? ""}`),
  );
  return {
    ventas: ventas.filter((v) => !conAsiento.has(`VENTA:${v.id}`)),
    compras: compras.filter((c) => !conAsiento.has(`COMPRA:${c.id}`)),
    gastos: gastos.filter((g) => !conAsiento.has(`GASTO:${g.id}`)),
  };
}

export async function contarPendientes(empresaId: number) {
  const p = await documentosPendientes(empresaId, prisma);
  return {
    ventas: p.ventas.length,
    compras: p.compras.length,
    gastos: p.gastos.length,
    total: p.ventas.length + p.compras.length + p.gastos.length,
  };
}

/**
 * Genera los asientos de todos los documentos contabilizados que aún no
 * tienen asiento (ventas, compras y gastos) en una sola transacción.
 */
export async function generarPendientes(
  empresaId: number,
): Promise<ResultadoPendientes> {
  const p = await documentosPendientes(empresaId, prisma);
  if (p.ventas.length + p.compras.length + p.gastos.length === 0) {
    return { generados: 0, errores: [] };
  }

  const errores: ErrorGeneracion[] = [];
  let generados = 0;

  await prisma.$transaction(
    async (tx) => {
      const ctx = await cargarContexto(tx, empresaId);
      const procesar = async (
        tipo: OrigenAsiento,
        referencia: string,
        r: ResultadoBorrador,
      ) => {
        if (!r.ok) {
          errores.push({ tipo, referencia, error: r.error });
          return;
        }
        const g = await insertarAsiento(ctx, r.borrador);
        if (g.ok) {
          if (g.creado) generados++;
        } else {
          errores.push({ tipo, referencia, error: g.error });
        }
      };
      for (const v of p.ventas) {
        await procesar("VENTA", v.numeroComprobante, borradorVenta(ctx, v));
      }
      for (const c of p.compras) {
        await procesar("COMPRA", c.numeroComprobante, borradorCompra(ctx, c));
      }
      for (const g of p.gastos) {
        await procesar("GASTO", g.concepto, borradorGasto(ctx, g));
      }
    },
    { timeout: 120_000, maxWait: 15_000 },
  );

  return { generados, errores };
}

// ───────────────────────── Revisión de configuración ─────────────────────────

export type PendienteGenerador = {
  clave: string;
  tipo: OrigenAsiento;
  tipoLabel: string;
  referencia: string;
  fecha: string;
  tercero: string;
  total: number;
};

/**
 * Lista los documentos contabilizados que aún no tienen asiento, en el mismo
 * orden en que los procesa el generador (fecha ascendente), para mostrarlos en
 * la pantalla «Generar diarios».
 */
export async function obtenerPendientesGenerador(empresaId: number) {
  const p = await documentosPendientes(empresaId, prisma);
  const filas: { orden: number; desempate: number; item: PendienteGenerador }[] = [];

  for (const v of p.ventas) {
    filas.push({
      orden: v.fecha.getTime(),
      desempate: v.id,
      item: {
        clave: `VENTA-${v.id}`,
        tipo: "VENTA",
        tipoLabel: "Venta",
        referencia: v.numeroComprobante,
        fecha: fechaCorta(v.fecha),
        tercero: v.cliente?.razonSocial ?? "Consumidor final",
        total: aNumero(v.total),
      },
    });
  }
  for (const c of p.compras) {
    filas.push({
      orden: c.fecha.getTime(),
      desempate: c.id,
      item: {
        clave: `COMPRA-${c.id}`,
        tipo: "COMPRA",
        tipoLabel: "Compra",
        referencia: c.numeroComprobante,
        fecha: fechaCorta(c.fecha),
        tercero: c.proveedor?.razonSocial ?? "Sin proveedor",
        total: aNumero(c.total),
      },
    });
  }
  for (const g of p.gastos) {
    filas.push({
      orden: g.fecha.getTime(),
      desempate: g.id,
      item: {
        clave: `GASTO-${g.id}`,
        tipo: "GASTO",
        tipoLabel: "Gasto",
        referencia: g.concepto,
        fecha: fechaCorta(g.fecha),
        tercero: g.categoria,
        total: aNumero(g.total),
      },
    });
  }

  filas.sort((a, b) => a.orden - b.orden || a.desempate - b.desempate);
  const asientos = await prisma.asiento.count({
    where: { empresaId, estado: "CONTABILIZADO" },
  });

  return {
    items: filas.map((f) => f.item),
    totales: {
      ventas: p.ventas.length,
      compras: p.compras.length,
      gastos: p.gastos.length,
      total: p.ventas.length + p.compras.length + p.gastos.length,
    },
    asientos,
  };
}

/**
 * Cuenta documentos contabilizados de un rango de fechas que todavía no tienen
 * asiento contable. El dashboard lo usa como «asientos no mayorizados» del mes
 * anterior: mientras existan, el cierre de ese mes está incompleto.
 */
export async function contarDocumentosSinAsientoEnRango(
  empresaId: number,
  desde: Date,
  hasta: Date,
) {
  const rango = { gte: desde, lt: hasta };
  const [ventas, compras, gastos] = await Promise.all([
    prisma.venta.findMany({
      where: { empresaId, estado: "CONTABILIZADA", fecha: rango },
      select: { id: true },
    }),
    prisma.compra.findMany({
      where: { empresaId, estado: "CONTABILIZADA", fecha: rango },
      select: { id: true },
    }),
    prisma.gasto.findMany({
      where: { empresaId, estado: "CONTABILIZADA", fecha: rango },
      select: { id: true },
    }),
  ]);
  const [asientosVenta, asientosCompra, asientosGasto] = await Promise.all([
    prisma.asiento.findMany({
      where: {
        empresaId,
        estado: "CONTABILIZADO",
        origen: "VENTA",
        origenId: { in: ventas.map((v) => v.id) },
      },
      select: { origenId: true },
    }),
    prisma.asiento.findMany({
      where: {
        empresaId,
        estado: "CONTABILIZADO",
        origen: "COMPRA",
        origenId: { in: compras.map((c) => c.id) },
      },
      select: { origenId: true },
    }),
    prisma.asiento.findMany({
      where: {
        empresaId,
        estado: "CONTABILIZADO",
        origen: "GASTO",
        origenId: { in: gastos.map((g) => g.id) },
      },
      select: { origenId: true },
    }),
  ]);
  const conAsiento = new Set<string>([
    ...asientosVenta.map((a) => `VENTA:${a.origenId}`),
    ...asientosCompra.map((a) => `COMPRA:${a.origenId}`),
    ...asientosGasto.map((a) => `GASTO:${a.origenId}`),
  ]);
  return (
    ventas.filter((v) => !conAsiento.has(`VENTA:${v.id}`)).length +
    compras.filter((c) => !conAsiento.has(`COMPRA:${c.id}`)).length +
    gastos.filter((g) => !conAsiento.has(`GASTO:${g.id}`)).length
  );
}

export type ChequeoCuenta = {
  clave: string;
  etiqueta: string;
  detalle: string;
  cuenta: { codigo: string; nombre: string } | null;
  ok: boolean;
  problema?: string;
};

const USOS_GENERADOR: UsoCuentaValor[] = [
  "CLIENTES",
  "PROVEEDORES",
  "CAJA",
  "BANCOS",
  "VENTAS_BIENES",
  "VENTAS_SERVICIOS",
  "IVA_VENTAS",
  "IVA_COMPRAS",
  "RET_IVA_VENTAS",
  "RET_RENTA_VENTAS",
  "RET_IVA_COMPRAS",
  "RET_RENTA_COMPRAS",
  "INVENTARIO",
];

/**
 * Revisa que las cuentas por defecto y las cuentas de gasto por categoría que
 * usará el generador existan, estén activas, sean imputables y del tipo
 * correcto. Sirve para avisar en la pantalla «Generar diarios».
 */
export async function revisarConfiguracionGenerador(empresaId: number) {
  const ctx = await cargarContexto(prisma, empresaId);
  const usos: ChequeoCuenta[] = USOS_GENERADOR.map((uso) => {
    const def = definicionCuentaPorDefecto(uso);
    const r = exigirUso(ctx, uso);
    const cuenta = ctx.parametros.get(uso) ?? null;
    return {
      clave: uso,
      etiqueta: def?.etiqueta ?? uso,
      detalle: def?.descripcion ?? "",
      cuenta: cuenta ? { codigo: cuenta.codigo, nombre: cuenta.nombre } : null,
      ok: r.ok,
      problema: r.ok ? undefined : r.error,
    };
  });

  const gastos: ChequeoCuenta[] = Object.entries(CUENTA_GASTO_POR_CATEGORIA).map(
    ([categoria, ref]) => {
      const r = exigirCuentaGasto(ctx, categoria);
      const cuenta = ctx.cuentas.get(ref.codigo) ?? null;
      return {
        clave: `GASTO_${categoria}`,
        etiqueta: `Gastos · ${categoria}`,
        detalle: `Cuenta SCVS ${ref.codigo} ${ref.nombre}`,
        cuenta: cuenta ? { codigo: cuenta.codigo, nombre: cuenta.nombre } : null,
        ok: r.ok,
        problema: r.ok ? undefined : r.error,
      };
    },
  );

  const problemas = [...usos, ...gastos]
    .filter((c) => !c.ok)
    .map((c) => c.problema ?? `${c.etiqueta}: configuración inválida`);

  return { ok: problemas.length === 0, usos, gastos, problemas };
}
