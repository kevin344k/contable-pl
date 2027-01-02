import type { Metadata } from "next";
import Link from "next/link";
import {
  ShoppingCart,
  Truck,
  Landmark,
  FileText,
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
import {
  FiltroMesDashboard,
  type OpcionMes,
} from "@/components/filtro-mes-dashboard";
import { ahoraEcuador } from "@/lib/tiempo";
import { VencimientoCard } from "@/components/vencimiento-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn, fechaCorta, MESES_LARGOS, money } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ empresa: string }>;
  searchParams: Promise<{ mes?: string }>;
}) {
  const [{ empresa }, sp] = await Promise.all([params, searchParams]);
  const { empresa: emp } = await requireEmpresaContabilidad(empresa);

  const hoy = ahoraEcuador();
  const anioReal = hoy.getFullYear();
  const mesReal = hoy.getMonth();
  let periodoSeleccionado = { anio: anioReal, mes: mesReal };
  const coincidencia = /^(\d{4})-(\d{2})$/.exec(sp.mes ?? "");
  if (coincidencia) {
    const anio = Number(coincidencia[1]);
    const mes = Number(coincidencia[2]) - 1;
    if (
      anio >= 2000 &&
      anio <= anioReal &&
      mes >= 0 &&
      mes <= 11 &&
      (anio < anioReal || mes <= mesReal)
    ) {
      periodoSeleccionado = { anio, mes };
    }
  }

  const opcionesMes: OpcionMes[] = Array.from({ length: 48 }, (_, i) => {
    const d = new Date(anioReal, mesReal - (47 - i), 1);
    return {
      valor: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      etiqueta: `${MESES_LARGOS[d.getMonth()]} ${d.getFullYear()}`,
    };
  });

  const data = await obtenerDashboard(
    emp.id,
    emp.identificacion,
    periodoSeleccionado,
  );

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
    .slice(0, 6);

  const { kpis, series, vencimiento, estadoMesAnterior, pendientesMesActual, periodo } =
    data;

  const ivaEsCredito = kpis.ivaNeto.tipo === "credito";
  const vencidos =
    estadoMesAnterior.ventasPendientes +
    estadoMesAnterior.comprasPendientes +
    estadoMesAnterior.asientosNoMayorizados;

  return (
    <div>
      <PageHeader titulo="Dashboard">
        <FiltroMesDashboard
          anio={periodo.anio}
          mes={periodo.mes}
          opciones={opcionesMes}
          esMesActual={periodo.esMesActual}
        />
      </PageHeader>

      {/* KPIs + vencimiento + cierre */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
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
        <VencimientoCard vencimiento={vencimiento} />

        <Card className="flex h-full flex-col">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-1 p-3 pb-1.5">
            <CardTitle className="flex items-center gap-1.5 text-xs">
              <ClipboardList className="size-3.5 text-muted-foreground" />
              Cierre de {estadoMesAnterior.periodo}
            </CardTitle>
            <Badge variant={vencidos === 0 ? "success" : "warning"}>
              {vencidos === 0 ? "Completo" : `${vencidos} pendiente${vencidos === 1 ? "" : "s"}`}
            </Badge>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-1.5 p-3 pt-0">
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
              <p className="mt-1 rounded-lg bg-muted/60 px-2.5 py-1.5 text-[10px] leading-snug text-muted-foreground">
                Este mes hay{" "}
                {pendientesMesActual.ventasPendientes +
                  pendientesMesActual.comprasPendientes}{" "}
                documento(s) pendientes de contabilizar.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Gráfico + últimos movimientos */}
      <div className="mt-4 grid items-start gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <SeriesChart series={series} />
        </div>

        <Card className="flex h-full flex-col">
          <CardHeader className="flex-row items-center justify-between gap-2 p-4 pb-2">
            <div>
              <CardTitle>Últimos movimientos</CardTitle>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Ventas y compras recientes.
              </p>
            </div>
            <Link
              href={`/empresa/${emp.id}/ventas`}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
            >
              Ver todo
              <ArrowRight className="size-3" />
            </Link>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col px-4 pb-3 pt-0">
            {movimientos.length === 0 ? (
              <p className="py-6 text-center text-[11px] text-muted-foreground">
                Aún no hay ventas ni compras registradas.
              </p>
            ) : (
              movimientos.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center gap-2.5 border-t border-border/60 py-2 first:border-t-0"
                >
                  <span
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-lg",
                      m.tipo === "Venta"
                        ? "bg-primary/10 text-primary"
                        : "bg-[color-mix(in_oklch,var(--warning)_18%,transparent)] text-[oklch(0.55_0.13_70)] dark:text-[var(--warning)]",
                    )}
                  >
                    {m.tipo === "Venta" ? (
                      <ShoppingCart className="size-3.5" />
                    ) : (
                      <Truck className="size-3.5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-medium leading-tight">
                      {m.tercero}
                    </p>
                    <p className="mt-0.5 truncate text-[10px] leading-tight text-muted-foreground">
                      {fechaCorta(m.fecha)} ·{" "}
                      <span className="font-mono">{m.comprobante}</span>
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-[11px] font-semibold tabular-nums leading-tight">
                      {money(m.total)}
                    </p>
                    <p
                      className={cn(
                        "mt-0.5 text-[9px] leading-tight font-medium",
                        m.estado === "CONTABILIZADA"
                          ? "text-[var(--success)]"
                          : m.estado === "PENDIENTE"
                            ? "text-[oklch(0.55_0.13_70)] dark:text-[var(--warning)]"
                            : "text-muted-foreground",
                      )}
                    >
                      {m.estado === "CONTABILIZADA"
                        ? "Contabilizada"
                        : m.estado === "PENDIENTE"
                          ? "Pendiente"
                          : "Anulada"}
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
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
    <div className="flex items-start gap-1.5">
      {ok ? (
        <CircleCheck className="mt-0.5 size-3.5 shrink-0 text-[var(--success)]" />
      ) : (
        <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-[var(--warning)]" />
      )}
      <div className="min-w-0 flex-1 leading-tight">
        <p className="text-[11px] font-medium">{texto}</p>
        <p className="text-[10px] text-muted-foreground">{detalle}</p>
      </div>
    </div>
  );
}
