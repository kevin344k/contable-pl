"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, RotateCcw, Trash2, TriangleAlert, X } from "lucide-react";
import {
  cambiarEstadoVenta,
  eliminarVenta,
} from "@/app/actions/ventas";
import {
  cambiarEstadoCompra,
  eliminarCompra,
} from "@/app/actions/compras";

export function AccionesDocumento({
  empresaId,
  tipo,
  id,
  estado,
}: {
  empresaId: number;
  tipo: "venta" | "compra";
  id: number;
  estado: "PENDIENTE" | "CONTABILIZADA" | "ANULADA";
}) {
  const [pendiente, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function cambiar(nuevoEstado: "PENDIENTE" | "CONTABILIZADA") {
    setError(null);
    startTransition(async () => {
      const r =
        tipo === "venta"
          ? await cambiarEstadoVenta(empresaId, id, nuevoEstado)
          : await cambiarEstadoCompra(empresaId, id, nuevoEstado);
      if (r?.error) setError(r.error);
    });
  }

  function eliminar() {
    const ok = window.confirm(
      `¿Eliminar ${tipo === "venta" ? "esta venta" : "esta compra"}? Esta acción no se puede deshacer.`,
    );
    if (!ok) return;
    setError(null);
    startTransition(async () => {
      const r =
        tipo === "venta"
          ? await eliminarVenta(empresaId, id)
          : await eliminarCompra(empresaId, id);
      if (r?.error) setError(r.error);
    });
  }

  if (pendiente) {
    return (
      <div className="flex justify-end pr-1">
        <Loader2 className="size-4 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex items-center justify-end gap-1">
      {estado === "PENDIENTE" ? (
        <button
          type="button"
          onClick={() => cambiar("CONTABILIZADA")}
          title="Contabilizar"
          aria-label="Contabilizar"
          className="grid size-8 place-items-center rounded-lg text-[var(--success)] hover:bg-[color-mix(in_oklch,var(--success)_12%,transparent)]"
        >
          <Check className="size-4" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => cambiar("PENDIENTE")}
          title="Volver a pendiente"
          aria-label="Volver a pendiente"
          className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent"
        >
          <RotateCcw className="size-3.5" />
        </button>
      )}
      <button
        type="button"
        onClick={eliminar}
        title="Eliminar"
        aria-label="Eliminar"
        className="grid size-8 place-items-center rounded-lg text-destructive hover:bg-destructive/10"
      >
        <Trash2 className="size-3.5" />
      </button>

      {error && (
        <div
          role="alert"
          className="fixed right-4 bottom-4 z-50 flex max-w-sm items-start gap-2.5 rounded-xl border border-destructive/30 bg-card p-3 text-left text-xs text-foreground shadow-xl"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
          <p className="flex-1 leading-relaxed">{error}</p>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Cerrar aviso"
            className="grid size-5 shrink-0 place-items-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
