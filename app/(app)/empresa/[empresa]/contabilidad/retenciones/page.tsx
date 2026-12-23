import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireEmpresa } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import {
  TiposRetencionCliente,
  type TipoRetencionVista,
} from "@/components/tipos-retencion";
import { ReporteRetenciones } from "@/components/reporte-retenciones";
import { cn } from "@/lib/format";

export const metadata: Metadata = { title: "Retenciones" };

const VISTAS = ["catalogo", "ventas", "compras"] as const;
type Vista = (typeof VISTAS)[number];

const TABS: { id: Vista; label: string }[] = [
  { id: "catalogo", label: "Catálogo de tipos" },
  { id: "ventas", label: "Retenciones en ventas" },
  { id: "compras", label: "Retenciones en compras" },
];

export default async function RetencionesPage({
  params,
  searchParams,
}: {
  params: Promise<{ empresa: string }>;
  searchParams: Promise<{
    vista?: string;
    q?: string;
    desde?: string;
    hasta?: string;
  }>;
}) {
  const { empresa } = await params;
  const sp = await searchParams;
  const { empresa: emp, esContador } = await requireEmpresa(empresa);
  if (!esContador) notFound();

  const vista: Vista = VISTAS.includes(sp.vista as Vista)
    ? (sp.vista as Vista)
    : "catalogo";

  const tipos = await prisma.tipoRetencion.findMany({
    where: { empresaId: emp.id },
    orderBy: { codigo: "asc" },
    include: {
      _count: {
        select: {
          ventasRenta: true,
          ventasIva: true,
          comprasRenta: true,
          comprasIva: true,
        },
      },
    },
  });

  const vistaTipos: TipoRetencionVista[] = tipos
    .map((t) => ({
      id: t.id,
      codigo: t.codigo,
      descripcion: t.descripcion,
      impuesto: t.impuesto === "IVA" ? ("IVA" as const) : ("RENTA" as const),
      porcentaje: Number(t.porcentaje),
      vigenciaDesde: t.vigenciaDesde
        ? t.vigenciaDesde.toISOString().slice(0, 10)
        : null,
      vigenciaHasta: t.vigenciaHasta
        ? t.vigenciaHasta.toISOString().slice(0, 10)
        : null,
      activo: t.activo,
      esBase: t.esBase,
      usos:
        t._count.ventasRenta +
        t._count.ventasIva +
        t._count.comprasRenta +
        t._count.comprasIva,
    }))
    .sort((a, b) => {
      if (a.impuesto !== b.impuesto) return a.impuesto === "RENTA" ? -1 : 1;
      return a.codigo.localeCompare(b.codigo);
    });

  return (
    <div>
      <PageHeader
        titulo="Retenciones"
        descripcion="Catálogo configurable de tipos de retención de renta e IVA y reporte de retenciones aplicadas en ventas y compras."
      />

      <nav
        aria-label="Vistas de retenciones"
        className="mb-4 inline-flex flex-wrap gap-1 rounded-lg border border-border bg-card p-1"
      >
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/empresa/${emp.id}/contabilidad/retenciones?vista=${t.id}`}
            aria-current={vista === t.id ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              vista === t.id
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {vista === "catalogo" ? (
        <>
          <p className="mb-3 text-xs text-muted-foreground">
            Los tipos marcados como «Base» se precargan con valores referenciales
            del SRI y se pueden editar o desactivar, pero no eliminar. Al editar
            un porcentaje, los documentos ya registrados conservan el porcentaje
            que se les aplicó.
          </p>
          <TiposRetencionCliente empresaId={emp.id} tipos={vistaTipos} />
        </>
      ) : (
        <ReporteRetenciones
          empresaId={emp.id}
          tipo={vista === "ventas" ? "VENTAS" : "COMPRAS"}
          filtros={{ q: sp.q, desde: sp.desde, hasta: sp.hasta }}
          vistaParam={vista}
          limpiarHref={`/empresa/${emp.id}/contabilidad/retenciones?vista=${vista}`}
        />
      )}
    </div>
  );
}
