import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CircleDot,
  Construction,
  Lock,
} from "lucide-react";
import { requireEmpresa } from "@/lib/auth";
import { buscarArticulo, ICONOS_MODULO } from "@/lib/menu";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ empresa: string; seccion: string[] }>;
}): Promise<Metadata> {
  const { seccion } = await params;
  const art = buscarArticulo(seccion.join("/"));
  return { title: art?.item.label ?? "Módulo" };
}

export default async function SeccionPage({
  params,
}: {
  params: Promise<{ empresa: string; seccion: string[] }>;
}) {
  const { empresa, seccion } = await params;
  const slug = seccion.join("/");
  const art = buscarArticulo(slug);
  if (!art) notFound();

  const { empresa: emp, esContador } = await requireEmpresa(empresa);

  if (art.item.soloContador && !esContador) {
    notFound();
  }
  if (art.item.soloContabilidad && emp.plan !== "CONTABILIDAD") {
    redirect(`/empresa/${emp.id}/facturacion`);
  }

  const ultimo = slug.split("/").pop() ?? slug;
  const Icono = ICONOS_MODULO[ultimo] ?? BookOpen;

  const pendientes = [
    "Listado con filtros, búsqueda y paginación",
    "Alta y edición con validaciones y control de duplicados",
    "Exportación a Excel y PDF",
    "Contabilización automática e integración con el SRI",
  ];

  return (
    <div>
      <PageHeader
        titulo={art.item.label}
        descripcion={art.item.descripcion}
      >
        <Link
          href={`/empresa/${emp.id}/dashboard`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <ArrowLeft />
          Volver al dashboard
        </Link>
      </PageHeader>

      <Card className="overflow-hidden">
        <div className="relative border-b border-border bg-[radial-gradient(40rem_16rem_at_10%_-20%,color-mix(in_oklch,var(--primary)_14%,transparent),transparent_70%)] px-6 py-8">
          <div className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <Icono className="size-6" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold tracking-tight">
                  {art.item.label}
                </h2>
                <Badge variant="warning">
                  <Construction className="size-3" />
                  Cascarón · fase 1
                </Badge>
                {art.item.soloContador && (
                  <Badge variant="outline">
                    <Lock className="size-3" />
                    Solo contador
                  </Badge>
                )}
              </div>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                Esta pantalla ya está enrutada y protegida por rol dentro del
                módulo <span className="font-medium text-foreground">{art.grupo}</span>.
                La lógica de negocio de este módulo se implementa en la
                siguiente fase, reutilizando el mismo patrón de Ventas y
                Compras: modelo en Prisma, validación con Zod, acción de
                servidor y tabla con filtros.
              </p>
            </div>
          </div>
        </div>

        <CardContent className="grid gap-4 p-6 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Qué incluirá este módulo
            </p>
            <ul className="mt-3 flex flex-col gap-2.5">
              {pendientes.map((p) => (
                <li
                  key={p}
                  className="flex items-start gap-2 text-[13px] text-muted-foreground"
                >
                  <CircleDot className="mt-0.5 size-3.5 shrink-0 text-primary/70" />
                  {p}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-border bg-muted/40 p-4">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Ruta y permisos
            </p>
            <dl className="mt-3 flex flex-col gap-2 text-[13px]">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Ruta</dt>
                <dd className="truncate font-mono text-xs">
                  /empresa/{emp.id}/{slug}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Módulo</dt>
                <dd>{art.grupo}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Acceso</dt>
                <dd>
                  {art.item.soloContador
                    ? "Solo contador"
                    : "Contador y cliente (lectura)"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Empresa</dt>
                <dd className="truncate">{emp.razonSocial}</dd>
              </div>
            </dl>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
