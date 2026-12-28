import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireEmpresaContabilidad } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import {
  GeneradorDiariosCliente,
  type ConfiguracionGenerador,
  type PendientesGenerador,
} from "@/components/generador-diarios";
import {
  obtenerPendientesGenerador,
  revisarConfiguracionGenerador,
} from "@/lib/contabilidad/generador";

export const metadata: Metadata = { title: "Generar diarios" };

export default async function GeneradorDiariosPage({
  params,
}: {
  params: Promise<{ empresa: string }>;
}) {
  const { empresa } = await params;
  const { empresa: emp, esContador } = await requireEmpresaContabilidad(empresa);
  if (!esContador) notFound();

  const [pendientes, config] = await Promise.all([
    obtenerPendientesGenerador(emp.id),
    revisarConfiguracionGenerador(emp.id),
  ]);

  const pendientesVista: PendientesGenerador = {
    items: pendientes.items,
    totales: pendientes.totales,
    asientos: pendientes.asientos,
  };
  const configVista: ConfiguracionGenerador = {
    ok: config.ok,
    usos: config.usos,
    gastos: config.gastos,
    problemas: config.problemas,
  };

  return (
    <div>
      <PageHeader
        titulo="Generar diarios"
        descripcion="Genera automáticamente los asientos contables de ventas, compras y gastos contabilizados usando las cuentas por defecto de la empresa."
      />
      <GeneradorDiariosCliente
        empresaId={emp.id}
        pendientes={pendientesVista}
        config={configVista}
      />
    </div>
  );
}
