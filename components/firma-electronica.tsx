"use client";

import { useActionState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Info,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  Upload,
} from "lucide-react";
import {
  eliminarCertificadoEmpresaAction,
  subirCertificadoEmpresaAction,
  type EstadoCertificadoEmpresa,
} from "@/app/actions/certificado-empresa";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fechaCorta } from "@/lib/format";
import {
  identificacionCertificadoCoincide,
  normalizarIdentificacionCertificado,
  rucDeCertificado,
} from "@/lib/certificado-identificacion";

export type CertificadoEmpresaVista = {
  nombreArchivo: string;
  titular: string | null;
  identificacion: string | null;
  emisor: string | null;
  numeroSerie: string | null;
  huellaSha256: string | null;
  validoDesde: string | null;
  validoHasta: string | null;
  createdAt: string;
  updatedAt: string;
  subidoPor: string | null;
};

type VarianteBadge =
  | "success"
  | "warning"
  | "destructive"
  | "muted"
  | "default"
  | "secondary"
  | "outline";

function estadoVigencia(validoHasta: string | null): {
  label: string;
  variant: VarianteBadge;
  detalle: string;
} {
  if (!validoHasta) {
    return {
      label: "Sin vigencia registrada",
      variant: "muted",
      detalle: "El certificado no informó su fecha de vencimiento.",
    };
  }
  const fin = new Date(validoHasta).getTime();
  if (!Number.isFinite(fin)) {
    return {
      label: "Sin vigencia registrada",
      variant: "muted",
      detalle: "El certificado no informó su fecha de vencimiento.",
    };
  }
  const restanteMs = fin - Date.now();
  if (restanteMs < 0) {
    return {
      label: "Vencido",
      variant: "destructive",
      detalle: `Venció el ${fechaCorta(validoHasta)}. Sube un certificado vigente.`,
    };
  }
  const dias = Math.ceil(restanteMs / 86_400_000);
  if (dias <= 30) {
    return {
      label: `Vence en ${dias} ${dias === 1 ? "día" : "días"}`,
      variant: "warning",
      detalle: `Vigente hasta el ${fechaCorta(validoHasta)}. Conviene renovarlo pronto.`,
    };
  }
  return {
    label: "Vigente",
    variant: "success",
    detalle: `Vigente hasta el ${fechaCorta(validoHasta)}.`,
  };
}

