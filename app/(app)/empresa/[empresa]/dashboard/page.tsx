import type { Metadata } from "next";
import Link from "next/link";
import {
  ShoppingCart,
  Truck,
  Landmark,
  FileText,
  Plus,
  ArrowRight,
  ClipboardList,
  CircleCheck,
  CircleAlert,
} from "lucide-react";
import { requireEmpresaContabilidad } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { obtenerDashboard } from "@/lib/dashboard";
import { PageHeader } from "@/components/page-header";
import { KpiCard } from "@/components/kpi-card";
import { SeriesChart } from "@/components/series-chart";
import { VencimientoCard } from "@/components/vencimiento-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({
  params,
}: {
  params: Promise<{ empresa: string }>;
}) {
  const { empresa } = await params;
  const { empresa: emp, esContador } = await requireEmpresaContabilidad(empresa);
  const data = await obtenerDashboard(emp.id, emp.identificacion);

  const [ventas, compras] = await Promise.all([
    prisma.venta.findMany({
      where: { empresaId: emp.id },
      orderBy: { fecha: "desc" },
      take: 5,
      include: { cliente: { select: { razonSocial: true } } },
    }),
    prisma.compra.findMany({
      where: { empresaId: emp.id },
      orderBy: { fecha: "desc" },
      take: 5,
      include: { proveedor: { select: { razonSocial: true } } },
    }),
  ]);

  const movimientos = [
    ...ventas.map((v) => ({
      id: `v-${v.id}`,
      fecha: v.fecha,
      tipo: "Venta" as const,
      comprobante: v.numeroComprobante,
      tercero: v.cliente?.razonSocial ?? "Consumidor final",
      total: Number(v.total),
      estado: v.estado,
    })),
    ...compras.map((c) => ({
      id: `c-${c.id}`,
      fecha: c.fecha,
      tipo: "Compra" as const,
      comprobante: c.numeroComprobante,
      tercero: c.proveedor?.razonSocial ?? "Sin proveedor",
      total: Number(c.total),
      estado: c.estado,
    })),
  ]
    .sort((a, b) => b.fecha.getTime() - a.fecha.getTime())
    .slice(0, 8);

  const { kpis, series, vencimiento, estadoMesAnterior, pendientesMesActual, periodo } =
    data;

  const ivaEsCredito = kpis.ivaNeto.tipo === "credito";
  const vencidos =
    estadoMesAnterior.ventasPendientes +
    estadoMesAnterior.comprasPendientes +
    estadoMesAnterior.asientosNoMayorizados;

  return (
    <div>
      <PageHeader
        titulo="Dashboard"
        descripcion={`Resumen de ${emp.razonSocial} · ${periodo.mesLabel}`}
      >
        {esContador && (
          <>
            <Link
              href={`/empresa/${emp.id}/compras/crear`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Plus />
              Nueva compra
            </Link>
            <Link
              href={`/empresa/${emp.id}/ventas/crear`}
              className={buttonVariants({ size: "sm" })}
            >
              <Plus />
              Nueva venta
            </Link>
          </>
        )}
      </PageHeader>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Ventas del mes"
          value={money(kpis.ventas.neto)}
          sub={`IVA ${money(kpis.ventas.iva)}`}
          delta={kpis.ventas.deltaMes}
          icon={<ShoppingCart className="size-4" />}
          tono="primary"
        />
        <KpiCard
          label="Compras del mes"
          value={money(kpis.compras.neto)}
          sub={`IVA ${money(kpis.compras.iva)}`}
          delta={kpis.compras.deltaMes}
          icon={<Truck className="size-4" />}
          tono="warning"
        />
        <KpiCard
          label="IVA neto"
          value={money(kpis.ivaNeto.valor)}
          sub={
            ivaEsCredito
              ? "Crédito tributario a favor"
              : "IVA a pagar en la declaración"
          }
          delta={kpis.ivaNeto.deltaMes}
          icon={<Landmark className="size-4" />}
          tono={ivaEsCredito ? "success" : "destructive"}
        />
        <KpiCard
          label="Retenciones del mes"
          value={money(kpis.retenciones.renta + kpis.retenciones.iva)}
          sub={`Renta ${money(kpis.retenciones.renta)} · IVA ${money(kpis.retenciones.iva)}`}
          delta={kpis.retenciones.deltaMes}
          icon={<FileText className="size-4" />}
          tono="success"
        />
      </div>

      {/* Gráfico + estado */}
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <SeriesChart series={series} />
        </div>

        <div className="flex flex-col gap-4">
          <VencimientoCard vencimiento={vencimiento} />

          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="size-4 text-muted-foreground" />
                Cierre de {estadoMesAnterior.periodo}
              </CardTitle>
              <Badge variant={vencidos === 0 ? "success" : "warning"}>
                {vencidos === 0 ? "Completo" : `${vencidos} pendiente${vencidos === 1 ? "" : "s"}`}
              </Badge>
            </CardHeader>
            <CardContent className="flex flex-col gap-2.5">
              <FilaEstado
                ok={estadoMesAnterior.ventasPendientes === 0}
                texto="Ventas contabilizadas"
                detalle={
                  estadoMesAnterior.ventasPendientes > 0
                    ? `${estadoMesAnterior.ventasPendientes} sin contabilizar`
                    : "Todas"
                }
              />
              <FilaEstado
                ok={estadoMesAnterior.comprasPendientes === 0}
                texto="Compras contabilizadas"
                detalle={
                  estadoMesAnterior.comprasPendientes > 0
                    ? `${estadoMesAnterior.comprasPendientes} sin contabilizar`
                    : "Todas"
                }
              />
              <FilaEstado
                ok={estadoMesAnterior.asientosNoMayorizados === 0}
                texto="Asientos mayorizados"
                detalle={
                  estadoMesAnterior.asientosNoMayorizados > 0
                    ? `${estadoMesAnterior.asientosNoMayorizados} pendientes`
                    : "Sin pendientes"
                }
              />
              {pendientesMesActual.ventasPendientes +
                pendientesMesActual.comprasPendientes >
                0 && (
                <p className="mt-1 rounded-lg bg-muted/60 px-3 py-2 text-[11px] text-muted-foreground">
                  Este mes hay{" "}
                  {pendientesMesActual.ventasPendientes +
                    pendientesMesActual.comprasPendientes}{" "}
                  documento(s) pendientes de contabilizar.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Últimos movimientos */}
      <Card className="mt-4">
        <CardHeader className="flex-row items-center justify-between gap-2">
          <div>
            <CardTitle>Últimos movimientos</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Ventas y compras más recientes de la empresa.
            </p>
          </div>
          <Link
            href={`/empresa/${emp.id}/ventas`}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            Ver todo
            <ArrowRight className="size-3" />
          </Link>
        </CardHeader>
        <CardContent className="px-0 pb-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Fecha</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Comprobante</TableHead>
                <TableHead>Tercero</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="pr-5 text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {movimientos.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="pl-5 text-muted-foreground tabular-nums whitespace-nowrap">
                    {fechaCorta(m.fecha)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={m.tipo === "Venta" ? "default" : "warning"}>
                      {m.tipo}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {m.comprobante}
                  </TableCell>
                  <TableCell className="max-w-[220px] truncate">
                    {m.tercero}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        m.estado === "CONTABILIZADA"
                          ? "success"
                          : m.estado === "PENDIENTE"
                            ? "warning"
                            : "muted"
                      }
                    >
                      {m.estado === "CONTABILIZADA"
                        ? "Contabilizada"
                        : m.estado === "PENDIENTE"
                          ? "Pendiente"
                          : "Anulada"}
                    </Badge>
                  </TableCell>
                  <TableCell className="pr-5 text-right font-mono text-xs tabular-nums">
                    {money(m.total)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function FilaEstado({
  ok,
  texto,
  detalle,
}: {
  ok: boolean;
  texto: string;
  detalle: string;
}) {
  return (
    <div className="flex items-center gap-2.5 text-sm">
      {ok ? (
        <CircleCheck className="size-4 shrink-0 text-[var(--success)]" />
      ) : (
        <CircleAlert className="size-4 shrink-0 text-[var(--warning)]" />
      )}
      <span className="flex-1 text-[13px]">{texto}</span>
      <span className="text-[11px] text-muted-foreground">{detalle}</span>
    </div>
  );
}
