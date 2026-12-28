import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireEmpresaContabilidad } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { UsoCuentaValor } from "@/lib/cuentas";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import {
  PlanCuentasCliente,
  type CuentaVista,
  type ParametroVista,
} from "@/components/plan-cuentas";
import { SelectorPlantillaCuentas } from "@/components/plantilla-cuentas";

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
  const { empresa: emp, esContador } = await requireEmpresaContabilidad(empresa);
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
  const cuentasBase = cuentas.filter((c) => c.esBase).length;
  const planActual = emp.planCuentas;
  const esCompleto = planActual === "COMPLETO_SCVS";

  return (
    <div>
      <PageHeader
        titulo="Plan de cuentas"
        descripcion="Plan de cuentas editable de la empresa: parte de una plantilla simplificada o del catálogo SCVS completo, con subcuentas propias y cuentas por defecto para la contabilización automática."
      >
        <Badge variant="outline">
          {esCompleto ? "Catálogo SCVS completo" : "Plan simplificado"} ·{" "}
          {cuentasBase} cuentas base
        </Badge>
        {propias > 0 && (
          <Badge variant="secondary">+{propias} propias</Badge>
        )}
      </PageHeader>

      <SelectorPlantillaCuentas
        empresaId={emp.id}
        planActual={planActual}
        cuentasBase={cuentasBase}
      />

      <PlanCuentasCliente
        empresaId={emp.id}
        cuentas={cuentasVista}
        parametros={parametrosVista}
        tabInicial={sp.tab === "defecto" ? "defecto" : "plan"}
        planActual={planActual}
      />
    </div>
  );
}