export function FirmaElectronica({
  empresaId,
  empresaRuc,
  certificado,
}: {
  empresaId: number;
  empresaRuc: string;
  certificado: CertificadoEmpresaVista | null;
}) {
  const [estadoSubida, accionSubida, pendienteSubida] = useActionState<
    EstadoCertificadoEmpresa,
    FormData
  >(subirCertificadoEmpresaAction.bind(null, empresaId), {});

  const [estadoEliminar, accionEliminar, pendienteEliminar] = useActionState<
    EstadoCertificadoEmpresa,
    FormData
  >(eliminarCertificadoEmpresaAction.bind(null, empresaId), {});

  const vigencia = certificado
    ? estadoVigencia(certificado.validoHasta)
    : null;

  const idCertificado =
    normalizarIdentificacionCertificado(certificado?.identificacion) ?? "";
  const rucLimpio = empresaRuc.replace(/\D/g, "");
  const identificacionNoCoincide = Boolean(
    idCertificado &&
      rucLimpio &&
      !identificacionCertificadoCoincide(idCertificado, rucLimpio),
  );

  return (
    <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
      <div className="flex flex-col gap-4">
        {certificado ? (
          <Card>
            <CardContent className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[color-mix(in_oklch,var(--success)_15%,transparent)] text-[var(--success)]">
                    <ShieldCheck className="size-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold tracking-tight">
                      Certificado de la empresa
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Archivo y contraseña guardados cifrados; la contraseña no
                      se vuelve a mostrar.
                    </p>
                  </div>
                </div>
                {vigencia && (
                  <Badge variant={vigencia.variant}>{vigencia.label}</Badge>
                )}
              </div>

              {identificacionNoCoincide && (
                <div
                  role="status"
                  className="mt-3 flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/8 px-3 py-2.5 text-xs text-foreground"
                >
                  <Info className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  <span>
                    El certificado pertenece a{" "}
                    <span className="font-medium">
                      {certificado.titular || "el firmante"}
                    </span>{" "}
                    (RUC{" "}
                    <span className="font-mono">
                      {rucDeCertificado(idCertificado) ?? idCertificado}
                    </span>
                    ) y no coincide con el RUC de la empresa (
                    <span className="font-mono">{rucLimpio}</span>). El SRI
                    rechazará las facturas electrónicas si el RUC del
                    certificado no coincide con el del emisor: sube un
                    certificado emitido a nombre de la empresa o usa la empresa
                    cuyo RUC coincide con el certificado.
                  </span>
                </div>
              )}

              <dl className="mt-4 grid gap-x-6 gap-y-3 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">Archivo</dt>
                  <dd className="mt-0.5 break-all font-medium">
                    {certificado.nombreArchivo}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Titular</dt>
                  <dd className="mt-0.5 break-words font-medium">
                    {certificado.titular || "No informado"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">
                    Identificación (RUC / cédula)
                  </dt>
                  <dd className="mt-0.5 font-mono font-medium">
                    {idCertificado || "No informada"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Emisor</dt>
                  <dd className="mt-0.5 break-words font-medium">
                    {certificado.emisor || "No informado"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Vigencia</dt>
                  <dd className="mt-0.5 flex items-start gap-1.5 font-medium">
                    <CalendarClock className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                    <span>
                      {certificado.validoDesde
                        ? fechaCorta(certificado.validoDesde)
                        : "—"}{" "}
                      al{" "}
                      {certificado.validoHasta
                        ? fechaCorta(certificado.validoHasta)
                        : "—"}
                    </span>
                  </dd>
                  {vigencia && (
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {vigencia.detalle}
                    </p>
                  )}
                </div>
                <div>
                  <dt className="text-muted-foreground">Cargado</dt>
                  <dd className="mt-0.5 font-medium">
                    {fechaCorta(certificado.updatedAt)}
                    {certificado.subidoPor
                      ? ` · ${certificado.subidoPor}`
                      : ""}
                  </dd>
                </div>
                {certificado.numeroSerie && (
                  <div className="sm:col-span-2">
                    <dt className="text-muted-foreground">
                      Número de serie
                    </dt>
                    <dd className="mt-0.5 break-all font-mono text-[11px]">
                      {certificado.numeroSerie}
                    </dd>
                  </div>
                )}
                {certificado.huellaSha256 && (
                  <div className="sm:col-span-2">
                    <dt className="text-muted-foreground">
                      Huella SHA-256 del certificado
                    </dt>
                    <dd className="mt-0.5 break-all font-mono text-[10px] leading-relaxed text-muted-foreground">
                      {certificado.huellaSha256}
                    </dd>
                  </div>
                )}
              </dl>

              <form
                action={accionEliminar}
                onSubmit={(e) => {
                  if (
                    !window.confirm(
                      `¿Eliminar el certificado "${certificado.nombreArchivo}" de esta empresa? Podrás volver a subirlo después.`,
                    )
                  ) {
                    e.preventDefault();
                  }
                }}
                className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-4"
              >
                {estadoEliminar.error && (
                  <p
                    role="alert"
                    className="flex w-full items-start gap-1.5 text-xs text-destructive"
                  >
                    <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                    {estadoEliminar.error}
                  </p>
                )}
                {estadoEliminar.ok && (
                  <p
                    role="status"
                    className="flex w-full items-center gap-1.5 text-xs text-[var(--success)]"
                  >
                    <CheckCircle2 className="size-3.5 shrink-0" />
                    {estadoEliminar.mensaje}
                  </p>
                )}
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  disabled={pendienteEliminar}
                  className="text-destructive hover:bg-destructive/10"
                >
                  {pendienteEliminar ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <Trash2 />
                  )}
                  {pendienteEliminar ? "Eliminando…" : "Eliminar certificado"}
                </Button>
                <span className="text-[11px] text-muted-foreground">
                  También puedes reemplazarlo subiendo uno nuevo abajo.
                </span>
              </form>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="flex flex-col items-center gap-2 px-6 py-10 text-center">
              <span className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
                <ShieldCheck className="size-5" />
              </span>
              <p className="text-sm font-medium">
                Aún no hay certificado de firma electrónica
              </p>
              <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
                Sube aquí el archivo <span className="font-mono">.p12</span> (o{" "}
                <span className="font-mono">.pfx</span>) de la empresa y su
                contraseña. Quedará asociado solo a esta empresa y se usará para
                firmar documentos electrónicos.
              </p>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="p-5">
            <div className="mb-3 flex items-start gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <Upload className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold tracking-tight">
                  {certificado
                    ? "Reemplazar certificado (.p12)"
                    : "Subir certificado (.p12)"}
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Selecciona el archivo de tu firma electrónica y escribe su
                  contraseña. Se valida al instante que el archivo abra con esa
                  contraseña antes de guardarlo.
                </p>
              </div>
            </div>

            {estadoSubida.error && (
              <div
                role="alert"
                className="mb-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
              >
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                <span className="flex-1">{estadoSubida.error}</span>
              </div>
            )}

            {estadoSubida.ok && (
              <div
                role="status"
                className="mb-3 flex items-start gap-2 rounded-lg border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] px-3 py-2.5 text-xs text-foreground"
              >
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-[var(--success)]" />
                <span className="flex-1">
                  {estadoSubida.mensaje ??
                    "Certificado cargado y cifrado correctamente."}
                </span>
              </div>
            )}

            <form
              key={certificado?.huellaSha256 ?? "sin-certificado"}
              action={accionSubida}
              className="flex flex-col gap-3"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="certificado-archivo">
                    Archivo .p12 o .pfx
                  </Label>
                  <Input
                    id="certificado-archivo"
                    name="archivo"
                    type="file"
                    accept=".p12,.pfx,application/x-pkcs12,application/x-pkcs12-cert"
                    className="h-auto py-1.5 file:mr-3"
                    required
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Tamaño máximo 5 MB.
                  </p>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="certificado-clave">
                    Contraseña del certificado
                  </Label>
                  <Input
                    id="certificado-clave"
                    name="clave"
                    type="password"
                    placeholder="Contraseña del .p12"
                    autoComplete="new-password"
                    maxLength={200}
                    required
                  />
                  <p className="text-[11px] text-muted-foreground">
                    La contraseña no se muestra ni se envía por correo.
                  </p>
                </div>
              </div>
              <div className="flex justify-end">
                <Button type="submit" disabled={pendienteSubida}>
                  {pendienteSubida ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <KeyRound />
                  )}
                  {pendienteSubida
                    ? "Validando certificado…"
                    : certificado
                      ? "Reemplazar certificado"
                      : "Subir certificado"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-4">
        <Card>
          <CardContent className="p-5 text-xs leading-relaxed text-muted-foreground">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Lock className="size-4 text-primary" />
              Seguridad del certificado
            </div>
            <ul className="mt-3 flex list-disc flex-col gap-2 pl-4">
              <li>
                El archivo <span className="font-mono">.p12</span> y su
                contraseña se guardan <strong>cifrados</strong> (AES-256-GCM) en
                la base de datos, asociados únicamente a esta empresa.
              </li>
              <li>
                Solo un usuario <strong>contador</strong> de la empresa puede
                subir, reemplazar o eliminar el certificado.
              </li>
              <li>
                La clave privada y la contraseña nunca se muestran en pantalla
                ni se incluyen en las respuestas de la aplicación.
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 text-xs leading-relaxed text-muted-foreground">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Info className="size-4 text-primary" />
              ¿Firma o descarga del SRI?
            </div>
            <p className="mt-3">
              El certificado <span className="font-mono">.p12</span> es tu{" "}
              <strong>firma electrónica</strong>: sirve para firmar comprobantes
              y documentos. Para acceder a{" "}
              <strong>SRI en Línea</strong> se usan las credenciales
              (usuario/clave) que puedes guardar y verificar en la sección{" "}
              <a
                href="#credenciales-sri"
                className="font-medium text-primary underline-offset-2 hover:underline"
              >
                Credenciales de SRI en Línea
              </a>
              .
            </p>
            <p className="mt-2 rounded-lg bg-muted/60 px-3 py-2 text-[11px]">
              La consulta masiva de comprobantes recibidos en el portal del SRI
              utiliza un captcha invisible que requiere un navegador real, por
              lo que la descarga automática desde el servidor no es posible sin
              esa validación. Mientras tanto, puedes descargar los XML/CSV
              desde SRI en Línea y subirlos en{" "}
              <a
                href="#cargar-xml"
                className="font-medium text-primary underline-offset-2 hover:underline"
              >
                Cargar comprobantes XML/CSV
              </a>
              ; se importan a la misma bandeja de Comprobantes SRI.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
