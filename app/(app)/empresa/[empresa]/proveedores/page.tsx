import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireEmpresaContabilidad } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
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
    <ProveedoresCliente
      empresaId={emp.id}
      proveedores={proveedoresVista}
      tiposRetencion={tiposRetencionOpciones}
      mostrarCreado={sp.creado === "1"}
    />
  );
}
