"use client";

import { useCallback, useEffect, useId, useRef, useState, useTransition } from "react";
import {
  Ban,
  CheckCircle2,
  Eye,
  Info,
  Loader2,
  TriangleAlert,
  X,
} from "lucide-react";
import { anularAsientoAction } from "@/app/actions/asientos";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn, money } from "@/lib/format";

export type LineaAsientoLista = {
  cuentaId: number;
  cuenta: string;
  nombre: string;
  centroCosto: string | null;
  tercero: string | null;
  documento: string | null;
  debe: number;
  haber: number;
};

export type AsientoLista = {
  id: number;
  numero: string;
  fecha: string;
  concepto: string;
  estado: "CONTABILIZADO" | "ANULADO";
  origen: "MANUAL" | "VENTA" | "COMPRA" | "GASTO";
  origenLabel: string;
  lineas: LineaAsientoLista[];
  totalDebe: number;
  totalHaber: number;
};

export function LibroDiarioCliente({
  empresaId,
  asientos,
}: {
  empresaId: number;
  asientos: AsientoLista[];
}) {
  const [detalleId, setDetalleId] = useState<number | null>(null);
  const detalle = asientos.find((a) => a.id === detalleId) ?? null;
  const cerrar = useCallback(() => setDetalleId(null), []);

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-5">Número</TableHead>
            <TableHead>Fecha</TableHead>
            <TableHead>Concepto</TableHead>
            <TableHead>Origen</TableHead>
            <TableHead className="text-right">Debe</TableHead>
            <TableHead className="text-right">Haber</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="pr-5 text-right">Ver</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {asientos.map((a) => (
            <TableRow
              key={a.id}
              className={cn(a.estado === "ANULADO" && "opacity-60")}
            >
              <TableCell className="pl-5 font-mono text-xs font-medium">
                {a.numero}
              </TableCell>
              <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                {a.fecha}
              </TableCell>
              <TableCell className="max-w-[300px] truncate text-[13px]">
                {a.concepto}
              </TableCell>
              <TableCell>
                <Badge variant={a.origen === "MANUAL" ? "default" : "outline"}>
                  {a.origenLabel}
                </Badge>
              </TableCell>
              <TableCell className="text-right font-mono text-xs tabular-nums">
                {money(a.totalDebe)}
              </TableCell>
              <TableCell className="text-right font-mono text-xs tabular-nums">
                {money(a.totalHaber)}
              </TableCell>
              <TableCell>
                <Badge
                  variant={a.estado === "CONTABILIZADO" ? "success" : "muted"}
                >
                  {a.estado === "CONTABILIZADO" ? "Contabilizado" : "Anulado"}
                </Badge>
              </TableCell>
              <TableCell className="pr-5">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setDetalleId(a.id)}
                    title="Ver asiento"
                    aria-label={`Ver asiento ${a.numero}`}
                    aria-haspopup="dialog"
                    className={cn(
                      "grid size-8 place-items-center rounded-lg transition-colors",
                      a.estado === "CONTABILIZADO"
                        ? "text-primary hover:bg-primary/10"
                        : "text-muted-foreground hover:bg-accent hover:text-foreground",
                    )}
                  >
                    <Eye className="size-4" />
                  </button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {detalle && (
        <DetalleAsientoModal
          key={detalle.id}
          empresaId={empresaId}
          asiento={detalle}
          onCerrar={cerrar}
        />
      )}
    </>
  );
}

function DetalleAsientoModal({
  empresaId,
  asiento,
  onCerrar,
}: {
  empresaId: number;
  asiento: AsientoLista;
  onCerrar: () => void;
}) {
  const [pendiente, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const tituloId = useId();

  useEffect(() => {
    const previoOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cerrarRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCerrar();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previoOverflow;
    };
  }, [onCerrar]);

  const cuadra = Math.abs(asiento.totalDebe - asiento.totalHaber) < 0.005;
  const esManual = asiento.origen === "MANUAL";
  const puedeAnular = esManual && asiento.estado === "CONTABILIZADO";

  function anular() {
    const ok = window.confirm(
      `¿Anular el asiento ${asiento.numero}? El asiento quedará registrado como anulado y no sumará en el libro mayor.`,
    );
    if (!ok) return;
    setError(null);
    startTransition(async () => {
      const r = await anularAsientoAction(empresaId, asiento.id);
      if (r?.error) setError(r.error);
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={tituloId}
    >
      <button
        type="button"
        aria-label="Cerrar"
        onClick={onCerrar}
        className="absolute inset-0 bg-black/45 backdrop-blur-[1px]"
      />
      <div className="relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={tituloId} className="text-base font-semibold tracking-tight">
                Asiento {asiento.numero}
              </h2>
              <Badge variant={esManual ? "default" : "outline"}>
                {asiento.origenLabel}
              </Badge>
              <Badge
                variant={
                  asiento.estado === "CONTABILIZADO" ? "success" : "muted"
                }
              >
                {asiento.estado === "CONTABILIZADO"
                  ? "Contabilizado"
                  : "Anulado"}
              </Badge>
              <Badge variant={cuadra ? "success" : "destructive"}>
                {cuadra ? (
                  <CheckCircle2 className="size-3" />
                ) : (
                  <TriangleAlert className="size-3" />
                )}
                {cuadra ? "Cuadra" : "No cuadra"}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {asiento.fecha} · {asiento.concepto}
            </p>
          </div>
          <button
            ref={cerrarRef}
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {error && (
            <div
              role="alert"
              className="mb-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
            >
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!esManual && (
            <p className="mb-3 flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              Asiento generado automáticamente desde{" "}
              {asiento.origenLabel.toLowerCase()}. Para anularlo, devuelve el
              documento de origen a Pendiente o Anulado.
            </p>
          )}

          <div className="overflow-hidden rounded-xl border border-border">
            <div className="overflow-x-auto">
            <Table className="min-w-[860px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Cuenta</TableHead>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Centro de costo</TableHead>
                  <TableHead>Tercero</TableHead>
                  <TableHead>Documento</TableHead>
                  <TableHead className="text-right">Debe</TableHead>
                  <TableHead className="pr-4 text-right">Haber</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {asiento.lineas.map((l, i) => (
                  <TableRow key={`${l.cuentaId}-${i}`}>
                    <TableCell className="pl-4 font-mono text-xs">
                      {l.cuenta}
                    </TableCell>
                    <TableCell className="min-w-[160px] text-[13px]">
                      {l.nombre}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {l.centroCosto ?? "—"}
                    </TableCell>
                    <TableCell className="max-w-[150px] truncate text-xs text-muted-foreground">
                      {l.tercero ?? "—"}
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-muted-foreground">
                      {l.documento ?? "—"}
                    </TableCell>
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
            </div>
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
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/30 px-5 py-3">
          <div>
            {puedeAnular && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={anular}
                disabled={pendiente}
                className="text-destructive hover:bg-destructive/10"
              >
                {pendiente ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Ban className="size-3.5" />
                )}
                {pendiente ? "Anulando…" : "Anular asiento"}
              </Button>
            )}
            {asiento.estado === "ANULADO" && (
              <span className="text-[11px] text-muted-foreground">
                Asiento anulado: no suma en el libro mayor.
              </span>
            )}
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onCerrar}>
            Cerrar
          </Button>
        </div>
      </div>
    </div>
  );
}
