"use client";

import { useActionState, useEffect, useId, useState } from "react";
import {
  CheckCircle2,
  FileUp,
  Loader2,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  importarComprobantesAction,
  type EstadoImportacionSri,
} from "@/app/actions/comprobantes-sri";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/**
 * Botón + modal para cargar comprobantes del SRI (XML/CSV/TXT o XML pegado).
 */
export function ImportarComprobantesSri({ empresaId }: { empresaId: number }) {
  const [abierto, setAbierto] = useState(false);

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => setAbierto(true)}
      >
        <FileUp />
        Cargar comprobantes
      </Button>
      {abierto && (
        <ModalImportar
          empresaId={empresaId}
          onCerrar={() => setAbierto(false)}
        />
      )}
    </>
  );
}

function ModalImportar({
  empresaId,
  onCerrar,
}: {
  empresaId: number;
  onCerrar: () => void;
}) {
  const tituloId = useId();
  const accion = importarComprobantesAction.bind(null, empresaId);
  const [estado, formAction, pendiente] = useActionState<
    EstadoImportacionSri,
    FormData
  >(accion, {});
  const errores = estado.errores ?? [];

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !pendiente) onCerrar();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pendiente, onCerrar]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={tituloId}
    >
      <button
        type="button"
        aria-label="Cerrar"
        onClick={() => !pendiente && onCerrar()}
        className="absolute inset-0 bg-black/45 backdrop-blur-[1px]"
      />
      <div className="glass-strong relative my-4 w-full max-w-lg overflow-hidden rounded-3xl text-left shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <FileUp className="size-4" />
            </span>
            <h2 id={tituloId} className="text-base font-semibold tracking-tight">
              Cargar comprobantes
            </h2>
          </div>
          <button
            type="button"
            onClick={() => !pendiente && onCerrar()}
            aria-label="Cerrar"
            className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <form action={formAction} className="flex flex-col gap-3 px-5 py-4">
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
                {estado.importados ?? 0} importado
                {(estado.importados ?? 0) === 1 ? "" : "s"} ·{" "}
                {estado.omitidos ?? 0} omitido
                {(estado.omitidos ?? 0) === 1 ? "" : "s"} · {errores.length}{" "}
                error{errores.length === 1 ? "" : "es"}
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

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sri-archivos">Archivos XML / CSV / TXT</Label>
            <Input
              id="sri-archivos"
              name="archivos"
              type="file"
              accept=".xml,.csv,.txt,text/xml,application/xml,text/csv,text/plain"
              multiple
              className="h-auto py-1.5 file:mr-3"
            />
          </div>

          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer select-none hover:text-foreground">
              Pegar XML
            </summary>
            <div className="mt-2.5 flex flex-col gap-2">
              <Label htmlFor="sri-xml">XML del comprobante</Label>
              <Textarea
                id="sri-xml"
                name="xmlPegado"
                rows={4}
                placeholder="<factura>…</factura>"
                className="font-mono text-[11px]"
              />
            </div>
          </details>

          <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={onCerrar}
              disabled={pendiente}
            >
              Cerrar
            </Button>
            <Button type="submit" disabled={pendiente}>
              {pendiente ? (
                <Loader2 className="animate-spin" />
              ) : (
                <FileUp />
              )}
              {pendiente ? "Importando…" : "Importar"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
