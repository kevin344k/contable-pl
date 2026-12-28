import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Inbox } from "lucide-react";
import { requireEmpresa } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { ImportarComprobantesSri } from "@/components/importar-comprobantes-sri";
import {
  FirmaElectronica,
  type CertificadoEmpresaVista,
} from "@/components/firma-electronica";
import {
  CredencialesSri,
  type CredencialSriVista,
} from "@/components/credenciales-sri";

export const metadata: Metadata = { title: "Firma y acceso SRI" };

export default async function FirmaElectronicaPage({
  params,
}: {
  params: Promise<{ empresa: string }>;
}) {
  const { empresa: empresaParam } = await params;
  const { empresa: emp, esContador } = await requireEmpresa(empresaParam);
  if (!esContador) notFound();

  const [certificado, credencialSri, comprobantesSri] = await Promise.all([
    prisma.certificadoEmpresa.findUnique({
      where: { empresaId: emp.id },
      select: {
        nombreArchivo: true,
        titular: true,
        identificacion: true,
        emisor: true,
        numeroSerie: true,
        huellaSha256: true,
        validoDesde: true,
        validoHasta: true,
        createdAt: true,
        updatedAt: true,
        subidoPor: { select: { nombres: true } },
      },
    }),
    prisma.credencialSri.findUnique({
      where: { empresaId: emp.id },
      select: {
        usuario: true,
        ciAdicional: true,
        activo: true,
        ultimaConexion: true,
        ultimoError: true,
        createdAt: true,
        updatedAt: true,
        subidoPor: { select: { nombres: true } },
      },
    }),
    prisma.comprobanteSri.count({ where: { empresaId: emp.id } }),
  ]);

  const vista: CertificadoEmpresaVista | null = certificado
    ? {
        nombreArchivo: certificado.nombreArchivo,
        titular: certificado.titular,
        identificacion: certificado.identificacion,
        emisor: certificado.emisor,
        numeroSerie: certificado.numeroSerie,
        huellaSha256: certificado.huellaSha256,
        validoDesde: certificado.validoDesde?.toISOString() ?? null,
        validoHasta: certificado.validoHasta?.toISOString() ?? null,
        createdAt: certificado.createdAt.toISOString(),
        updatedAt: certificado.updatedAt.toISOString(),
        subidoPor: certificado.subidoPor?.nombres ?? null,
      }
    : null;

  const credencialVista: CredencialSriVista | null = credencialSri
    ? {
        usuario: credencialSri.usuario,
        ciAdicional: credencialSri.ciAdicional,
        activo: credencialSri.activo,
        ultimaConexion: credencialSri.ultimaConexion?.toISOString() ?? null,
        ultimoError: credencialSri.ultimoError,
        createdAt: credencialSri.createdAt.toISOString(),
        updatedAt: credencialSri.updatedAt.toISOString(),
        subidoPor: credencialSri.subidoPor?.nombres ?? null,
      }
    : null;

  return (
    <div>
      <PageHeader
        titulo="Firma y acceso SRI"
        descripcion="Certificado .p12, credenciales de SRI en Línea y carga de comprobantes XML/CSV del SRI."
      >
        <Link
          href={`/empresa/${emp.id}/comprobantes-sri`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <Inbox />
          Ver bandeja ({comprobantesSri})
        </Link>
      </PageHeader>

      <FirmaElectronica
        empresaId={emp.id}
        empresaRuc={emp.identificacion}
        certificado={vista}
      />

      <section id="credenciales-sri" className="mt-6 scroll-mt-20">
        <CredencialesSri
          empresaId={emp.id}
          credencial={credencialVista}
        />
      </section>

      <section id="cargar-xml" className="mt-6 scroll-mt-20">
        <ImportarComprobantesSri empresaId={emp.id} />
      </section>
    </div>
  );
}
