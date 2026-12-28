import { requireEmpresa } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";

export default async function EmpresaLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ empresa: string }>;
}) {
  const { empresa } = await params;
  const ctx = await requireEmpresa(empresa);

  return (
    <AppShell
      usuario={{
        nombres: ctx.usuario.nombres,
        correo: ctx.usuario.correo,
        identificacion: ctx.usuario.identificacion,
      }}
      empresa={{
        id: ctx.empresa.id,
        razonSocial: ctx.empresa.razonSocial,
        nombreComercial: ctx.empresa.nombreComercial,
        identificacion: ctx.empresa.identificacion,
      }}
      empresas={ctx.usuario.membresias.map((m) => m.empresa)}
      rol={ctx.rol}
      plan={ctx.empresa.plan}
    >
      {children}
    </AppShell>
  );
}
