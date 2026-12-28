import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CircleCheck } from "lucide-react";
import { requireEmpresaContabilidad } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  NuevoProveedorForm,
  ProveedoresCliente,
  type ProveedorVista,
} from "@/components/proveedores";

export const metadata: Metadata = { title: "Proveedores" };

export default async function ProveedoresPage({
  params,
  searchParams,
}: {
  params: Promise<{ empresa: string }>;
  searchParams: Promise<{ creado?: string }>;
}) {
  const { empresa } = await params;
  const sp = await searchParams;
  const { empresa: emp, esContador } = await requireEmpresaContabilidad(empresa);
  if (!esContador) notFound();

  const [proveedores, tiposRetencion] = await Promise.all([
    prisma.proveedor.findMany({
      where: { empresaId: emp.id },
      orderBy: { razonSocial: "asc" },
      include: {
        _count: { select: { compras: true } },
        retencionFuente: { select: { codigo: true, descripcion: true } },
        retencionIva: { select: { codigo: true, descripcion: true } },
      },
    }),
    prisma.tipoRetencion.findMany({
      where: { empresaId: emp.id },
      orderBy: [{ codigo: "asc" }],
      select: {
        id: true,
        codigo: true,
        descripcion: true,
        impuesto: true,
        porcentaje: true,
        activo: true,
      },
    }),
  ]);

  const proveedoresVista: ProveedorVista[] = proveedores.map((p) => ({
    id: p.id,
    tipoIdentificacion: p.tipoIdentificacion,
    identificacion: p.identificacion,
    razonSocial: p.razonSocial,
    correo: p.correo,
    telefono: p.telefono,
    direccion: p.direccion,
    sustento: p.sustento,
    deducible: p.deducible,
    tipoContribuyente: p.tipoContribuyente,
    retencionFuenteId: p.retencionFuenteId,
    retencionIvaId: p.retencionIvaId,
    retencionFuente: p.retencionFuente,
    retencionIva: p.retencionIva,
    compras: p._count.compras,
  }));

  const tiposRetencionOpciones = tiposRetencion.map((t) => ({
    id: t.id,
    codigo: t.codigo,
    descripcion: t.descripcion,
    impuesto: t.impuesto,
    porcentaje: t.porcentaje === null ? null : Number(t.porcentaje),
    activo: t.activo,
  }));

  return (
    <div>
      <PageHeader
        titulo="Proveedores"
        descripcion="Catálogo editable de proveedores con sus datos tributarios, sustento y deducibilidad."
      />

      {sp.creado === "1" && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] px-3 py-2.5 text-xs text-[var(--success)]">
          <CircleCheck className="size-4" />
          Proveedor creado correctamente.
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[1fr_330px]">
        <div className="min-w-0">
          <ProveedoresCliente
            empresaId={emp.id}
            proveedores={proveedoresVista}
            tiposRetencion={tiposRetencionOpciones}
          />
        </div>

        <Card className="h-fit xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto">
          <CardHeader>
            <CardTitle>Agregar proveedor</CardTitle>
          </CardHeader>
          <CardContent>
            <NuevoProveedorForm
              empresaId={emp.id}
              tiposRetencion={tiposRetencionOpciones}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
