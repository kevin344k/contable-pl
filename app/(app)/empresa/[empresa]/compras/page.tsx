import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Plus, Search, Truck, X } from "lucide-react";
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
import { AccionesDocumento } from "@/components/acciones-documento";
import { VerDocumento } from "@/components/ver-documento";
import { vistaAsiento, vistaCompra } from "@/lib/documentos";
import { fechaCorta, money } from "@/lib/format";

export const metadata: Metadata = { title: "Compras" };

const ESTADOS = ["PENDIENTE", "CONTABILIZADA", "ANULADA"] as const;
type Estado = (typeof ESTADOS)[number];

export default async function ComprasPage({
  params,
  searchParams,
}: {
  params: Promise<{ empresa: string }>;
  searchParams: Promise<{ q?: string; estado?: string }>;
}) {
  const { empresa } = await params;
  const sp = await searchParams;
  const { empresa: emp, esContador } = await requireEmpresaContabilidad(empresa);

  const q = (sp.q ?? "").trim();
  const estadoFiltro = ESTADOS.includes(sp.estado as Estado)
    ? (sp.estado as Estado)
    : undefined;

  const where: Prisma.CompraWhereInput = { empresaId: emp.id };
  if (estadoFiltro) where.estado = estadoFiltro;
  if (q) {
    where.OR = [
      { numeroComprobante: { contains: q, mode: "insensitive" } },
      { proveedor: { razonSocial: { contains: q, mode: "insensitive" } } },
    ];
  }

  const compras = await prisma.compra.findMany({
    where,
    orderBy: { fecha: "desc" },
    take: 100,
    include: {
      proveedor: {
        select: {
          razonSocial: true,
          identificacion: true,
          tipoIdentificacion: true,
          correo: true,
          telefono: true,
        },
      },
      retRentaTipo: { select: { codigo: true, descripcion: true } },
      retIvaTipo: { select: { codigo: true, descripcion: true } },
    },
  });

  const asientos = await prisma.asiento.findMany({
    where: {
      empresaId: emp.id,
      estado: "CONTABILIZADO",
      origen: "COMPRA",
      origenId: { in: compras.map((c) => c.id) },
    },
    include: {
      detalles: {
        orderBy: { id: "asc" },
        include: { cuenta: { select: { codigo: true, nombre: true } } },
      },
    },
  });
  const asientoPorCompra = new Map(
    asientos.map((a) => [a.origenId, vistaAsiento(a)]),
  );

  const totales = compras.reduce(
    (acc, c) => {
      acc.subtotal += Number(c.subtotal);
      acc.iva += Number(c.iva);
      acc.total += Number(c.total);
      return acc;
    },
    { subtotal: 0, iva: 0, total: 0 },
  );

  const hayFiltros = Boolean(q || estadoFiltro);

  return (
    <div>
      <PageHeader
        titulo="Compras"
        descripcion="Facturas y comprobantes de compra con su sustento tributario."
      >
        {esContador && (
          <Link
            href={`/empresa/${emp.id}/compras/crear`}
            className={buttonVariants({ size: "sm" })}
          >
            <Plus />
            Nueva compra
          </Link>
        )}
      </PageHeader>

      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">Documentos</p>
            <p className="mt-1 font-mono text-lg font-semibold">
              {compras.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">Subtotal</p>
            <p className="mt-1 font-mono text-lg font-semibold">
              {money(totales.subtotal)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">IVA</p>
            <p className="mt-1 font-mono text-lg font-semibold">
              {money(totales.iva)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">Total</p>
            <p className="mt-1 font-mono text-lg font-semibold">
              {money(totales.total)}
            </p>
          </CardContent>
        </Card>
      </div>

      <form className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Comprobante o proveedor…"
            className="h-9 w-60 rounded-lg border border-input bg-card pr-3 pl-8 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
          />
        </div>
        <select
          name="estado"
          defaultValue={estadoFiltro ?? ""}
          className="h-9 rounded-lg border border-input bg-card px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
        >
          <option value="">Todos los estados</option>
          <option value="PENDIENTE">Pendientes</option>
          <option value="CONTABILIZADA">Contabilizadas</option>
          <option value="ANULADA">Anuladas</option>
        </select>
        <button
          type="submit"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Filtrar
        </button>
        {hayFiltros && (
          <Link
            href={`/empresa/${emp.id}/compras`}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
            Limpiar
          </Link>
        )}
      </form>

      <Card>
        <CardContent className="px-0 pb-0">
          {compras.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
              <div className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
                <Truck className="size-5" />
              </div>
              <p className="text-sm font-medium">
                {hayFiltros ? "No hay compras con esos filtros" : "Aún no hay compras"}
              </p>
              <p className="text-xs text-muted-foreground">
                {hayFiltros
                  ? "Prueba con otro comprobante, proveedor o estado."
                  : esContador
                    ? "Registra la primera compra con el botón «Nueva compra»."
                    : "Cuando tu contador registre compras, aparecerán aquí."}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Fecha</TableHead>
                  <TableHead>Comprobante</TableHead>
                  <TableHead>Proveedor</TableHead>
                  <TableHead className="text-right">Subtotal</TableHead>
                  <TableHead className="text-right">IVA</TableHead>
                  <TableHead className="text-right">Retenciones</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="pr-5 text-right">
                    {esContador ? "Acciones" : "Ver"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {compras.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="pl-5 whitespace-nowrap text-muted-foreground tabular-nums">
                      {fechaCorta(c.fecha)}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {c.numeroComprobante}
                    </TableCell>
                    <TableCell className="max-w-[240px] truncate">
                      {c.proveedor?.razonSocial ?? "Sin proveedor"}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {money(Number(c.subtotal))}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {money(Number(c.iva))}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums text-muted-foreground">
                      {money(Number(c.retRenta) + Number(c.retIva))}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-medium tabular-nums">
                      {money(Number(c.total))}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          c.estado === "CONTABILIZADA"
                            ? "success"
                            : c.estado === "PENDIENTE"
                              ? "warning"
                              : "muted"
                        }
                      >
                        {c.estado === "CONTABILIZADA"
                          ? "Contabilizada"
                          : c.estado === "PENDIENTE"
                            ? "Pendiente"
                            : "Anulada"}
                      </Badge>
                    </TableCell>
                    <TableCell className="pr-5">
                      <div className="flex items-center justify-end gap-1">
                        <VerDocumento
                          documento={vistaCompra(
                            c,
                            asientoPorCompra.get(c.id) ?? null,
                          )}
                        />
                        {esContador && (
                          <AccionesDocumento
                            empresaId={emp.id}
                            tipo="compra"
                            id={c.id}
                            estado={c.estado}
                          />
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {compras.length === 100 && (
        <p className="mt-3 text-center text-[11px] text-muted-foreground">
          Mostrando los últimos 100 documentos. Usa los filtros para acotar.
        </p>
      )}
    </div>
  );
}
