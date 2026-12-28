"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { Loader2, Trash2, TriangleAlert, X } from "lucide-react";
import {
  eliminarEmpresaAction,
  type EstadoEliminarEmpresa,
} from "@/app/actions/empresa";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/format";

export function EliminarEmpresa({
  empresaId,
  empresaNombre,
  puedeEliminar,
}: {
  empresaId: number;
  empresaNombre: string;
  puedeEliminar: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const [estado, accion, pendiente] = useActionState<
    EstadoEliminarEmpresa,
    FormData
  >(eliminarEmpresaAction.bind(null, empresaId), {});
  const tituloId = useId();
  const inputId = useId();
  const confirmado = texto.trim().toUpperCase() === "ELIMINAR";

  useEffect(() => {
    if (!abierto) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !pendiente) setAbierto(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [abierto, pendiente]);

  return (
    <>
      <button
        type="button"
        disabled={!puedeEliminar}
        aria-label={`Eliminar empresa ${empresaNombre}`}
        title="Eliminar empresa"
        onClick={() => {
          if (!puedeEliminar) return;
          setTexto("");
          setAbierto(true);
        }}
        className={cn(
          "trash-btn absolute right-3 bottom-3 z-10 grid size-8 place-items-center rounded-lg border border-border bg-card/80 text-muted-foreground shadow-xs backdrop-blur-sm transition-all hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive",
          !puedeEliminar &&
            "cursor-not-allowed opacity-35 hover:border-border hover:bg-card/80 hover:text-muted-foreground",
        )}
      >
        <Trash2 className="size-4" />
      </button>

      {abierto && (
        <div
          className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={tituloId}
        >
          <button
            type="button"
            aria-label="Cerrar"
            onClick={() => !pendiente && setAbierto(false)}
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          />
          <div className="glass-strong relative my-4 w-full max-w-md overflow-hidden rounded-3xl shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-border/70 px-5 py-4">
              <div className="flex items-start gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-destructive/10 text-destructive">
                  <TriangleAlert className="size-4" />
                </span>
                <div>
                  <h2
                    id={tituloId}
                    className="text-base font-semibold tracking-tight"
                  >
                    Eliminar empresa
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    Se eliminará{" "}
                    <span className="font-medium text-foreground">
                      {empresaNombre}
                    </span>{" "}
                    y todos sus datos: movimientos, clientes, comprobantes y
                    configuración SRI. Esta acción no se puede deshacer.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !pendiente && setAbierto(false)}
                aria-label="Cerrar"
                className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <form action={accion} className="px-5 py-4">
              {estado.error && (
                <div
                  role="alert"
                  className="mb-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
                >
                  <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                  <span className="flex-1">{estado.error}</span>
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={inputId}>
                  Escribe{" "}
                  <span className="font-mono font-semibold text-foreground">
                    ELIMINAR
                  </span>{" "}
                  para confirmar
                </Label>
                <Input
                  id={inputId}
                  name="confirmacion"
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  placeholder="ELIMINAR"
                  autoComplete="off"
                  autoFocus
                  disabled={pendiente}
                  className="font-mono"
                />
              </div>
              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAbierto(false)}
                  disabled={pendiente}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={!confirmado || pendiente}
                >
                  {pendiente ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <Trash2 />
                  )}
                  {pendiente ? "Eliminando…" : "Eliminar empresa"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
