import type { Metadata } from "next";
import { requireEmpresaContabilidad } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { ReporteRetenciones } from "@/components/reporte-retenciones";

export const metadata: Metadata = { title: "Retención compras" };

export default async function RetencionesComprasPage({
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
        titulo="Retención compras"
        descripcion="Retenciones de renta e IVA que la empresa aplica a sus proveedores en las compras registradas."
      />
      <ReporteRetenciones
        empresaId={emp.id}
        tipo="COMPRAS"
        filtros={{ q: sp.q, desde: sp.desde, hasta: sp.hasta }}
        limpiarHref={`/empresa/${emp.id}/informes/retenciones-compras`}
      />
    </div>
  );
}
