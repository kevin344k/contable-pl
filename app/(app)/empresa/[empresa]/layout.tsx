import { requireEmpresa } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { getVersionInfo } from "@/lib/version";

export default async function EmpresaLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ empresa: string }>;
}) {
  const { empresa } = await params;
  const ctx = await requireEmpresa(empresa);
  const { version } = getVersionInfo();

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
      rol={ctx.rol}
      plan={ctx.empresa.plan}
      version={version}
    >
      {children}
    </AppShell>
  );
}
