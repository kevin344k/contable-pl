"use client";

import { useTransition } from "react";
import { Check, Loader2, RotateCcw, Trash2 } from "lucide-react";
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

  function cambiar(nuevoEstado: "PENDIENTE" | "CONTABILIZADA") {
    startTransition(async () => {
      if (tipo === "venta") {
        await cambiarEstadoVenta(empresaId, id, nuevoEstado);
      } else {
        await cambiarEstadoCompra(empresaId, id, nuevoEstado);
      }
    });
  }

  function eliminar() {
    const ok = window.confirm(
      `¿Eliminar ${tipo === "venta" ? "esta venta" : "esta compra"}? Esta acción no se puede deshacer.`,
    );
    if (!ok) return;
    startTransition(async () => {
      if (tipo === "venta") {
        await eliminarVenta(empresaId, id);
      } else {
        await eliminarCompra(empresaId, id);
      }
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
    </div>
  );
}
