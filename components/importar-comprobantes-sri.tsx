"use client";

import { useActionState } from "react";
import { CheckCircle2, FileUp, Loader2, TriangleAlert } from "lucide-react";
import {
  importarComprobantesAction,
  type EstadoImportacionSri,
} from "@/app/actions/comprobantes-sri";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/**
 * Carga de comprobantes del SRI (R4): archivos XML/CSV o XML pegado.
 * Muestra el resumen de importados/omitidos y los errores por archivo o fila.
 */
export function ImportarComprobantesSri({ empresaId }: { empresaId: number }) {
  const accion = importarComprobantesAction.bind(null, empresaId);
  const [estado, formAction, pendiente] = useActionState<
    EstadoImportacionSri,
    FormData
  >(accion, {});

  const errores = estado.errores ?? [];

  return (
    <Card className="mb-4">
      <CardContent className="p-5">
        <div className="mb-3 flex items-start gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <FileUp className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold tracking-tight">
              Cargar comprobantes del SRI
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Sube XML del SRI (factura, nota de crédito/débito, comprobante de
              retención, guía de remisión, liquidación de compra, nota de venta),
              un CSV con el mismo detalle o el reporte TXT de recibidos del SRI.
              Cada comprobante se clasifica como recibido o emitido según el RUC
              de la empresa. Solo se aceptan comprobantes cuyo emisor o
              receptor coincida con el RUC de la empresa activa; los duplicados
              se controlan por empresa.
            </p>
          </div>
        </div>

        <form action={formAction} className="flex flex-col gap-3">
          {estado.error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
            >
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              <span className="flex-1">{estado.error}</span>
            </div>
          )}

          {estado.ok && (
            <div
              role="status"
              className="rounded-lg border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] px-3 py-2.5 text-xs text-foreground"
            >
              <p className="flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="size-3.5 text-[var(--success)]" />
                {estado.importados ?? 0} comprobante
                {(estado.importados ?? 0) === 1 ? "" : "s"} importado
                {(estado.importados ?? 0) === 1 ? "" : "s"} ·{" "}
                {estado.omitidos ?? 0} omitido
                {(estado.omitidos ?? 0) === 1 ? "" : "s"} (ya existían en esta
                empresa) ·{" "}
                {errores.length} error{errores.length === 1 ? "" : "es"}
              </p>
              {errores.length > 0 && (
                <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-[11px] text-muted-foreground">
                  {errores.map((e, i) => (
                    <li key={i} className="break-words">
                      {e}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-end gap-3">
            <div className="flex min-w-[260px] flex-1 flex-col gap-1.5">
              <Label htmlFor="sri-archivos">Archivos XML, CSV o TXT</Label>
              <Input
                id="sri-archivos"
                name="archivos"
                type="file"
                accept=".xml,.csv,.txt,text/xml,application/xml,text/csv,text/plain"
                multiple
                className="h-auto py-1.5 file:mr-3"
              />
            </div>
            <Button type="submit" disabled={pendiente}>
              {pendiente ? (
                <Loader2 className="animate-spin" />
              ) : (
                <FileUp />
              )}
              {pendiente ? "Importando…" : "Importar comprobantes"}
            </Button>
          </div>

          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer select-none hover:text-foreground">
              ¿Sin archivo? Pega un XML o revisa el formato CSV/TXT
            </summary>
            <div className="mt-2.5 flex flex-col gap-2">
              <Label htmlFor="sri-xml">Pegar XML</Label>
              <Textarea
                id="sri-xml"
                name="xmlPegado"
                rows={4}
                placeholder="<factura>…</factura>"
                className="font-mono text-[11px]"
              />
              <p className="text-[11px] leading-relaxed">
                CSV con encabezados:{" "}
                <code className="break-all">
                  tipo, claveAcceso, numero, fechaEmision, rucEmisor,
                  razonSocialEmisor, rucReceptor, razonSocialReceptor,
                  baseImponible, iva, total, estadoSri, documentoRelacionado
                </code>
                . También se acepta el TXT de comprobantes recibidos del SRI
                (columnas separadas por tabulador: RUC_EMISOR,
                TIPO_COMPROBANTE, SERIE_COMPROBANTE, CLAVE_ACCESO, etc.).
                Fecha dd/mm/aaaa o aaaa-mm-dd; separador coma, punto y coma o
                tabulador. El tipo puede ser FACTURA, NOTA_CREDITO,
                NOTA_DEBITO, COMPROBANTE_RETENCION, GUIA_REMISION,
                LIQUIDACION_COMPRA o NOTA_VENTA.
              </p>
            </div>
          </details>
        </form>
      </CardContent>
    </Card>
  );
}
