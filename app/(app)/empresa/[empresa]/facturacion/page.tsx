import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Plus,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import { requireEmpresa } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfiguracionFacturacion } from "@/components/configuracion-facturacion";
import {
  identificacionCertificadoCoincide,
  rucDeCertificado,
} from "@/lib/certificado-identificacion";
import { fechaCorta, money } from "@/lib/format";

export const metadata: Metadata = { title: "Facturador Electrónico" };

const ESTADO_BADGE: Record<
  string,
  "default" | "secondary" | "outline" | "success" | "warning" | "destructive" | "muted"
> = {
  BORRADOR: "outline",
  PENDIENTE: "warning",
  EN_PROCESO: "warning",
  RECIBIDA: "warning",
  DEVUELTA: "destructive",
  NO_AUTORIZADO: "destructive",
  ERROR: "destructive",
  AUTORIZADO: "success",
};

const ESTADO_LABEL: Record<string, string> = {
  BORRADOR: "Borrador",
  PENDIENTE: "Pendiente",
  EN_PROCESO: "En proceso",
  RECIBIDA: "Recibida",
  DEVUELTA: "Devuelta por el SRI",
  NO_AUTORIZADO: "No autorizada",
  ERROR: "Error",
  AUTORIZADO: "Autorizada",
};

export default async function FacturacionPage({
  params,
}: {
  params: Promise<{ empresa: string }>;
}) {
  const { empresa } = await params;
  const { empresa: emp, esContador } = await requireEmpresa(empresa);

  const [
    facturas,
    totalCount,
    autorizadas,
    conError,
    totalAutorizado,
    empresaConfig,
  ] = await Promise.all([
    prisma.facturaElectronica.findMany({
      where: { empresaId: emp.id },
      orderBy: [{ fechaEmision: "desc" }, { id: "desc" }],
      take: 100,
      select: {
        id: true,
        numeroComprobante: true,
        fechaEmision: true,
        razonSocialComprador: true,
        identificacionComprador: true,
        subtotal: true,
        iva: true,
        total: true,
        estado: true,
        claveAcceso: true,
        mensaje: true,
        createdAt: true,
      },
    }),
    prisma.facturaElectronica.count({ where: { empresaId: emp.id } }),
    prisma.facturaElectronica.count({
      where: { empresaId: emp.id, estado: "AUTORIZADO" },
    }),
    prisma.facturaElectronica.count({
      where: {
        empresaId: emp.id,
        estado: { in: ["ERROR", "NO_AUTORIZADO", "DEVUELTA"] },
      },
    }),
    prisma.facturaElectronica.aggregate({
      where: { empresaId: emp.id, estado: "AUTORIZADO" },
      _sum: { total: true },
    }),
    prisma.empresa.findUnique({
      where: { id: emp.id },
      select: {
        identificacion: true,
        razonSocial: true,
        plan: true,
        ambienteSri: true,
        establecimientoSri: true,
        puntoEmisionSri: true,
        direccionEstablecimiento: true,
        certificado: { select: { id: true, identificacion: true, titular: true } },
      },
    }),
  ]);

  const ambiente = empresaConfig?.ambienteSri === "2" ? "Producción" : "Pruebas";
  const certNoCoincide = Boolean(
    empresaConfig?.certificado &&
      !identificacionCertificadoCoincide(
        empresaConfig.certificado.identificacion,
        empresaConfig.identificacion,
      ),
  );
  const rucCertificado = rucDeCertificado(
    empresaConfig?.certificado?.identificacion,
  );

  return (
    <div>
      <PageHeader
        titulo="Facturador Electrónico"
        descripcion="Facturador Electrónico by EasyContab · Emite facturas al SRI, da seguimiento a su autorización y descarga el RIDE y el XML."
      >
        <Badge variant="secondary">by EasyContab</Badge>
        <Badge variant={emp.plan === "FACTURADOR" ? "outline" : "outline"}>
          {emp.plan === "FACTURADOR"
            ? "Plan Facturador Electrónico"
            : "Plan Contabilidad"}
        </Badge>
        {esContador && (
          <Link
            href={`/empresa/${emp.id}/facturacion/nueva`}
            className={buttonVariants({ size: "sm" })}
          >
            <Plus />
            Nueva factura
          </Link>
        )}
      </PageHeader>

      {esContador && empresaConfig && (
        <ConfiguracionFacturacion
          empresaId={emp.id}
          config={{
            ambienteSri: empresaConfig.ambienteSri,
            establecimientoSri: empresaConfig.establecimientoSri,
            puntoEmisionSri: empresaConfig.puntoEmisionSri,
            direccionEstablecimiento:
              empresaConfig.direccionEstablecimiento ?? "",
            ruc: empresaConfig.identificacion,
            razonSocial: empresaConfig.razonSocial,
          }}
        />
      )}

      {!empresaConfig?.certificado && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-[color-mix(in_oklch,var(--warning)_40%,transparent)] bg-[color-mix(in_oklch,var(--warning)_12%,transparent)] px-3 py-2.5 text-xs text-foreground">
          <AlertTriangle className="size-3.5 shrink-0 text-[color-mix(in_oklch,var(--warning)_75%,black)] dark:text-[var(--warning)]" />
          <span className="flex-1">
            Aún no has subido el certificado .p12 de la empresa. Es necesario
            para firmar las facturas antes de enviarlas al SRI.
          </span>
          <Link
            href={`/empresa/${emp.id}/firma-electronica`}
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            <ShieldCheck className="size-3.5" />
            Subir certificado
          </Link>
        </div>
      )}

      {certNoCoincide && empresaConfig?.certificado && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
        >
          <AlertTriangle className="size-3.5 shrink-0" />
          <span className="flex-1">
            El certificado cargado pertenece a{" "}
            {empresaConfig.certificado.titular || "otro titular"} (RUC{" "}
            {rucCertificado ?? "desconocido"}) y no coincide con el RUC de la
            empresa ({empresaConfig.identificacion}). El SRI rechazará las
            facturas hasta que subas un certificado emitido a nombre de la
            empresa.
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

      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">Facturas</p>
            <p className="mt-1 font-mono text-lg font-semibold">{totalCount}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Ambiente: {ambiente}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <CheckCircle2 className="size-3 text-[var(--success)]" />
              Autorizadas
            </p>
            <p className="mt-1 font-mono text-lg font-semibold">{autorizadas}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <AlertTriangle className="size-3 text-destructive" />
              Con error / rechazadas
            </p>
            <p className="mt-1 font-mono text-lg font-semibold">{conError}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">
              Total facturado (autorizadas)
            </p>
            <p className="mt-1 font-mono text-lg font-semibold">
              {money(Number(totalAutorizado._sum.total ?? 0))}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="px-0 pb-0">
          {facturas.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
              <div className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
                <Receipt className="size-5" />
              </div>
              <p className="text-sm font-medium">
                Aún no has emitido facturas electrónicas
              </p>
              <p className="max-w-md text-xs text-muted-foreground">
                Sube el certificado .p12 de la empresa, configura el ambiente
                del SRI y emite tu primera factura.
              </p>
              {esContador && (
                <Link
                  href={`/empresa/${emp.id}/facturacion/nueva`}
                  className={buttonVariants({ size: "sm", className: "mt-2" })}
                >
                  <Plus />
                  Emitir primera factura
                </Link>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Fecha</TableHead>
                  <TableHead>Comprobante</TableHead>
                  <TableHead>Comprador</TableHead>
                  <TableHead className="text-right">Montos</TableHead>
                  <TableHead>Estado SRI</TableHead>
                  <TableHead className="pr-5 text-right">Archivos</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {facturas.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell className="pl-5 whitespace-nowrap text-muted-foreground tabular-nums">
                      {fechaCorta(f.fechaEmision)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <FileText className="size-3.5 text-muted-foreground" />
                        <span className="font-mono text-xs font-medium">
                          {f.numeroComprobante}
                        </span>
                      </div>
                      {f.claveAcceso && (
                        <p
                          className="mt-1 max-w-[220px] truncate font-mono text-[10px] text-muted-foreground"
                          title={f.claveAcceso}
                        >
                          {f.claveAcceso}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="max-w-[220px]">
                      <p className="truncate text-[13px]">
                        {f.razonSocialComprador}
                      </p>
                      <p className="font-mono text-[10px] text-muted-foreground">
                        {f.identificacionComprador}
                      </p>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      <div className="font-medium">{money(Number(f.total))}</div>
                      <div className="text-[10px] text-muted-foreground">
                        Base {money(Number(f.subtotal))} · IVA{" "}
                        {money(Number(f.iva))}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[300px]">
                      <Badge variant={ESTADO_BADGE[f.estado] ?? "outline"}>
                        {ESTADO_LABEL[f.estado] ?? f.estado}
                      </Badge>
                      {f.mensaje && (
                        <p
                          className="mt-1 line-clamp-2 text-[10px] leading-snug text-muted-foreground"
                          title={f.mensaje}
                        >
                          {f.mensaje}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="pr-5">
                      <div className="flex items-center justify-end gap-1.5">
                        {f.estado === "AUTORIZADO" && f.claveAcceso && (
                          <a
                            href={`/empresa/${emp.id}/facturacion/${f.id}/ride`}
                            target="_blank"
                            rel="noreferrer"
                            className={buttonVariants({
                              variant: "outline",
                              size: "sm",
                            })}
                          >
                            RIDE
                          </a>
                        )}
                        {f.claveAcceso && (
                          <a
                            href={`/empresa/${emp.id}/facturacion/${f.id}/xml`}
                            className={buttonVariants({
                              variant: "ghost",
                              size: "sm",
                            })}
                          >
                            XML
                          </a>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {!esContador && (
        <p className="mt-3 text-center text-[11px] text-muted-foreground">
          Solo lectura: puedes consultar facturas y descargar archivos. El
          contador emite las facturas.
        </p>
      )}
    </div>
  );
}
