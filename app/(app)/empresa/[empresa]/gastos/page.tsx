import type { Metadata } from "next";
import { Receipt, CircleCheck } from "lucide-react";
import { requireEmpresaContabilidad } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { NuevoGastoForm } from "@/components/forms-catalogo";
import { VerDocumento } from "@/components/ver-documento";
import { vistaAsiento, vistaGasto } from "@/lib/documentos";
import { ahoraEcuador } from "@/lib/tiempo";
import { fechaCorta, fechaInput, money } from "@/lib/format";

export const metadata: Metadata = { title: "Gastos" };

export default async function GastosPage({
  params,
  searchParams,
}: {
  params: Promise<{ empresa: string }>;
  searchParams: Promise<{ creado?: string }>;
}) {
  const { empresa } = await params;
  const sp = await searchParams;
  const { empresa: emp, esContador } = await requireEmpresaContabilidad(empresa);

  const gastos = await prisma.gasto.findMany({
    where: { empresaId: emp.id },
    orderBy: { fecha: "desc" },
    take: 100,
  });

  const asientos = await prisma.asiento.findMany({
    where: {
      empresaId: emp.id,
      estado: "CONTABILIZADO",
      origen: "GASTO",
      origenId: { in: gastos.map((g) => g.id) },
    },
    include: {
      detalles: {
        orderBy: { id: "asc" },
        include: { cuenta: { select: { codigo: true, nombre: true } } },
      },
    },
  });
  const asientoPorGasto = new Map(
    asientos.map((a) => [a.origenId, vistaAsiento(a)]),
  );

  const total = gastos.reduce(
    (acc, g) => {
      acc.subtotal += Number(g.subtotal);
      acc.iva += Number(g.iva);
      acc.total += Number(g.total);
      return acc;
    },
    { subtotal: 0, iva: 0, total: 0 },
  );

  return (
    <div>
      <PageHeader
        titulo="Gastos"
        descripcion="Gastos operativos, categorías y deducibilidad."
      />

      {sp.creado === "1" && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] px-3 py-2.5 text-xs text-[var(--success)]">
          <CircleCheck className="size-4" />
          Gasto registrado correctamente.
        </div>
      )}

      <div className={esContador ? "grid gap-4 lg:grid-cols-[1fr_330px]" : ""}>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] text-muted-foreground">Subtotal</p>
                <p className="mt-1 font-mono text-lg font-semibold">
                  {money(total.subtotal)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] text-muted-foreground">IVA</p>
                <p className="mt-1 font-mono text-lg font-semibold">
                  {money(total.iva)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] text-muted-foreground">Total</p>
                <p className="mt-1 font-mono text-lg font-semibold">
                  {money(total.total)}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardContent className="px-0 pb-0">
              {gastos.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
                  <div className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
                    <Receipt className="size-5" />
                  </div>
                  <p className="text-sm font-medium">Aún no hay gastos</p>
                  <p className="text-xs text-muted-foreground">
                    Registra el primer gasto con el formulario.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-5">Fecha</TableHead>
                      <TableHead>Concepto</TableHead>
                      <TableHead>Categoría</TableHead>
                      <TableHead>Deducible</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="pr-5 text-right">Ver</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {gastos.map((g) => (
                      <TableRow key={g.id}>
                        <TableCell className="pl-5 whitespace-nowrap text-muted-foreground tabular-nums">
                          {fechaCorta(g.fecha)}
                        </TableCell>
                        <TableCell className="max-w-[240px] truncate text-[13px] font-medium">
                          {g.concepto}
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{g.categoria}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={g.deducible ? "success" : "muted"}>
                            {g.deducible ? "Sí" : "No"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-medium tabular-nums">
                          {money(Number(g.total))}
                        </TableCell>
                        <TableCell className="pr-5">
                          <div className="flex items-center justify-end gap-1">
                            <VerDocumento
                              documento={vistaGasto(
                                g,
                                asientoPorGasto.get(g.id) ?? null,
                              )}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>

        {esContador && (
          <Card className="h-fit lg:sticky lg:top-20">
            <CardHeader>
              <CardTitle>Registrar gasto</CardTitle>
            </CardHeader>
            <CardContent>
              <NuevoGastoForm
                empresaId={emp.id}
                fechaHoy={fechaInput(ahoraEcuador())}
              />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
