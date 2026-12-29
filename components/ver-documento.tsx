"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CheckCircle2,
  Eye,
  ExternalLink,
  Info,
  Lock,
  TriangleAlert,
  X,
} from "lucide-react";
import type {
  AsientoVista,
  DocumentoVista,
  EstadoDocumentoVista,
} from "@/lib/documentos";
import { cn, money } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const ESTADO_META: Record<
  EstadoDocumentoVista,
  { label: string; variant: "success" | "warning" | "muted" }
> = {
  CONTABILIZADA: { label: "Contabilizada", variant: "success" },
  PENDIENTE: { label: "Pendiente", variant: "warning" },
  ANULADA: { label: "Anulada", variant: "muted" },
};

/**
 * Icono «Ver» (R3): abre una ventana de solo lectura con el comprobante,
 * sus montos, retenciones y —cuando existe— su asiento contable.
 */
export function VerDocumento({ documento }: { documento: DocumentoVista }) {
  const [abierto, setAbierto] = useState(false);
  const [modo, setModo] = useState<"pdf" | "detalle">(
    documento.pdfUrl ? "pdf" : "detalle",
  );
  const disparadorRef = useRef<HTMLButtonElement>(null);
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const tituloId = useId();
  const estado = ESTADO_META[documento.estado];
  const tipoDoc = documento.campos.find(
    (c) => c.etiqueta === "Tipo de comprobante",
  )?.valor;
  const etiquetaPdf = tipoDoc ? `${tipoDoc} PDF` : "Comprobante PDF";

  useEffect(() => {
    if (!abierto) return;
    const disparador = disparadorRef.current;
    const previoOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cerrarRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setAbierto(false);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previoOverflow;
      disparador?.focus();
    };
  }, [abierto]);

  function cerrar() {
    setAbierto(false);
    disparadorRef.current?.focus();
  }

  return (
    <>
      <button
        ref={disparadorRef}
        type="button"
        onClick={() => setAbierto(true)}
        title="Ver detalle"
        aria-label={`Ver detalle de ${documento.titulo.toLowerCase()} ${documento.referencia}`}
        aria-haspopup="dialog"
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-lg transition-colors",
          documento.estado === "CONTABILIZADA"
            ? "text-primary hover:bg-primary/10"
            : "text-muted-foreground hover:bg-accent hover:text-foreground",
        )}
      >
        <Eye className="size-4" />
      </button>

      {abierto &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby={tituloId}
          >
          <button
            type="button"
            aria-label="Cerrar"
            onClick={cerrar}
            className="absolute inset-0 bg-black/45 backdrop-blur-[1px]"
          />
          <div
            className={cn(
              "relative flex w-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl",
              documento.pdfUrl
                ? "h-[92vh] max-h-[92vh] max-w-5xl"
                : "max-h-[90vh] max-w-2xl",
            )}
          >
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id={tituloId}
                    className="text-base font-semibold tracking-tight"
                  >
                    {documento.titulo}
                  </h2>
                  <Badge variant={estado.variant}>{estado.label}</Badge>
                </div>
                <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
                  {documento.referencia}
                </p>
              </div>
              <button
                ref={cerrarRef}
                type="button"
                onClick={cerrar}
                aria-label="Cerrar"
                className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            {documento.pdfUrl && (
              <div className="flex items-center gap-1 border-b border-border bg-muted/30 px-4 py-1.5">
                <button
                  type="button"
                  onClick={() => setModo("pdf")}
                  className={cn(
                    "rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                    modo === "pdf"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {etiquetaPdf}
                </button>
                <button
                  type="button"
                  onClick={() => setModo("detalle")}
                  className={cn(
                    "rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                    modo === "detalle"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Datos y asiento
                </button>
              </div>
            )}

            {documento.pdfUrl && modo === "pdf" ? (
              <div className="min-h-0 flex-1 bg-muted/30 p-2 sm:p-3">
                <iframe
                  key={documento.pdfUrl}
                  src={`${documento.pdfUrl}#view=FitH`}
                  title={`Comprobante PDF ${documento.referencia}`}
                  className="h-full w-full rounded-lg border border-border bg-white"
                />
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto px-5 py-4">
                <p className="mb-4 flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                  <Lock className="mt-0.5 size-3.5 shrink-0" />
                  Vista de solo lectura. Revisa que el comprobante y su registro
                  sean correctos.
                </p>

              <section aria-label="Comprobante">
                <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Comprobante
                </h3>
                <dl className="grid gap-x-6 gap-y-3 rounded-xl border border-border p-4 sm:grid-cols-2">
                  {documento.campos.map((c) => (
                    <div key={c.etiqueta} className="min-w-0">
                      <dt className="text-[11px] text-muted-foreground">
                        {c.etiqueta}
                      </dt>
                      <dd
                        className={cn(
                          "mt-0.5 text-sm break-words",
                          c.mono && "font-mono text-xs",
                        )}
                      >
                        {c.valor}
                      </dd>
                    </div>
                  ))}
                  {documento.observacion && (
                    <div className="sm:col-span-2">
                      <dt className="text-[11px] text-muted-foreground">
                        Observación
                      </dt>
                      <dd className="mt-0.5 text-sm break-words whitespace-pre-wrap">
                        {documento.observacion}
                      </dd>
                    </div>
                  )}
                </dl>
              </section>

              <section className="mt-4" aria-label="Montos">
                <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Montos
                </h3>
                <div className="overflow-hidden rounded-xl border border-border">
                  {documento.montos.map((m) => (
                    <div
                      key={m.etiqueta}
                      className={cn(
                        "flex items-center justify-between gap-4 px-4 py-2 text-sm",
                        m.tono === "total" &&
                          "border-t border-border bg-muted/40 font-semibold",
                        m.tono === "descuento" && "text-muted-foreground",
                        m.tono === "neto" &&
                          "border-t border-border bg-primary/5 font-semibold",
                      )}
                    >
                      <span>{m.etiqueta}</span>
                      <span className="font-mono tabular-nums">
                        {m.tono === "descuento"
                          ? `− ${money(m.valor)}`
                          : money(m.valor)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="mt-4" aria-label="Asiento contable">
                <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Asiento contable
                </h3>
                {documento.asiento ? (
                  <DetalleAsiento asiento={documento.asiento} />
                ) : (
                  <SinAsiento
                    estado={documento.estado}
                    texto={documento.sinAsientoTexto}
                  />
                )}
              </section>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/30 px-5 py-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Lock className="size-3" />
                Solo lectura
              </span>
              <div className="flex items-center gap-2">
                {documento.pdfUrl && (
                  <a
                    href={documento.pdfUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                    )}
                  >
                    <ExternalLink />
                    Abrir PDF
                  </a>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={cerrar}
                >
                  Cerrar
                </Button>
              </div>
            </div>
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}

function SinAsiento({
  estado,
  texto: textoPropio,
}: {
  estado: EstadoDocumentoVista;
  texto?: string;
}) {
  const texto =
    textoPropio ??
    (estado === "CONTABILIZADA"
      ? "El documento está contabilizado pero su asiento aún no ha sido generado. Puedes generarlo desde Contabilidad → Generar diarios."
      : estado === "ANULADA"
        ? "Documento anulado: no genera asiento contable."
        : "Documento pendiente de contabilizar. Al contabilizarlo se generará su asiento contable.");
  return (
    <div className="flex items-start gap-2 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
      <Info className="mt-0.5 size-3.5 shrink-0" />
      <span>{texto}</span>
    </div>
  );
}

function DetalleAsiento({ asiento }: { asiento: AsientoVista }) {
  const cuadra = Math.abs(asiento.totalDebe - asiento.totalHaber) < 0.005;
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
          <span className="font-mono font-medium text-foreground">
            Asiento {asiento.numero}
          </span>
          <span>{asiento.fecha}</span>
          <span className="max-w-[260px] truncate">{asiento.concepto}</span>
        </div>
        <Badge variant={cuadra ? "success" : "destructive"}>
          {cuadra ? (
            <CheckCircle2 className="size-3" />
          ) : (
            <TriangleAlert className="size-3" />
          )}
          {cuadra ? "Cuadra" : "No cuadra"}
        </Badge>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">Cuenta</TableHead>
            <TableHead>Nombre</TableHead>
            <TableHead className="text-right">Debe</TableHead>
            <TableHead className="pr-4 text-right">Haber</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {asiento.lineas.map((l, i) => (
            <TableRow key={`${l.cuenta}-${i}`}>
              <TableCell className="pl-4 font-mono text-xs">
                {l.cuenta}
              </TableCell>
              <TableCell className="text-[13px]">{l.nombre}</TableCell>
              <TableCell className="text-right font-mono text-xs tabular-nums">
                {l.debe ? money(l.debe) : "—"}
              </TableCell>
              <TableCell className="pr-4 text-right font-mono text-xs tabular-nums">
                {l.haber ? money(l.haber) : "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-1 border-t border-border bg-muted/30 px-4 py-2 text-xs font-semibold">
        <span>
          Total debe
          <span className="ml-1 font-mono tabular-nums">
            {money(asiento.totalDebe)}
          </span>
        </span>
        <span>
          Total haber
          <span className="ml-1 font-mono tabular-nums">
            {money(asiento.totalHaber)}
          </span>
        </span>
      </div>
    </div>
  );
}
