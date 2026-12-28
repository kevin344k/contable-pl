import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { requireEmpresaContabilidad } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { FormCompra } from "@/components/form-compra";
import { ahoraEcuador } from "@/lib/tiempo";
import { fechaInput, siguienteComprobante } from "@/lib/format";

export const metadata: Metadata = { title: "Nueva compra" };

export default async function CrearCompraPage({
  params,
}: {
  params: Promise<{ empresa: string }>;
}) {
  const { empresa } = await params;
  const { empresa: emp, esContador } = await requireEmpresaContabilidad(empresa);

  if (!esContador) {
    redirect(`/empresa/${emp.id}/compras`);
  }

  const [proveedores, ultima, tiposRetencion] = await Promise.all([
    prisma.proveedor.findMany({
      where: { empresaId: emp.id },
      orderBy: { razonSocial: "asc" },
      select: { id: true, razonSocial: true, identificacion: true },
    }),
    prisma.compra.findFirst({
      where: { empresaId: emp.id },
      orderBy: { id: "desc" },
      select: { numeroComprobante: true },
    }),
    prisma.tipoRetencion.findMany({
      where: {
        empresaId: emp.id,
        activo: true,
        impuesto: { not: null },
        porcentaje: { not: null },
      },
      orderBy: [{ impuesto: "asc" }, { codigo: "asc" }],
      select: {
        id: true,
        codigo: true,
        descripcion: true,
        impuesto: true,
        porcentaje: true,
      },
    }),
  ]);

  return (
    <div>
      <PageHeader
        titulo="Nueva compra"
        descripcion={`Registra una factura o comprobante de compra de ${emp.razonSocial}.`}
      >
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Plus className="size-3.5" />
          El IVA se calcula al 15% automáticamente
        </span>
      </PageHeader>

      <FormCompra
        empresaId={emp.id}
        proveedores={proveedores}
        tiposRetencion={tiposRetencion.flatMap((t) =>
          t.impuesto && t.porcentaje !== null
            ? [
                {
                  id: t.id,
                  codigo: t.codigo,
                  descripcion: t.descripcion,
                  impuesto: t.impuesto,
                  porcentaje: Number(t.porcentaje),
                },
              ]
            : [],
        )}
        numeroSugerido={siguienteComprobante(ultima?.numeroComprobante)}
        fechaHoy={fechaInput(ahoraEcuador())}
      />
    </div>
  );
}
