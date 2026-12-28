import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  LogOut,
  ShieldCheck,
  Eye,
} from "lucide-react";
import { requireUsuario } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logoutAction } from "@/app/actions/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { NuevaEmpresa } from "@/components/nueva-empresa";
import { PoweredBy } from "@/components/powered-by";

export const metadata: Metadata = { title: "Empresas" };

export default async function EmpresasPage({
  searchParams,
}: {
  searchParams: Promise<{ nueva?: string; plan?: string }>;
}) {
  const usuario = await requireUsuario();
  const { nueva, plan } = await searchParams;
  const abrirNueva = nueva === "1";
  const planNueva: "FACTURADOR" | "CONTABILIDAD" =
    plan === "FACTURADOR" ? "FACTURADOR" : "CONTABILIDAD";
  const totalMembresias = await prisma.membresia.count({
    where: { usuarioId: usuario.id },
  });
  const puedeCrear =
    totalMembresias === 0 ||
    usuario.membresias.some((m) => m.rol === "CONTADOR");
  const sinEmpresas = usuario.membresias.length === 0;

  return (
    <div className="flex min-h-svh flex-col">
      <header className="glass-subtle sticky top-0 z-30 border-b border-border/60">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-2.5 px-4">
          <Image
            src="/short-logo-2.png"
            width={1395}
            height={310}
            alt="EasyContab"
            className="h-8 w-auto dark:brightness-0 dark:invert"
            priority
          />
          <span className="ml-auto text-xs text-muted-foreground">
            {usuario.nombres}
          </span>
          <form action={logoutAction}>
            <button
              type="submit"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <LogOut className="size-3.5" />
              Salir
            </button>
          </form>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <PageHeader
          titulo="Tus empresas"
          descripcion="Selecciona la empresa que quieres administrar o consultar."
        >
          {puedeCrear && !sinEmpresas && (
            <NuevaEmpresa planInicial={planNueva} />
          )}
        </PageHeader>

        {sinEmpresas ? (
          puedeCrear ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-3 px-6 py-12 text-center">
                <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                  <Building2 className="size-6" />
                </span>
                <div>
                  <p className="text-sm font-semibold tracking-tight">
                    Empieza desde cero
                  </p>
                  <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
                    Tu cuenta aún no tiene empresas ni movimientos. Crea tu
                    primera empresa: se provisiona su plan de cuentas, cuentas
                    por defecto y tipos de retención base, sin datos demo.
                    Después podrás agregar más empresas desde aquí.
                  </p>
                </div>
                <NuevaEmpresa
                  abrirInicial={abrirNueva}
                  etiqueta={
                    planNueva === "FACTURADOR"
                      ? "Crear mi empresa para facturar"
                      : "Crear mi primera empresa"
                  }
                  size="default"
                  planInicial={planNueva}
                />
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="flex flex-col items-center gap-2 py-14 text-center">
                <Building2 className="size-6 text-muted-foreground" />
                <p className="text-sm font-medium">
                  No tienes empresas asignadas todavía
                </p>
                <p className="text-xs text-muted-foreground">
                  Pide a tu contador que te invite a tu empresa.
                </p>
              </CardContent>
            </Card>
          )
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {usuario.membresias.map((m) => (
              <Link
                key={m.empresa.id}
                href={
                  m.empresa.plan === "FACTURADOR"
                    ? `/empresa/${m.empresa.id}/facturacion`
                    : `/empresa/${m.empresa.id}/dashboard`
                }
                className="group"
              >
                <Card className="h-full transition-all group-hover:border-primary/40 group-hover:shadow-md">
                  <CardContent className="flex h-full flex-col gap-4 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                        <Building2 className="size-5" />
                      </span>
                      <Badge variant={m.rol === "CONTADOR" ? "default" : "secondary"}>
                        {m.rol === "CONTADOR" ? (
                          <>
                            <ShieldCheck className="size-3" />
                            Contador
                          </>
                        ) : (
                          <>
                            <Eye className="size-3" />
                            Cliente · solo lectura
                          </>
                        )}
                      </Badge>
                    </div>

                    <div>
                      <p className="text-sm font-semibold tracking-tight">
                        {m.empresa.razonSocial}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {m.empresa.nombreComercial
                          ? `${m.empresa.nombreComercial} · `
                          : ""}
                        RUC {m.empresa.identificacion} ·{" "}
                        {m.empresa.regimen === "RIMPE" ? "RIMPE" : "Régimen general"} ·{" "}
                        {m.empresa.plan === "FACTURADOR"
                          ? "Plan Facturador"
                          : "Plan Contabilidad"}
                      </p>
                    </div>

                    <span className="mt-auto inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                      Entrar
                      <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </main>
      <footer className="mt-auto flex justify-center border-t border-border/60 px-4 py-5">
        <PoweredBy />
      </footer>
    </div>
  );
}
