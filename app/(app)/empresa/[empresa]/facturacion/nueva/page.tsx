import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck, TriangleAlert } from "lucide-react";
import { requireEmpresa } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { FormFacturaElectronica } from "@/components/form-factura-electronica";
import {
  identificacionCertificadoCoincide,
  rucDeCertificado,
} from "@/lib/certificado-identificacion";
import { fechaInput } from "@/lib/format";
import { ahoraEcuador } from "@/lib/tiempo";

export const metadata: Metadata = { title: "Nueva factura electrónica" };

export default async function NuevaFacturaElectronicaPage({
  params,
}: {
  params: Promise<{ empresa: string }>;
}) {
  const { empresa } = await params;
  const { empresa: emp, esContador } = await requireEmpresa(empresa);
  if (!esContador) redirect(`/empresa/${emp.id}/facturacion`);

  const [clientes, empresaConfig] = await Promise.all([
    prisma.cliente.findMany({
      where: { empresaId: emp.id },
      orderBy: { razonSocial: "asc" },
      select: {
        id: true,
        razonSocial: true,
        identificacion: true,
        tipoIdentificacion: true,
        correo: true,
        direccion: true,
      },
    }),
    prisma.empresa.findUnique({
      where: { id: emp.id },
      select: {
        ambienteSri: true,
        establecimientoSri: true,
        puntoEmisionSri: true,
        certificado: { select: { id: true, identificacion: true, titular: true } },
      },
    }),
  ]);
  const certNoCoincide = Boolean(
    empresaConfig?.certificado &&
      !identificacionCertificadoCoincide(
        empresaConfig.certificado.identificacion,
        emp.identificacion,
      ),
  );
  const rucCertificado = rucDeCertificado(
    empresaConfig?.certificado?.identificacion,
  );

  return (
    <div>
      <PageHeader
        titulo="Nueva factura electrónica"
        descripcion={`Facturador Electrónico by EasyContab · Emite una factura autorizada por el SRI para ${emp.razonSocial}.`}
      >
        <Link
          href={`/empresa/${emp.id}/facturacion`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <ArrowLeft />
          Volver
        </Link>
      </PageHeader>

      {!empresaConfig?.certificado && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-start gap-2 rounded-lg border border-[color-mix(in_oklch,var(--warning)_40%,transparent)] bg-[color-mix(in_oklch,var(--warning)_12%,transparent)] px-3 py-2.5 text-xs text-foreground"
        >
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-[color-mix(in_oklch,var(--warning)_75%,black)] dark:text-[var(--warning)]" />
          <span className="flex-1">
            Esta empresa todavía no tiene un certificado de firma electrónica
            (.p12). Súbelo para poder firmar y enviar facturas al SRI.
          </span>
          <Link
            href={`/empresa/${emp.id}/firma-electronica`}
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            <ShieldCheck className="size-3.5" />
            Ir a Firma y acceso SRI
          </Link>
        </div>
      )}

      {certNoCoincide && empresaConfig?.certificado && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
        >
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
          <span className="flex-1">
            El certificado cargado pertenece a{" "}
            {empresaConfig.certificado.titular || "otro titular"} (RUC{" "}
            {rucCertificado ?? "desconocido"}) y no coincide con el RUC de la
            empresa ({emp.identificacion}). El SRI rechazará la factura; sube
            un certificado emitido a nombre de la empresa.
          </span>
          <Link
            href={`/empresa/${emp.id}/firma-electronica`}
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            <ShieldCheck className="size-3.5" />
            Cambiar certificado
          </Link>
        </div>
      )}

      <FormFacturaElectronica
        empresaId={emp.id}
        clientes={clientes}
        fechaHoy={fechaInput(ahoraEcuador())}
        ambienteSri={empresaConfig?.ambienteSri ?? "1"}
        establecimiento={empresaConfig?.establecimientoSri ?? "001"}
        puntoEmision={empresaConfig?.puntoEmisionSri ?? "001"}
      />
    </div>
  );
}
