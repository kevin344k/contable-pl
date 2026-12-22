import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireEmpresa } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CATALOGO_SCVS_META } from "@/lib/catalogo-scvs";
import type { UsoCuentaValor } from "@/lib/cuentas";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import {
  PlanCuentasCliente,
  type CuentaVista,
  type ParametroVista,
} from "@/components/plan-cuentas";

export const metadata: Metadata = { title: "Plan de cuentas" };

export default async function CuentasContablesPage({
  params,
  searchParams,
}: {
  params: Promise<{ empresa: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { empresa } = await params;
  const sp = await searchParams;
  const { empresa: emp, esContador } = await requireEmpresa(empresa);
  if (!esContador) notFound();

  const [cuentas, parametros] = await Promise.all([
    prisma.cuentaContable.findMany({
      where: { empresaId: emp.id },
      orderBy: { codigo: "asc" },
      select: {
        id: true,
        codigo: true,
        nombre: true,
        tipo: true,
        naturaleza: true,
        seccion: true,
        nivel: true,
        padreId: true,
        imputable: true,
        activa: true,
        esBase: true,
      },
    }),
    prisma.parametroCuenta.findMany({
      where: { empresaId: emp.id },
      select: { uso: true, cuentaId: true },
    }),
  ]);

  const usosPorCuenta = new Map<number, UsoCuentaValor[]>();
  for (const p of parametros) {
    const arr = usosPorCuenta.get(p.cuentaId) ?? [];
    arr.push(p.uso as UsoCuentaValor);
    usosPorCuenta.set(p.cuentaId, arr);
  }

  const cuentasVista: CuentaVista[] = cuentas.map((c) => ({
    ...c,
    usos: usosPorCuenta.get(c.id) ?? [],
  }));
  const parametrosVista: ParametroVista[] = parametros.map((p) => ({
    uso: p.uso as UsoCuentaValor,
    cuentaId: p.cuentaId,
  }));

  const propias = cuentas.filter((c) => !c.esBase).length;

  return (
    <div>
      <PageHeader
        titulo="Plan de cuentas"
        descripcion="Catálogo oficial SCVS adaptado a la empresa: cuentas, subcuentas y cuentas por defecto para la contabilización automática."
      >
        <Badge variant="outline">
          Catálogo SCVS · {CATALOGO_SCVS_META.total} cuentas base
        </Badge>
        {propias > 0 && (
          <Badge variant="secondary">+{propias} propias</Badge>
        )}
      </PageHeader>

      <PlanCuentasCliente
        empresaId={emp.id}
        cuentas={cuentasVista}
        parametros={parametrosVista}
        tabInicial={sp.tab === "defecto" ? "defecto" : "plan"}
      />
    </div>
  );
}
