import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireEmpresaContabilidad } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import {
  CentrosCostoCliente,
  type CentroCostoVista,
} from "@/components/centros-costo";

export const metadata: Metadata = { title: "Centros de costo" };

export default async function CentrosCostoPage({
  params,
}: {
  params: Promise<{ empresa: string }>;
}) {
  const { empresa } = await params;
  const { empresa: emp, esContador } = await requireEmpresaContabilidad(empresa);
  if (!esContador) notFound();

  const centros = await prisma.centroCosto.findMany({
    where: { empresaId: emp.id },
    orderBy: { codigo: "asc" },
    include: { _count: { select: { detalles: true } } },
  });

  const vista: CentroCostoVista[] = centros.map((c) => ({
    id: c.id,
    codigo: c.codigo,
    nombre: c.nombre,
    activo: c.activo,
    movimientos: c._count.detalles,
  }));

  return (
    <div>
      <PageHeader
        titulo="Centros de costo"
        descripcion="Áreas, sucursales o proyectos para imputar movimientos contables y analizar resultados por centro."
      />
      <CentrosCostoCliente empresaId={emp.id} centros={vista} />
    </div>
  );
}
