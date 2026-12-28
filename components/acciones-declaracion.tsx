"use client";

import {
  useActionState,
  useEffect,
  useId,
  useState,
  useTransition,
} from "react";
import {
  CheckCircle2,
  FilePen,
  Loader2,
  Save,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  descartarBorradorDeclaracionAction,
  guardarBorradorDeclaracionAction,
  presentarDeclaracionAction,
  type EstadoDeclaracion,
} from "@/app/actions/declaraciones";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { periodoLabel } from "@/lib/declaraciones-sri";

/**
 * Acciones del Formulario 104: guardar/actualizar borrador, registrar la
 * declaración como presentada (modal) y descartar un borrador guardado.
 */
export function AccionesDeclaracion({
  empresaId,
  periodo,
  borrador,
  tienePresentada,
  fechaHoy,
}: {
  empresaId: number;
  periodo: string;
  borrador: { id: number; tipo: "ORIGINAL" | "SUSTITUTIVA" } | null;
  tienePresentada: boolean;
  fechaHoy: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [estadoGuardar, guardarAction, guardando] = useActionState<
    EstadoDeclaracion,
    FormData
  >(guardarBorradorDeclaracionAction.bind(null, empresaId), {});
  const [descartando, startTransition] = useTransition();
  const [errorDescartar, setErrorDescartar] = useState<string | null>(null);

  const etiquetaGuardar = borrador
    ? "Actualizar borrador"
    : tienePresentada
      ? "Generar sustitutiva (borrador)"
      : "Guardar borrador";

  function descartar() {
    if (!borrador) return;
    const ok = window.confirm(
      "¿Descartar el borrador guardado de este período? Esta acción no se puede deshacer.",
    );
    if (!ok) return;
    setErrorDescartar(null);
    startTransition(async () => {
      const r = await descartarBorradorDeclaracionAction(empresaId, borrador.id);
      if (r?.error) setErrorDescartar(r.error);
    });
  }

  return (
    <div className="flex w-full flex-col gap-2 lg:w-auto lg:items-end">
      <div className="flex flex-wrap items-center gap-2">
        <form action={guardarAction}>
          <input type="hidden" name="periodo" value={periodo} />
          <Button
            type="submit"
            size="sm"
            variant={borrador ? "outline" : "default"}
            disabled={guardando || descartando}
          >
            {guardando ? (
              <Loader2 className="animate-spin" />
            ) : borrador ? (
              <FilePen />
            ) : (
              <Save />
            )}
            {etiquetaGuardar}
          </Button>
        </form>

        {(borrador || !tienePresentada) && (
          <Button
            type="button"
            size="sm"
            variant={borrador ? "default" : "outline"}
            onClick={() => setAbierto(true)}
            disabled={guardando || descartando}
          >
            <CheckCircle2 />
            Marcar como presentada
          </Button>
        )}

        {borrador && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={descartar}
            disabled={descartando || guardando}
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            {descartando ? (
              <Loader2 className="animate-spin" />
            ) : (
              <Trash2 />
            )}
            Descartar borrador
          </Button>
        )}
      </div>

      {estadoGuardar.error && (
        <p
          role="alert"
          className="flex items-center gap-1.5 text-xs text-destructive"
        >
          <TriangleAlert className="size-3.5 shrink-0" />
          {estadoGuardar.error}
        </p>
      )}
      {estadoGuardar.ok && estadoGuardar.mensaje && (
        <p
          role="status"
          className="flex items-center gap-1.5 text-xs text-[var(--success)]"
        >
          <CheckCircle2 className="size-3.5 shrink-0" />
          {estadoGuardar.mensaje}
        </p>
      )}
      {errorDescartar && (
        <p
          role="alert"
          className="flex items-center gap-1.5 text-xs text-destructive"
        >
          <TriangleAlert className="size-3.5 shrink-0" />
          {errorDescartar}
        </p>
      )}

      {abierto && (
        <ModalPresentar
          empresaId={empresaId}
          periodo={periodo}
          fechaHoy={fechaHoy}
          onCerrar={() => setAbierto(false)}
        />
      )}
    </div>
  );
}

function ModalPresentar({
  empresaId,
  periodo,
  fechaHoy,
  onCerrar,
}: {
  empresaId: number;
  periodo: string;
  fechaHoy: string;
  onCerrar: () => void;
}) {
  const tituloId = useId();
  const [estado, formAction, pendiente] = useActionState<
    EstadoDeclaracion,
    FormData
  >(presentarDeclaracionAction.bind(null, empresaId), {});

  useEffect(() => {
    if (estado.ok) onCerrar();
  }, [estado.ok, onCerrar]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !pendiente) onCerrar();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pendiente, onCerrar]);

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={tituloId}
    >
      <button
        type="button"
        aria-label="Cerrar"
        onClick={() => !pendiente && onCerrar()}
        className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
      />
      <div className="glass-strong relative my-4 w-full max-w-md overflow-hidden rounded-3xl text-left shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-border/70 px-5 py-4">
          <div>
            <h2
              id={tituloId}
              className="text-base font-semibold tracking-tight"
            >
              Registrar declaración como presentada
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Se congelarán los valores calculados de{" "}
              <span className="font-medium text-foreground">
                {periodoLabel(periodo)}
              </span>{" "}
              como declaración presentada. Si luego necesitas corregirla, podrás
              generar una sustitutiva.
            </p>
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

        <form action={formAction} className="flex flex-col gap-3.5 px-5 py-4">
          <input type="hidden" name="periodo" value={periodo} />

          {estado.error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
            >
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              <span className="flex-1">{estado.error}</span>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="numeroDeclaracion">Número de declaración</Label>
            <Input
              id="numeroDeclaracion"
              name="numeroDeclaracion"
              placeholder="Ej. 1234567890"
              autoComplete="off"
              autoFocus
              required
              disabled={pendiente}
              className="font-mono"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fechaPresentacion">Fecha de presentación</Label>
            <Input
              id="fechaPresentacion"
              name="fechaPresentacion"
              type="date"
              defaultValue={fechaHoy}
              max={fechaHoy}
              required
              disabled={pendiente}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="observacion">Observación (opcional)</Label>
            <Textarea
              id="observacion"
              name="observacion"
              rows={3}
              maxLength={1000}
              placeholder="Notas internas sobre la presentación o sustitutiva."
              disabled={pendiente}
            />
          </div>

          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={onCerrar}
              disabled={pendiente}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={pendiente}>
              {pendiente ? (
                <Loader2 className="animate-spin" />
              ) : (
                <CheckCircle2 />
              )}
              {pendiente ? "Registrando…" : "Confirmar presentada"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
