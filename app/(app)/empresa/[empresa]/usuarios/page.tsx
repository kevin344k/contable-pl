import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireEmpresa } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import {
  UsuariosEmpresaCliente,
  type MiembroVista,
} from "@/components/usuarios-empresa";
import { fechaCorta } from "@/lib/format";

export const metadata: Metadata = { title: "Usuarios" };

export default async function UsuariosPage({
  params,
}: {
  params: Promise<{ empresa: string }>;
}) {
  const { empresa: empresaParam } = await params;
  const { empresa: emp, esContador, usuario: actual } =
    await requireEmpresa(empresaParam);
  if (!esContador) notFound();

  const membresias = await prisma.membresia.findMany({
    where: { empresaId: emp.id },
    include: {
      usuario: {
        select: {
          id: true,
          nombres: true,
          correo: true,
          identificacion: true,
          activo: true,
          createdAt: true,
        },
      },
    },
  });

  const miembros: MiembroVista[] = membresias
    .map((m) => ({
      usuarioId: m.usuarioId,
      nombres: m.usuario.nombres,
      correo: m.usuario.correo,
      identificacion: m.usuario.identificacion,
      rol: (m.rol === "CONTADOR" ? "CONTADOR" : "CLIENTE") as
        | "CONTADOR"
        | "CLIENTE",
      activo: m.activo,
      activoUsuario: m.usuario.activo,
      esActual: m.usuarioId === actual.id,
      creado: fechaCorta(m.usuario.createdAt),
    }))
    .sort((a, b) => {
      if (a.esActual !== b.esActual) return a.esActual ? -1 : 1;
      if (a.rol !== b.rol) return a.rol === "CONTADOR" ? -1 : 1;
      return a.nombres.localeCompare(b.nombres);
    });

  return (
    <div>
      <PageHeader
        titulo="Usuarios"
        descripcion="Personas con acceso a esta empresa y su rol: contador (administra y escribe) o cliente (solo lectura)."
      />
      <UsuariosEmpresaCliente empresaId={emp.id} miembros={miembros} />
    </div>
  );
}
