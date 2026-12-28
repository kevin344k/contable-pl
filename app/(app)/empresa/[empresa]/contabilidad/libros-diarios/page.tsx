import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { BookOpen, CheckCircle2, Plus, Search, X } from "lucide-react";
import { requireEmpresaContabilidad } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  LibroDiarioCliente,
  type AsientoLista,
} from "@/components/libro-diario";
import {
  ORIGENES_ASIENTO,
  ORIGEN_ASIENTO_LABEL,
  formatearNumeroAsiento,
  type OrigenAsientoValor,
} from "@/lib/reglas-contables";
import { TIPO_CUENTA_LABEL, type TipoCuentaValor } from "@/lib/cuentas";
import { aNumero, cn, fechaCorta, money } from "@/lib/format";

export const metadata: Metadata = { title: "Libro diario" };

const ESTADOS = ["CONTABILIZADO", "ANULADO"] as const;
type EstadoAsiento = (typeof ESTADOS)[number];

type Filtros = {
  q: string;
  estado?: EstadoAsiento;
  origen?: OrigenAsientoValor;
  cuenta?: number;
};

export default async function LibroDiarioPage({
  params,
  searchParams,
}: {
  params: Promise<{ empresa: string }>;
  searchParams: Promise<{
    q?: string;
    estado?: string;
    origen?: string;
    vista?: string;
    cuenta?: string;
    creado?: string;
    asiento?: string;
  }>;
}) {
  const { empresa } = await params;
  const sp = await searchParams;
  const { empresa: emp, esContador } = await requireEmpresaContabilidad(empresa);
  if (!esContador) notFound();

  const base = `/empresa/${emp.id}/contabilidad/libros-diarios`;
  const vista = sp.vista === "mayor" ? "mayor" : "diario";

  const q = (sp.q ?? "").trim();
  const estado = ESTADOS.includes(sp.estado as EstadoAsiento)
    ? (sp.estado as EstadoAsiento)
    : undefined;
  const origen = ORIGENES_ASIENTO.includes(sp.origen as OrigenAsientoValor)
    ? (sp.origen as OrigenAsientoValor)
    : undefined;
  const cuentaNum = Number(sp.cuenta);
  const cuenta =
    Number.isInteger(cuentaNum) && cuentaNum > 0 ? cuentaNum : undefined;

  const asientoCreado = Number(sp.asiento);
  const mensajeCreado =
    sp.creado === "1"
      ? Number.isInteger(asientoCreado) && asientoCreado > 0
        ? `Asiento ${formatearNumeroAsiento(asientoCreado)} creado correctamente en el libro diario.`
        : "Asiento contable creado correctamente."
      : null;

  return (
    <div>
      <PageHeader
        titulo="Libro diario"
        descripcion="Asientos contables de la empresa —generados desde ventas, compras y gastos o creados a mano— con su libro mayor por cuenta."
      >
        <Link href={`${base}/nuevo`} className={buttonVariants({ size: "sm" })}>
          <Plus />
          Nuevo asiento
        </Link>
      </PageHeader>

      {mensajeCreado && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] px-3 py-2.5 text-xs text-[var(--success)]">
          <CheckCircle2 className="size-4" />
          {mensajeCreado}
        </div>
      )}

      <div className="mb-4 inline-flex rounded-lg border border-border bg-card p-1">
        <Link
          href={base}
          className={cn(
            "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
            vista === "diario"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          Libro diario
        </Link>
        <Link
          href={`${base}?vista=mayor`}
          className={cn(
            "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
            vista === "mayor"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          Libro mayor
        </Link>
      </div>

      {vista === "diario" ? (
        <VistaDiario
          empresaId={emp.id}
          base={base}
          filtros={{ q, estado, origen }}
        />
      ) : (
        <VistaMayor empresaId={emp.id} base={base} cuentaId={cuenta} />
      )}
    </div>
  );
}

async function VistaDiario({
  empresaId,
  base,
  filtros,
}: {
  empresaId: number;
  base: string;
  filtros: Filtros;
}) {
  const { q, estado, origen } = filtros;
  const where: Prisma.AsientoWhereInput = { empresaId };
  if (estado) where.estado = estado;
  if (origen) where.origen = origen;
  if (q) {
    const or: Prisma.AsientoWhereInput[] = [
      { concepto: { contains: q, mode: "insensitive" } },
      {
        detalles: {
          some: {
            cuenta: {
              OR: [
                { codigo: { contains: q } },
                { nombre: { contains: q, mode: "insensitive" } },
              ],
            },
          },
        },
      },
      { detalles: { some: { tercero: { contains: q, mode: "insensitive" } } } },
      { detalles: { some: { documento: { contains: q, mode: "insensitive" } } } },
    ];
    const numero = Number(q);
    if (Number.isInteger(numero) && numero > 0) or.push({ numero });
    where.OR = or;
  }

  const asientos = await prisma.asiento.findMany({
    where,
    orderBy: [{ fecha: "desc" }, { numero: "desc" }],
    take: 100,
    include: {
      detalles: {
        orderBy: { id: "asc" },
        include: {
          cuenta: { select: { id: true, codigo: true, nombre: true } },
          centroCosto: { select: { nombre: true } },
        },
      },
    },
  });

  const lista: AsientoLista[] = asientos.map((a) => {
    const lineas = a.detalles.map((d) => ({
      cuentaId: d.cuenta.id,
      cuenta: d.cuenta.codigo,
      nombre: d.cuenta.nombre,
      centroCosto: d.centroCosto?.nombre ?? null,
      tercero: d.tercero,
      documento: d.documento,
      debe: aNumero(d.debe),
      haber: aNumero(d.haber),
    }));
    const totalDebe =
      Math.round(lineas.reduce((s, l) => s + l.debe, 0) * 100) / 100;
    const totalHaber =
      Math.round(lineas.reduce((s, l) => s + l.haber, 0) * 100) / 100;
    return {
      id: a.id,
      numero: formatearNumeroAsiento(a.numero),
      fecha: fechaCorta(a.fecha),
      concepto: a.concepto,
      estado: a.estado,
      origen: a.origen,
      origenLabel: ORIGEN_ASIENTO_LABEL[a.origen as OrigenAsientoValor] ?? a.origen,
      lineas,
      totalDebe,
      totalHaber,
    };
  });

  const contabilizados = lista.filter((a) => a.estado === "CONTABILIZADO");
  const totalDebe =
    Math.round(contabilizados.reduce((s, a) => s + a.totalDebe, 0) * 100) / 100;
  const totalHaber =
    Math.round(contabilizados.reduce((s, a) => s + a.totalHaber, 0) * 100) / 100;
  const anulados = lista.length - contabilizados.length;
  const hayFiltros = Boolean(q || estado || origen);

  return (
    <div>
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">Asientos</p>
            <p className="mt-1 font-mono text-lg font-semibold">{lista.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">
              Total debe (contabilizados)
            </p>
            <p className="mt-1 font-mono text-lg font-semibold">
              {money(totalDebe)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">
              Total haber (contabilizados)
            </p>
            <p className="mt-1 font-mono text-lg font-semibold">
              {money(totalHaber)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">Anulados</p>
            <p className="mt-1 font-mono text-lg font-semibold">{anulados}</p>
          </CardContent>
        </Card>
      </div>

      <form className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Concepto, cuenta, tercero o n.º…"
            className="h-9 w-64 rounded-lg border border-input bg-card pr-3 pl-8 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
          />
        </div>
        <select
          name="estado"
          defaultValue={estado ?? ""}
          className="h-9 rounded-lg border border-input bg-card px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
        >
          <option value="">Todos los estados</option>
          <option value="CONTABILIZADO">Contabilizados</option>
          <option value="ANULADO">Anulados</option>
        </select>
        <select
          name="origen"
          defaultValue={origen ?? ""}
          className="h-9 rounded-lg border border-input bg-card px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
        >
          <option value="">Todos los orígenes</option>
          {ORIGENES_ASIENTO.map((o) => (
            <option key={o} value={o}>
              {ORIGEN_ASIENTO_LABEL[o]}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Filtrar
        </button>
        {hayFiltros && (
          <Link
            href={base}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
            Limpiar
          </Link>
        )}
      </form>

      <Card>
        <CardContent className="px-0 pb-0">
          {lista.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
              <div className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
                <BookOpen className="size-5" />
              </div>
              <p className="text-sm font-medium">
                {hayFiltros
                  ? "No hay asientos con esos filtros"
                  : "Aún no hay asientos en el libro diario"}
              </p>
              <p className="text-xs text-muted-foreground">
                {hayFiltros
                  ? "Prueba con otro concepto, cuenta, estado u origen."
                  : "Crea un asiento manual o genera los diarios a partir de los documentos contabilizados."}
              </p>
              {!hayFiltros && (
                <Link
                  href={`${base.replace(/\/libros-diarios$/, "")}/generador-diarios`}
                  className="mt-1 text-xs font-medium text-primary hover:underline"
                >
                  Ir a Generar diarios
                </Link>
              )}
            </div>
          ) : (
            <LibroDiarioCliente empresaId={empresaId} asientos={lista} />
          )}
        </CardContent>
      </Card>

      {lista.length === 100 && (
        <p className="mt-3 text-center text-[11px] text-muted-foreground">
          Mostrando los últimos 100 asientos. Usa los filtros para acotar.
        </p>
      )}
    </div>
  );
}

async function VistaMayor({
  empresaId,
  base,
  cuentaId,
}: {
  empresaId: number;
  base: string;
  cuentaId?: number;
}) {
  const conMovimiento = await prisma.asientoDetalle.findMany({
    where: { asiento: { empresaId, estado: "CONTABILIZADO" } },
    distinct: ["cuentaId"],
    select: { cuentaId: true },
  });
  const ids = conMovimiento.map((c) => c.cuentaId);
  const cuentas = await prisma.cuentaContable.findMany({
    where: {
      empresaId,
      OR: [
        { id: { in: ids } },
        ...(cuentaId ? [{ id: cuentaId }] : []),
      ],
    },
    orderBy: { codigo: "asc" },
    select: {
      id: true,
      codigo: true,
      nombre: true,
      tipo: true,
      naturaleza: true,
    },
  });
  const seleccionada = cuentas.find((c) => c.id === cuentaId) ?? null;

  const movimientos = seleccionada
    ? await prisma.asientoDetalle.findMany({
        where: {
          cuentaId: seleccionada.id,
          asiento: { empresaId, estado: "CONTABILIZADO" },
        },
        orderBy: [
          { asiento: { fecha: "asc" } },
          { asiento: { numero: "asc" } },
          { id: "asc" },
        ],
        include: {
          asiento: {
            select: {
              numero: true,
              fecha: true,
              concepto: true,
            },
          },
          centroCosto: { select: { nombre: true } },
        },
      })
    : [];

  const esAcreedora = seleccionada?.naturaleza === "ACREEDORA";
  let saldo = 0;
  const filas: {
    id: number;
    fecha: string;
    numero: string;
    concepto: string;
    tercero: string | null;
    centroCosto: string | null;
    debe: number;
    haber: number;
    saldo: number;
  }[] = [];
  for (const m of movimientos) {
    const debe = aNumero(m.debe);
    const haber = aNumero(m.haber);
    saldo =
      Math.round(
        (saldo + (esAcreedora ? haber - debe : debe - haber)) * 100,
      ) / 100;
    filas.push({
      id: m.id,
      fecha: fechaCorta(m.asiento.fecha),
      numero: formatearNumeroAsiento(m.asiento.numero),
      concepto: m.asiento.concepto,
      tercero: m.tercero,
      centroCosto: m.centroCosto?.nombre ?? null,
      debe,
      haber,
      saldo,
    });
  }
  const totalDebe =
    Math.round(filas.reduce((s, f) => s + f.debe, 0) * 100) / 100;
  const totalHaber =
    Math.round(filas.reduce((s, f) => s + f.haber, 0) * 100) / 100;
  const saldoFinal = Math.round((totalDebe - totalHaber) * 100) / 100;

  return (
    <div>
      <Card className="mb-4">
        <CardContent className="p-4">
          <form className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="vista" value="mayor" />
            <div className="flex min-w-[260px] flex-1 flex-col gap-1.5">
              <label
                htmlFor="mayor-cuenta"
                className="text-[11px] font-medium text-muted-foreground"
              >
                Cuenta contable
              </label>
              <select
                id="mayor-cuenta"
                name="cuenta"
                defaultValue={seleccionada?.id ?? ""}
                className="h-9 w-full rounded-lg border border-input bg-card px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
              >
                <option value="">Selecciona una cuenta…</option>
                {cuentas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.codigo} · {c.nombre}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Ver mayor
            </button>
          </form>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Se muestran las cuentas con movimientos contabilizados. Los asientos
            anulados no suman.
          </p>
        </CardContent>
      </Card>

      {!seleccionada ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 px-6 py-14 text-center">
            <div className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
              <BookOpen className="size-5" />
            </div>
            <p className="text-sm font-medium">
              {cuentas.length === 0
                ? "Aún no hay movimientos contabilizados"
                : "Selecciona una cuenta para ver su libro mayor"}
            </p>
            <p className="text-xs text-muted-foreground">
              {cuentas.length === 0
                ? "Cuando generes los diarios o crees asientos, aquí podrás consultar los movimientos y el saldo por cuenta."
                : "Elige una cuenta en la lista para ver sus movimientos, totales y saldo acumulado."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="sm:col-span-2 xl:col-span-1">
              <CardContent className="p-4">
                <p className="text-[11px] text-muted-foreground">Cuenta</p>
                <p className="mt-1 font-mono text-sm font-semibold">
                  {seleccionada.codigo}
                </p>
                <p className="mt-0.5 truncate text-xs font-medium">
                  {seleccionada.nombre}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  <Badge variant="outline">
                    {TIPO_CUENTA_LABEL[seleccionada.tipo as TipoCuentaValor] ??
                      seleccionada.tipo}
                  </Badge>
                  <Badge variant="secondary">
                    {seleccionada.naturaleza === "ACREEDORA"
                      ? "Acreedora"
                      : "Deudora"}
                  </Badge>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] text-muted-foreground">Total debe</p>
                <p className="mt-1 font-mono text-lg font-semibold">
                  {money(totalDebe)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] text-muted-foreground">Total haber</p>
                <p className="mt-1 font-mono text-lg font-semibold">
                  {money(totalHaber)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] text-muted-foreground">
                  Saldo final{" "}
                  {saldoFinal > 0
                    ? "(deudor)"
                    : saldoFinal < 0
                      ? "(acreedor)"
                      : ""}
                </p>
                <p className="mt-1 font-mono text-lg font-semibold">
                  {money(Math.abs(saldoFinal))}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardContent className="px-0 pb-0">
              {filas.length === 0 ? (
                <div className="px-6 py-10 text-center text-sm text-muted-foreground">
                  La cuenta no tiene movimientos contabilizados.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-5">Fecha</TableHead>
                      <TableHead>Asiento</TableHead>
                      <TableHead>Concepto</TableHead>
                      <TableHead>Tercero</TableHead>
                      <TableHead>Centro costo</TableHead>
                      <TableHead className="text-right">Debe</TableHead>
                      <TableHead className="text-right">Haber</TableHead>
                      <TableHead className="pr-5 text-right">Saldo</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filas.map((f) => (
                      <TableRow key={f.id}>
                        <TableCell className="pl-5 whitespace-nowrap text-muted-foreground tabular-nums">
                          {f.fecha}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {f.numero}
                        </TableCell>
                        <TableCell className="max-w-[260px] truncate text-[13px]">
                          {f.concepto}
                        </TableCell>
                        <TableCell className="max-w-[160px] truncate text-xs text-muted-foreground">
                          {f.tercero ?? "—"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {f.centroCosto ?? "—"}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs tabular-nums">
                          {f.debe ? money(f.debe) : "—"}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs tabular-nums">
                          {f.haber ? money(f.haber) : "—"}
                        </TableCell>
                        <TableCell className="pr-5 text-right font-mono text-xs tabular-nums">
                          {money(f.saldo)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <tfoot>
                    <TableRow className="bg-muted/40 font-semibold hover:bg-muted/40">
                      <TableCell colSpan={5} className="pl-5 text-xs">
                        Totales
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {money(totalDebe)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {money(totalHaber)}
                      </TableCell>
                      <TableCell className="pr-5 text-right font-mono text-xs tabular-nums">
                        {money(
                          esAcreedora ? totalHaber - totalDebe : totalDebe - totalHaber,
                        )}
                      </TableCell>
                    </TableRow>
                  </tfoot>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
      <p className="mt-3 text-center text-[11px] text-muted-foreground">
        Libro mayor de la cuenta seleccionada ·{" "}
        <Link href={base} className="text-primary hover:underline">
          volver al libro diario
        </Link>
      </p>
    </div>
  );
}
