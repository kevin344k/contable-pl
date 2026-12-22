import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Truck, CircleCheck } from "lucide-react";
import { requireEmpresa } from "@/lib/auth";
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
import { NuevoProveedorForm } from "@/components/forms-catalogo";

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
  const { empresa: emp, esContador } = await requireEmpresa(empresa);
  if (!esContador) notFound();

  const proveedores = await prisma.proveedor.findMany({
    where: { empresaId: emp.id },
    orderBy: { razonSocial: "asc" },
    include: { _count: { select: { compras: true } } },
  });

  return (
    <div>
      <PageHeader
        titulo="Proveedores"
        descripcion="Catálogo de proveedores, sustento y deducibilidad."
      />

      {sp.creado === "1" && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] px-3 py-2.5 text-xs text-[var(--success)]">
          <CircleCheck className="size-4" />
          Proveedor creado correctamente.
        </div>
      )}

      <div className={esContador ? "grid gap-4 lg:grid-cols-[1fr_330px]" : ""}>
        <Card>
          <CardContent className="px-0 pb-0">
            {proveedores.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
                <div className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
                  <Truck className="size-5" />
                </div>
                <p className="text-sm font-medium">Aún no hay proveedores</p>
                <p className="text-xs text-muted-foreground">
                  Agrega tu primer proveedor para registrar compras.
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-5">Identificación</TableHead>
                    <TableHead>Razón social</TableHead>
                    <TableHead>Sustento</TableHead>
                    <TableHead>Deducible</TableHead>
                    <TableHead className="pr-5 text-right">Compras</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {proveedores.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="pl-5">
                        <div className="flex items-center gap-2">
                          <Badge variant="muted" className="font-mono">
                            RUC
                          </Badge>
                          <span className="font-mono text-xs">
                            {p.identificacion}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[260px]">
                        <p className="truncate text-[13px] font-medium">
                          {p.razonSocial}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {p.correo || p.telefono || "—"}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {p.sustento || "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={p.deducible ? "success" : "muted"}>
                          {p.deducible ? "Sí" : "No"}
                        </Badge>
                      </TableCell>
                      <TableCell className="pr-5 text-right font-mono text-xs tabular-nums">
                        {p._count.compras}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {esContador && (
          <Card className="h-fit lg:sticky lg:top-20">
            <CardHeader>
              <CardTitle>Agregar proveedor</CardTitle>
            </CardHeader>
            <CardContent>
              <NuevoProveedorForm empresaId={emp.id} />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
