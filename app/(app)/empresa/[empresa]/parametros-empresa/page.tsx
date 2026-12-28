import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BookOpen,
  FileText,
  Inbox,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { requireEmpresa } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  FormParametrosEmpresa,
  type EmpresaParametrosVista,
} from "@/components/parametros-empresa";

export const metadata: Metadata = { title: "Parámetros de la empresa" };

export default async function ParametrosEmpresaPage({
  params,
}: {
  params: Promise<{ empresa: string }>;
}) {
  const { empresa: empresaParam } = await params;
  const { empresa: emp, esContador } = await requireEmpresa(empresaParam);
  if (!esContador) notFound();

  const empresa = await prisma.empresa.findUnique({
    where: { id: emp.id },
    select: {
      id: true,
      identificacion: true,
      razonSocial: true,
      nombreComercial: true,
      regimen: true,
      planCuentas: true,
      direccion: true,
      telefono: true,
      correo: true,
      logoUrl: true,
      obligadoContabilidad: true,
      contribuyenteEspecial: true,
      agenteRetencion: true,
    },
  });
  if (!empresa) notFound();

  const [
    cuentasBase,
    cuentasPropias,
    parametros,
    tiposRetencion,
    comprobantesSri,
    centrosCosto,
    certificado,
  ] = await Promise.all([
    prisma.cuentaContable.count({
      where: { empresaId: emp.id, esBase: true },
    }),
    prisma.cuentaContable.count({
      where: { empresaId: emp.id, esBase: false },
    }),
    prisma.parametroCuenta.count({ where: { empresaId: emp.id } }),
    prisma.tipoRetencion.count({
      where: { empresaId: emp.id, activo: true },
    }),
    prisma.comprobanteSri.count({ where: { empresaId: emp.id } }),
    prisma.centroCosto.count({ where: { empresaId: emp.id } }),
    prisma.certificadoEmpresa.findUnique({
      where: { empresaId: emp.id },
      select: { nombreArchivo: true, validoHasta: true },
    }),
  ]);

  const vista: EmpresaParametrosVista = {
    id: empresa.id,
    identificacion: empresa.identificacion,
    razonSocial: empresa.razonSocial,
    nombreComercial: empresa.nombreComercial ?? "",
    regimen: empresa.regimen,
    direccion: empresa.direccion ?? "",
    telefono: empresa.telefono ?? "",
    correo: empresa.correo ?? "",
    logoUrl: empresa.logoUrl ?? "",
    obligadoContabilidad: empresa.obligadoContabilidad,
    contribuyenteEspecial: empresa.contribuyenteEspecial,
    agenteRetencion: empresa.agenteRetencion,
  };

  const planLabel =
    empresa.planCuentas === "COMPLETO_SCVS"
      ? "Catálogo SCVS completo"
      : "Plan simplificado";

  return (
    <div>
      <PageHeader
        titulo="Parámetros de la empresa"
        descripcion="Ficha de la empresa, datos tributarios y resumen de su configuración contable."
      >
        <Badge variant={empresa.regimen === "RIMPE" ? "warning" : "outline"}>
          {empresa.regimen === "RIMPE" ? "RIMPE" : "Régimen general"}
        </Badge>
        <Badge variant="secondary">{planLabel}</Badge>
      </PageHeader>

      <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
        <FormParametrosEmpresa empresa={vista} />

        <div className="flex flex-col gap-4">
          <Card>
            <CardContent className="p-5">
              <h2 className="text-sm font-semibold tracking-tight">
                Configuración contable
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Resumen de lo provisionado para esta empresa.
              </p>
              <div className="mt-4 flex flex-col gap-3 text-sm">
                <Link
                  href={`/empresa/${emp.id}/contabilidad/cuentas-contables`}
                  className="flex items-start gap-2.5 rounded-lg p-2 -m-2 hover:bg-accent"
                >
                  <BookOpen className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span className="min-w-0">
                    <span className="block font-medium">Plan de cuentas</span>
                    <span className="block text-xs text-muted-foreground">
                      {planLabel} · {cuentasBase} cuentas base
                      {cuentasPropias > 0
                        ? ` + ${cuentasPropias} propias`
                        : ""}
                    </span>
                  </span>
                </Link>
                <Link
                  href={`/empresa/${emp.id}/contabilidad/cuentas-contables?tab=defecto`}
                  className="flex items-start gap-2.5 rounded-lg p-2 -m-2 hover:bg-accent"
                >
                  <Layers className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span className="min-w-0">
                    <span className="block font-medium">
                      Cuentas por defecto
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {parametros} de 14 usos configurados
                    </span>
                  </span>
                </Link>
                <Link
                  href={`/empresa/${emp.id}/contabilidad/retenciones`}
                  className="flex items-start gap-2.5 rounded-lg p-2 -m-2 hover:bg-accent"
                >
                  <FileText className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span className="min-w-0">
                    <span className="block font-medium">
                      Tipos de retención
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {tiposRetencion} activos (R2)
                    </span>
                  </span>
                </Link>
                <Link
                  href={`/empresa/${emp.id}/comprobantes-sri`}
                  className="flex items-start gap-2.5 rounded-lg p-2 -m-2 hover:bg-accent"
                >
                  <Inbox className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span className="min-w-0">
                    <span className="block font-medium">Comprobantes SRI</span>
                    <span className="block text-xs text-muted-foreground">
                      {comprobantesSri} en la bandeja
                    </span>
                  </span>
                </Link>
                <Link
                  href={`/empresa/${emp.id}/firma-electronica`}
                  className="flex items-start gap-2.5 rounded-lg p-2 -m-2 hover:bg-accent"
                >
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span className="min-w-0">
                    <span className="block font-medium">
                      Firma y acceso SRI
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {certificado
                        ? `Certificado cargado (${certificado.nombreArchivo})${
                            certificado.validoHasta
                              ? ` · vence ${certificado.validoHasta.toLocaleDateString("es-EC", {
                                  day: "2-digit",
                                  month: "2-digit",
                                  year: "numeric",
                                  timeZone: "America/Guayaquil",
                                })}`
                              : ""
                          } · Cargar XML`
                        : "Sin certificado .p12 · Cargar XML/CSV"}
                    </span>
                  </span>
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 text-xs leading-relaxed text-muted-foreground">
              <p className="font-medium text-foreground">¿Dónde se configura el resto?</p>
              <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-4">
                <li>
                  <span className="font-medium text-foreground">
                    Plan de cuentas y cuentas por defecto:
                  </span>{" "}
                  Contabilidad → Plan de cuentas.
                </li>
                <li>
                  <span className="font-medium text-foreground">
                    Retenciones:
                  </span>{" "}
                  Contabilidad → Retenciones.
                </li>
                <li>
                  <span className="font-medium text-foreground">
                    Centros de costo:
                  </span>{" "}
                  Contabilidad → Centros de costo ({centrosCosto}{" "}
                  {centrosCosto === 1 ? "registrado" : "registrados"}).
                </li>
                <li>
                  <span className="font-medium text-foreground">Usuarios:</span>{" "}
                  Administración →{" "}
                  <Link
                    href={`/empresa/${emp.id}/usuarios`}
                    className="font-medium text-primary underline-offset-2 hover:underline"
                  >
                    Usuarios
                  </Link>
                  .
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
