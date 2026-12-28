import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireEmpresaContabilidad } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import {
  FormAsientoManual,
  type CentroOpcion,
  type CuentaOpcion,
} from "@/components/form-asiento-manual";
import { ahoraEcuador } from "@/lib/tiempo";
import { fechaInput } from "@/lib/format";

export const metadata: Metadata = { title: "Nuevo asiento" };

export default async function NuevoAsientoPage({
  params,
}: {
  params: Promise<{ empresa: string }>;
}) {
  const { empresa } = await params;
  const { empresa: emp, esContador } = await requireEmpresaContabilidad(empresa);
  if (!esContador) notFound();

  const [cuentas, centros] = await Promise.all([
    prisma.cuentaContable.findMany({
      where: { empresaId: emp.id, activa: true, imputable: true },
      orderBy: { codigo: "asc" },
      select: { id: true, codigo: true, nombre: true, tipo: true },
    }),
    prisma.centroCosto.findMany({
      where: { empresaId: emp.id, activo: true },
      orderBy: { codigo: "asc" },
      select: { id: true, codigo: true, nombre: true },
    }),
  ]);

  const cuentasVista: CuentaOpcion[] = cuentas.map((c) => ({
    id: c.id,
    codigo: c.codigo,
    nombre: c.nombre,
    tipo: c.tipo,
  }));
  const centrosVista: CentroOpcion[] = centros.map((c) => ({
    id: c.id,
    codigo: c.codigo,
    nombre: c.nombre,
  }));

  return (
    <div>
      <PageHeader
        titulo="Nuevo asiento"
        descripcion="Registra un asiento manual en el libro diario de la empresa."
      />
      <FormAsientoManual
        empresaId={emp.id}
        fechaHoy={fechaInput(ahoraEcuador())}
        cuentas={cuentasVista}
        centros={centrosVista}
      />
    </div>
  );
}
