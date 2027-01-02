import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireEmpresa } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  ClientesCliente,
  type ClienteVista,
} from "@/components/forms-catalogo";

export const metadata: Metadata = { title: "Clientes" };

export default async function ClientesPage({
  params,
  searchParams,
}: {
  params: Promise<{ empresa: string }>;
  searchParams: Promise<{ creado?: string }>;
}) {
  const { empresa } = await params;
  const sp = await searchParams;
  const { empresa: emp, esContador } = await requireEmpresa(empresa);
  if (!esContador) notFound();

  const clientes = await prisma.cliente.findMany({
    where: { empresaId: emp.id },
    orderBy: { razonSocial: "asc" },
    include: { _count: { select: { ventas: true } } },
  });

  const clientesVista: ClienteVista[] = clientes.map((c) => ({
    id: c.id,
    tipoIdentificacion: c.tipoIdentificacion,
    identificacion: c.identificacion,
    razonSocial: c.razonSocial,
    correo: c.correo,
    telefono: c.telefono,
    direccion: c.direccion,
    ventas: c._count.ventas,
  }));

  return (
    <ClientesCliente
      empresaId={emp.id}
      clientes={clientesVista}
      mostrarCreado={sp.creado === "1"}
    />
  );
}
