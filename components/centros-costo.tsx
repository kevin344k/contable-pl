"use client";

import { useActionState, useEffect, useId, useState, useTransition } from "react";
import {
  CircleCheck,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Power,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  cambiarEstadoCentroCostoAction,
  crearCentroCostoAction,
  editarCentroCostoAction,
  eliminarCentroCostoAction,
  type EstadoCentroCosto,
} from "@/app/actions/centros-costos";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type CentroCostoVista = {
  id: number;
  codigo: string;
  nombre: string;
  activo: boolean;
  movimientos: number;
};

type Modal =
  | { modo: "crear" }
  | { modo: "editar"; centro: CentroCostoVista };

export function CentrosCostoCliente({
  empresaId,
  centros,
}: {
  empresaId: number;
  centros: CentroCostoVista[];
}) {
  const [modal, setModal] = useState<Modal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accionId, setAccionId] = useState<number | null>(null);
  const [pendiente, startTransition] = useTransition();

  function toggle(c: CentroCostoVista) {
    setError(null);
    setAccionId(c.id);
    startTransition(async () => {
      const r = await cambiarEstadoCentroCostoAction(empresaId, c.id, !c.activo);
      setAccionId(null);
      if (r?.error) setError(r.error);
    });
  }

  function eliminar(c: CentroCostoVista) {
    const ok = window.confirm(
      `¿Eliminar el centro de costo ${c.codigo} · ${c.nombre}? Esta acción no se puede deshacer.`,
    );
    if (!ok) return;
    setError(null);
    setAccionId(c.id);
    startTransition(async () => {
      const r = await eliminarCentroCostoAction(empresaId, c.id);
      setAccionId(null);
      if (r?.error) setError(r.error);
    });
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {centros.length === 0
            ? "Sin centros de costo"
            : `${centros.length} centro${centros.length === 1 ? "" : "s"} de costo · ${centros.filter((c) => c.activo).length} activo${centros.filter((c) => c.activo).length === 1 ? "" : "s"}`}
        </p>
        <Button
          type="button"
          size="sm"
          onClick={() => {
            setError(null);
            setModal({ modo: "crear" });
          }}
        >
          <Plus />
          Nuevo centro de costo
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
        >
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Cerrar aviso"
            className="grid size-5 shrink-0 place-items-center rounded hover:bg-destructive/10"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      <Card>
        <CardContent className="px-0 pb-0">
          {centros.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
              <div className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
                <Layers className="size-5" />
              </div>
              <p className="text-sm font-medium">Aún no hay centros de costo</p>
              <p className="text-xs text-muted-foreground">
                Crea el primero para imputar movimientos a áreas, sucursales o
                proyectos desde el libro diario.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Código</TableHead>
                  <TableHead>Nombre</TableHead>
                  <TableHead className="text-right">Movimientos</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="pr-5 text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {centros.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="pl-5 font-mono text-xs font-medium">
                      {c.codigo}
                    </TableCell>
                    <TableCell className="max-w-[320px] truncate text-[13px]">
                      {c.nombre}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums text-muted-foreground">
                      {c.movimientos}
                    </TableCell>
                    <TableCell>
                      <Badge variant={c.activo ? "success" : "muted"}>
                        {c.activo ? "Activo" : "Inactivo"}
                      </Badge>
                    </TableCell>
                    <TableCell className="pr-5">
                      {pendiente && accionId === c.id ? (
                        <div className="flex justify-end pr-1">
                          <Loader2 className="size-4 animate-spin text-muted-foreground" />
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setError(null);
                              setModal({ modo: "editar", centro: c });
                            }}
                            title="Editar"
                            aria-label={`Editar ${c.codigo}`}
                            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggle(c)}
                            title={c.activo ? "Desactivar" : "Activar"}
                            aria-label={
                              c.activo
                                ? `Desactivar ${c.codigo}`
                                : `Activar ${c.codigo}`
                            }
                            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                          >
                            <Power className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => eliminar(c)}
                            title="Eliminar"
                            aria-label={`Eliminar ${c.codigo}`}
                            className="grid size-8 place-items-center rounded-lg text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {modal && (
        <ModalCentroCosto
          empresaId={empresaId}
          centro={modal.modo === "editar" ? modal.centro : null}
          onCerrar={() => setModal(null)}
        />
      )}
    </div>
  );
}

function ModalCentroCosto({
  empresaId,
  centro,
  onCerrar,
}: {
  empresaId: number;
  centro: CentroCostoVista | null;
  onCerrar: () => void;
}) {
  const esEdicion = Boolean(centro);
  const accion = esEdicion
    ? editarCentroCostoAction.bind(null, empresaId)
    : crearCentroCostoAction.bind(null, empresaId);
  const [estado, formAction, pendiente] = useActionState(accion, {} as EstadoCentroCosto);
  const tituloId = useId();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCerrar();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCerrar]);

  useEffect(() => {
    if (estado.ok) onCerrar();
  }, [estado.ok, onCerrar]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-4"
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
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 id={tituloId} className="text-base font-semibold tracking-tight">
              {esEdicion ? "Editar centro de costo" : "Nuevo centro de costo"}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {esEdicion
                ? "Actualiza el código o el nombre del centro de costo."
                : "Áreas, sucursales o proyectos para imputar movimientos contables."}
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <form action={formAction} className="flex flex-col gap-3.5 px-5 py-4">
          {esEdicion && centro && (
            <input type="hidden" name="id" value={centro.id} />
          )}

          {estado.error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
            >
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              <span>{estado.error}</span>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cc-codigo">Código</Label>
            <Input
              id="cc-codigo"
              name="codigo"
              defaultValue={centro?.codigo ?? ""}
              placeholder="Ej. ADMIN, CC-01"
              maxLength={20}
              autoFocus
              autoComplete="off"
              className="font-mono uppercase"
              required
            />
            <p className="text-[11px] text-muted-foreground">
              Letras, números, guiones o guion bajo. Se guarda en mayúsculas.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cc-nombre">Nombre</Label>
            <Input
              id="cc-nombre"
              name="nombre"
              defaultValue={centro?.nombre ?? ""}
              placeholder="Ej. Administración"
              maxLength={120}
              autoComplete="off"
              required
            />
          </div>

          <div className="mt-1 flex items-center justify-end gap-2">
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
              ) : esEdicion ? (
                <CircleCheck />
              ) : (
                <Plus />
              )}
              {pendiente
                ? "Guardando…"
                : esEdicion
                  ? "Guardar cambios"
                  : "Crear centro de costo"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
