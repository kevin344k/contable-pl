import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { FileText, Search, X } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fechaCorta, money } from "@/lib/format";
import { porcentajeTexto, redondear2 } from "@/lib/retenciones";

export type FiltrosRetenciones = {
  q?: string;
  desde?: string;
  hasta?: string;
};

export type TipoReporteRetenciones = "VENTAS" | "COMPRAS";

type Fila = {
  id: number;
  fecha: Date;
  numeroComprobante: string;
  tercero: string;
  subtotal: number;
  iva: number;
  retRenta: number;
  retIva: number;
  retRentaPct: number | null;
  retIvaPct: number | null;
  retRentaTipo: { codigo: string; descripcion: string } | null;
  retIvaTipo: { codigo: string; descripcion: string } | null;
};

type Grupo = {
  impuesto: "RENTA" | "IVA";
  codigo: string;
  descripcion: string;
  pct: number | null;
  docs: number;
  base: number;
  monto: number;
};

function fechaValida(valor?: string) {
  if (!valor || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
  return valor;
}

function etiquetaTipo(
  tipo: { codigo: string; descripcion: string } | null,
  pct: number | null,
) {
  if (!tipo && pct === null) return "Monto manual";
  const partes: string[] = [];
  if (pct !== null) partes.push(porcentajeTexto(pct));
  if (tipo) partes.push(tipo.codigo);
  return partes.join(" · ");
}

const SELECT_TIPO = { select: { codigo: true, descripcion: true } } as const;

/**
 * Reporte de retenciones aplicadas en ventas o compras (R2).
 * Los totales se calculan sobre los mismos montos y porcentajes guardados en
 * cada documento, de modo que el reporte reconcilia con el histórico aunque
 * el catálogo de tipos cambie después.
 */
export async function ReporteRetenciones({
  empresaId,
  tipo,
  filtros,
  vistaParam,
  limpiarHref,
}: {
  empresaId: number;
  tipo: TipoReporteRetenciones;
  filtros: FiltrosRetenciones;
  /** Valor de `?vista=` a conservar al filtrar (página de Retenciones). */
  vistaParam?: string;
  limpiarHref: string;
}) {
  const esVentas = tipo === "VENTAS";
  const q = (filtros.q ?? "").trim();
  const desde = fechaValida(filtros.desde);
  const hasta = fechaValida(filtros.hasta);
  const hayFiltros = Boolean(q || desde || hasta);

  const rangoFechas: Prisma.DateTimeFilter = {};
  if (desde) rangoFechas.gte = new Date(`${desde}T00:00:00`);
  if (hasta) rangoFechas.lte = new Date(`${hasta}T23:59:59.999`);

  let filas: Fila[];

  if (esVentas) {
    const where: Prisma.VentaWhereInput = {
      empresaId,
      OR: [{ retRenta: { gt: 0 } }, { retIva: { gt: 0 } }],
    };
    if (q) {
      where.AND = [
        {
          OR: [
            { numeroComprobante: { contains: q, mode: "insensitive" } },
            { cliente: { razonSocial: { contains: q, mode: "insensitive" } } },
          ],
        },
      ];
    }
    if (desde || hasta) where.fecha = rangoFechas;

    const ventas = await prisma.venta.findMany({
      where,
      orderBy: [{ fecha: "desc" }, { id: "desc" }],
      include: {
        cliente: { select: { razonSocial: true } },
        retRentaTipo: SELECT_TIPO,
        retIvaTipo: SELECT_TIPO,
      },
    });
    filas = ventas.map((v) => ({
      id: v.id,
      fecha: v.fecha,
      numeroComprobante: v.numeroComprobante,
      tercero: v.cliente?.razonSocial ?? "Consumidor final",
      subtotal: Number(v.subtotal),
      iva: Number(v.iva),
      retRenta: Number(v.retRenta),
      retIva: Number(v.retIva),
      retRentaPct: v.retRentaPct === null ? null : Number(v.retRentaPct),
      retIvaPct: v.retIvaPct === null ? null : Number(v.retIvaPct),
      retRentaTipo: v.retRentaTipo,
      retIvaTipo: v.retIvaTipo,
    }));
  } else {
    const where: Prisma.CompraWhereInput = {
      empresaId,
      OR: [{ retRenta: { gt: 0 } }, { retIva: { gt: 0 } }],
    };
    if (q) {
      where.AND = [
        {
          OR: [
            { numeroComprobante: { contains: q, mode: "insensitive" } },
            { proveedor: { razonSocial: { contains: q, mode: "insensitive" } } },
          ],
        },
      ];
    }
    if (desde || hasta) where.fecha = rangoFechas;

    const compras = await prisma.compra.findMany({
      where,
      orderBy: [{ fecha: "desc" }, { id: "desc" }],
      include: {
        proveedor: { select: { razonSocial: true } },
        retRentaTipo: SELECT_TIPO,
        retIvaTipo: SELECT_TIPO,
      },
    });
    filas = compras.map((c) => ({
      id: c.id,
      fecha: c.fecha,
      numeroComprobante: c.numeroComprobante,
      tercero: c.proveedor?.razonSocial ?? "Sin proveedor",
      subtotal: Number(c.subtotal),
      iva: Number(c.iva),
      retRenta: Number(c.retRenta),
      retIva: Number(c.retIva),
      retRentaPct: c.retRentaPct === null ? null : Number(c.retRentaPct),
      retIvaPct: c.retIvaPct === null ? null : Number(c.retIvaPct),
      retRentaTipo: c.retRentaTipo,
      retIvaTipo: c.retIvaTipo,
    }));
  }

  let totalSubtotal = 0;
  let totalIva = 0;
  let totalRetRenta = 0;
  let totalRetIva = 0;
  const mapaGrupos = new Map<string, Grupo>();

  function acumular(
    impuesto: "RENTA" | "IVA",
    tipoDoc: { codigo: string; descripcion: string } | null,
    pct: number | null,
    base: number,
    monto: number,
  ) {
    if (monto <= 0) return;
    const codigo = tipoDoc?.codigo ?? "—";
    const clave = `${impuesto}|${codigo}|${pct ?? "manual"}`;
    const actual = mapaGrupos.get(clave) ?? {
      impuesto,
      codigo,
      descripcion: tipoDoc?.descripcion ?? "Sin tipo (monto manual)",
      pct,
      docs: 0,
      base: 0,
      monto: 0,
    };
    actual.docs += 1;
    actual.base = redondear2(actual.base + base);
    actual.monto = redondear2(actual.monto + monto);
    mapaGrupos.set(clave, actual);
  }

  for (const f of filas) {
    totalSubtotal = redondear2(totalSubtotal + f.subtotal);
    totalIva = redondear2(totalIva + f.iva);
    totalRetRenta = redondear2(totalRetRenta + f.retRenta);
    totalRetIva = redondear2(totalRetIva + f.retIva);
    if (f.retRenta > 0) {
      acumular("RENTA", f.retRentaTipo, f.retRentaPct, f.subtotal, f.retRenta);
    }
    if (f.retIva > 0) {
      acumular("IVA", f.retIvaTipo, f.retIvaPct, f.iva, f.retIva);
    }
  }
  const totalRetenido = redondear2(totalRetRenta + totalRetIva);
  const grupos = [...mapaGrupos.values()].sort((a, b) => {
    if (a.impuesto !== b.impuesto) return a.impuesto === "RENTA" ? -1 : 1;
    return a.codigo.localeCompare(b.codigo);
  });

  const etiquetaTercero = esVentas ? "Cliente" : "Proveedor";

  return (
    <div>
      {/* Resumen */}
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">
              Documentos con retención
            </p>
            <p className="mt-1 font-mono text-lg font-semibold">{filas.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">Retención de renta</p>
            <p className="mt-1 font-mono text-lg font-semibold">
              {money(totalRetRenta)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">Retención de IVA</p>
            <p className="mt-1 font-mono text-lg font-semibold">
              {money(totalRetIva)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">Total retenido</p>
            <p className="mt-1 font-mono text-lg font-semibold">
              {money(totalRetenido)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filtros */}
      <form className="mb-4 flex flex-wrap items-end gap-2" method="get">
        {vistaParam && <input type="hidden" name="vista" value={vistaParam} />}
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            name="q"
            defaultValue={q}
            placeholder={`Comprobante o ${etiquetaTercero.toLowerCase()}…`}
            aria-label={`Buscar por comprobante o ${etiquetaTercero.toLowerCase()}`}
            className="h-9 w-60 rounded-lg border border-input bg-card pr-3 pl-8 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
          />
        </div>
        <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
          Desde
          <input
            type="date"
            name="desde"
            defaultValue={desde ?? ""}
            className="h-9 rounded-lg border border-input bg-card px-3 text-sm text-foreground shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
          />
        </label>
        <label className="flex flex-col gap-1 text-[11px] text-muted-foreground">
          Hasta
          <input
            type="date"
            name="hasta"
            defaultValue={hasta ?? ""}
            className="h-9 rounded-lg border border-input bg-card px-3 text-sm text-foreground shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
          />
        </label>
        <button
          type="submit"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Filtrar
        </button>
        {hayFiltros && (
          <Link
            href={limpiarHref}
            className="inline-flex h-8 items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
            Limpiar
          </Link>
        )}
      </form>

      {/* Resumen por tipo */}
      <section aria-label="Resumen por tipo de retención" className="mb-5">
        <h2 className="mb-2 text-sm font-semibold tracking-tight">
          Resumen por tipo de retención
        </h2>
        <Card>
          <CardContent className="px-0 pb-0">
            {grupos.length === 0 ? (
              <p className="px-5 py-6 text-center text-xs text-muted-foreground">
                Sin retenciones para resumir con los filtros actuales.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-5">Impuesto</TableHead>
                    <TableHead>Código</TableHead>
                    <TableHead>Descripción</TableHead>
                    <TableHead className="text-right">%</TableHead>
                    <TableHead className="text-right">Documentos</TableHead>
                    <TableHead className="text-right">Base</TableHead>
                    <TableHead className="pr-5 text-right">Monto retenido</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {grupos.map((g) => (
                    <TableRow key={`${g.impuesto}-${g.codigo}-${g.pct ?? "m"}`}>
                      <TableCell className="pl-5">
                        <Badge variant={g.impuesto === "RENTA" ? "default" : "secondary"}>
                          {g.impuesto === "RENTA" ? "Renta" : "IVA"}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{g.codigo}</TableCell>
                      <TableCell className="max-w-[340px] truncate text-[13px]">
                        {g.descripcion}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {porcentajeTexto(g.pct)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums text-muted-foreground">
                        {g.docs}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {money(g.base)}
                      </TableCell>
                      <TableCell className="pr-5 text-right font-mono text-xs font-medium tabular-nums">
                        {money(g.monto)}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-muted/40 font-medium hover:bg-muted/40">
                    <TableCell colSpan={6} className="pl-5 text-xs">
                      Total retenido
                    </TableCell>
                    <TableCell className="pr-5 text-right font-mono text-xs font-semibold tabular-nums">
                      {money(totalRetenido)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Detalle */}
      <section aria-label="Detalle de documentos">
        <h2 className="mb-2 text-sm font-semibold tracking-tight">
          Detalle de {esVentas ? "ventas" : "compras"} con retención
        </h2>
        <Card>
          <CardContent className="px-0 pb-0">
            {filas.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
                <div className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
                  <FileText className="size-5" />
                </div>
                <p className="text-sm font-medium">
                  {hayFiltros
                    ? "No hay retenciones con esos filtros"
                    : `Aún no hay retenciones en ${esVentas ? "ventas" : "compras"}`}
                </p>
                <p className="text-xs text-muted-foreground">
                  {hayFiltros
                    ? "Prueba con otro comprobante, tercero o rango de fechas."
                    : `Registra ${esVentas ? "una venta" : "una compra"} eligiendo un tipo de retención para verla aquí.`}
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-5">Fecha</TableHead>
                    <TableHead>Comprobante</TableHead>
                    <TableHead>{etiquetaTercero}</TableHead>
                    <TableHead className="text-right">Subtotal</TableHead>
                    <TableHead className="text-right">Retención renta</TableHead>
                    <TableHead className="text-right">IVA</TableHead>
                    <TableHead className="text-right">Retención IVA</TableHead>
                    <TableHead className="pr-5 text-right">Total retenido</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filas.map((f) => (
                    <TableRow key={f.id}>
                      <TableCell className="pl-5 whitespace-nowrap text-muted-foreground tabular-nums">
                        {fechaCorta(f.fecha)}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {f.numeroComprobante}
                      </TableCell>
                      <TableCell className="max-w-[220px] truncate">
                        {f.tercero}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {money(f.subtotal)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        <div>{money(f.retRenta)}</div>
                        {f.retRenta > 0 && (
                          <div className="text-[10px] text-muted-foreground">
                            {etiquetaTipo(f.retRentaTipo, f.retRentaPct)}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {money(f.iva)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        <div>{money(f.retIva)}</div>
                        {f.retIva > 0 && (
                          <div className="text-[10px] text-muted-foreground">
                            {etiquetaTipo(f.retIvaTipo, f.retIvaPct)}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="pr-5 text-right font-mono text-xs font-medium tabular-nums">
                        {money(redondear2(f.retRenta + f.retIva))}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-muted/40 font-medium hover:bg-muted/40">
                    <TableCell colSpan={3} className="pl-5 text-xs">
                      Totales ({filas.length} documento{filas.length === 1 ? "" : "s"})
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold tabular-nums">
                      {money(totalSubtotal)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold tabular-nums">
                      {money(totalRetRenta)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold tabular-nums">
                      {money(totalIva)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold tabular-nums">
                      {money(totalRetIva)}
                    </TableCell>
                    <TableCell className="pr-5 text-right font-mono text-xs font-semibold tabular-nums">
                      {money(totalRetenido)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
