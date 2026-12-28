import type { Metadata } from "next";
import { requireEmpresaContabilidad } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { ReporteRetenciones } from "@/components/reporte-retenciones";

export const metadata: Metadata = { title: "Retención ventas" };

export default async function RetencionesVentasPage({
  params,
  searchParams,
}: {
  params: Promise<{ empresa: string }>;
  searchParams: Promise<{ q?: string; desde?: string; hasta?: string }>;
}) {
  const { empresa } = await params;
  const sp = await searchParams;
  const { empresa: emp } = await requireEmpresaContabilidad(empresa);

  return (
    <div>
      <PageHeader
        titulo="Retención ventas"
        descripcion="Retenciones de renta e IVA que los clientes aplican en las ventas emitidas por la empresa."
      />
      <ReporteRetenciones
        empresaId={emp.id}
        tipo="VENTAS"
        filtros={{ q: sp.q, desde: sp.desde, hasta: sp.hasta }}
        limpiarHref={`/empresa/${emp.id}/informes/retenciones-ventas`}
      />
    </div>
  );
}
