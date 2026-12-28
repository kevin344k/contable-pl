"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  FileUp,
  Loader2,
  RefreshCw,
  TriangleAlert,
  X,
} from "lucide-react";
import { sincronizarSriAction } from "@/app/actions/sri-credenciales";
import { Button, buttonVariants } from "@/components/ui/button";

const SRI_PORTAL_URL =
  "https://srienlinea.sri.gob.ec/comprobantes-electronicos-internet/pages/consultas/recibidos/comprobantesRecibidos.jsf?pathMPT=Facturacion";

export function SincronizarSriButton({
  empresaId,
  tieneCredenciales,
}: {
  empresaId: number;
  tieneCredenciales: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const [resultado, setResultado] = useState<
    { ok: true; mensaje: string } | { ok: false; error: string } | null
  >(null);
  const [pendiente, startTransition] = useTransition();

  const abrir = () => {
    setAbierto(true);
    setResultado(null);
    if (!tieneCredenciales) return;
    startTransition(async () => {
      try {
        const res = await sincronizarSriAction(empresaId);
        if (res.ok) {
          setResultado({
            ok: true,
            mensaje: res.mensaje ?? "Acceso a SRI en Línea verificado.",
          });
        } else {
          setResultado({
            ok: false,
            error: res.error ?? "No se pudo verificar el acceso al SRI.",
          });
        }
      } catch {
        setResultado({
          ok: false,
          error:
            "No se pudo conectar con SRI en Línea. Intenta nuevamente en unos minutos.",
        });
      }
    });
  };

  const cerrar = () => {
    if (pendiente) return;
    setAbierto(false);
  };

  return (
    <>
      <Button type="button" size="sm" onClick={abrir}>
        <RefreshCw />
        Sincronizar con SRI
      </Button>

      {abierto && (
        <div
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sincronizar-sri-titulo"
        >
          <button
            type="button"
            aria-label="Cerrar"
            onClick={cerrar}
            className="absolute inset-0 bg-black/45 backdrop-blur-[1px]"
          />
          <div className="relative my-4 w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div className="flex items-start gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <RefreshCw className="size-4" />
                </span>
                <div>
                  <h2
                    id="sincronizar-sri-titulo"
                    className="text-base font-semibold tracking-tight"
                  >
                    Sincronizar con SRI
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Comprobantes electrónicos recibidos y emitidos
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={cerrar}
                disabled={pendiente}
                aria-label="Cerrar"
                className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex flex-col gap-4 px-5 py-4 text-sm">
              {!tieneCredenciales && (
                <>
                  <div className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/8 px-3 py-2.5 text-xs leading-relaxed">
                    <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    <span>
                      Primero guarda las credenciales de SRI en Línea de esta
                      empresa en{" "}
                      <Link
                        href={`/empresa/${empresaId}/firma-electronica#credenciales-sri`}
                        className="font-medium text-primary underline-offset-2 hover:underline"
                        onClick={cerrar}
                      >
                        Firma y acceso SRI → Credenciales de SRI en Línea
                      </Link>
                      .
                    </span>
                  </div>
                  <div className="flex justify-end">
                    <Button type="button" variant="outline" onClick={cerrar}>
                      Cerrar
                    </Button>
                  </div>
                </>
              )}

              {tieneCredenciales && pendiente && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-3 text-xs text-muted-foreground"
                >
                  <Loader2 className="size-4 animate-spin text-primary" />
                  Verificando acceso con SRI en Línea…
                </div>
              )}

              {tieneCredenciales && !pendiente && resultado?.ok === false && (
                <>
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
                  >
                    <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                    <span>{resultado.error}</span>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Link
                      href={`/empresa/${empresaId}/firma-electronica#credenciales-sri`}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                      onClick={cerrar}
                    >
                      Revisar credenciales
                    </Link>
                    <Button type="button" size="sm" onClick={abrir}>
                      Reintentar
                    </Button>
                  </div>
                </>
              )}

              {tieneCredenciales && !pendiente && resultado?.ok === true && (
                <>
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-lg border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] px-3 py-2.5 text-xs"
                  >
                    <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-[var(--success)]" />
                    <span>{resultado.mensaje}</span>
                  </div>

                  <div className="rounded-lg border border-border bg-muted/40 px-3 py-3 text-xs leading-relaxed text-muted-foreground">
                    <p className="font-medium text-foreground">
                      Descarga asistida de comprobantes
                    </p>
                    <p className="mt-1">
                      El portal del SRI pide un captcha invisible para listar
                      comprobantes recibidos y no ofrece un servicio público
                      para descargarlos automáticamente desde el servidor.
                      Sigue estos pasos:
                    </p>
                    <ol className="mt-2 flex list-decimal flex-col gap-1.5 pl-4">
                      <li>
                        Abre SRI en Línea y entra a{" "}
                        <strong>
                          Facturación Electrónica → Comprobantes electrónicos
                          recibidos
                        </strong>{" "}
                        o <strong>emitidos</strong>.
                      </li>
                      <li>
                        Elige el período y el tipo de comprobante, completa la
                        consulta y descarga los archivos <strong>XML</strong> o{" "}
                        <strong>CSV</strong>.
                      </li>
                      <li>
                        Vuelve aquí y súbelos en{" "}
                        <strong>Cargar comprobantes XML/CSV</strong>; se
                        importan a esta bandeja para procesarlos y
                        contabilizarlos.
                      </li>
                    </ol>
                  </div>

                  <div className="flex flex-wrap justify-end gap-2">
                    <Link
                      href={`/empresa/${empresaId}/firma-electronica#cargar-xml`}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                      onClick={cerrar}
                    >
                      <FileUp />
                      Cargar XML/CSV
                    </Link>
                    <a
                      href={SRI_PORTAL_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants({ variant: "default", size: "sm" })}
                    >
                      <ExternalLink />
                      Abrir SRI en Línea
                    </a>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
