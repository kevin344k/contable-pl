"use client";

import { useActionState, useEffect, useId, useState, useTransition } from "react";
import {
  CircleCheck,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Power,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  cambiarEstadoTipoRetencionAction,
  crearTipoRetencionAction,
  editarTipoRetencionAction,
  eliminarTipoRetencionAction,
  type EstadoTipoRetencion,
} from "@/app/actions/retenciones";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type TipoRetencionVista = {
  id: number;
  codigo: string;
  descripcion: string;
  impuesto: "RENTA" | "IVA" | null;
  porcentaje: number | null;
  activo: boolean;
  esBase: boolean;
  usos: number;
};

type Modal =
  | { modo: "crear" }
  | { modo: "editar"; tipo: TipoRetencionVista };

function porcentajeLegible(n: number | null) {
  if (n === null || n === undefined) return "Por definir";
  return `${Number.isInteger(n) ? n : String(Math.round(n * 100) / 100)}%`;
}

export function TiposRetencionCliente({
  empresaId,
  tipos,
}: {
  empresaId: number;
  tipos: TipoRetencionVista[];
}) {
  const [modal, setModal] = useState<Modal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accionId, setAccionId] = useState<number | null>(null);
  const [pendiente, startTransition] = useTransition();

  const activos = tipos.filter((t) => t.activo).length;
  const deRenta = tipos.filter((t) => t.impuesto === "RENTA").length;
  const deIva = tipos.filter((t) => t.impuesto === "IVA").length;

  function toggle(t: TipoRetencionVista) {
    setError(null);
    setAccionId(t.id);
    startTransition(async () => {
      const r = await cambiarEstadoTipoRetencionAction(empresaId, t.id, !t.activo);
      setAccionId(null);
      if (r?.error) setError(r.error);
    });
  }

  function eliminar(t: TipoRetencionVista) {
    const ok = window.confirm(
      `¿Eliminar el tipo de retención ${t.codigo} · ${t.descripcion}? Esta acción no se puede deshacer.`,
    );
    if (!ok) return;
    setError(null);
    setAccionId(t.id);
    startTransition(async () => {
      const r = await eliminarTipoRetencionAction(empresaId, t.id);
      setAccionId(null);
      if (r?.error) setError(r.error);
    });
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {tipos.length === 0
            ? "Sin tipos de retención"
            : `${tipos.length} tipo${tipos.length === 1 ? "" : "s"} · ${activos} activo${activos === 1 ? "" : "s"} · ${deRenta} de renta · ${deIva} de IVA`}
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
          Nuevo tipo de retención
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
          {tipos.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
              <div className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
                <FileText className="size-5" />
              </div>
              <p className="text-sm font-medium">Aún no hay tipos de retención</p>
              <p className="text-xs text-muted-foreground">
                Crea el primero o ejecuta la provisión del catálogo base del SRI
                para esta empresa.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Casillero</TableHead>
                  <TableHead>Descripción del casillero</TableHead>
                  <TableHead>Impuesto</TableHead>
                  <TableHead className="text-right">%</TableHead>
                  <TableHead
                    className="text-right"
                    title="Documentos de venta y compra que tienen asignado este casillero"
                  >
                    Usos
                  </TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="pr-5 text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tipos.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="pl-5 whitespace-nowrap">
                      <span className="font-mono text-xs font-medium">
                        {t.codigo}
                      </span>
                    </TableCell>
                    <TableCell
                      className="max-w-[360px] truncate text-[13px]"
                      title={t.descripcion}
                    >
                      {t.descripcion}
                    </TableCell>
                    <TableCell>
                      {t.impuesto && (
                        <Badge
                          variant={t.impuesto === "RENTA" ? "default" : "secondary"}
                        >
                          {t.impuesto === "RENTA" ? "Renta" : "IVA"}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {t.porcentaje === null ? (
                        <span className="font-sans text-muted-foreground">
                          {porcentajeLegible(t.porcentaje)}
                        </span>
                      ) : (
                        porcentajeLegible(t.porcentaje)
                      )}
                    </TableCell>
                    <TableCell
                      className="text-right font-mono text-xs tabular-nums text-muted-foreground"
                      title="Documentos de venta y compra vinculados a este casillero"
                    >
                      {t.usos}
                    </TableCell>
                    <TableCell>
                      <Badge variant={t.activo ? "success" : "muted"}>
                        {t.activo ? "Activo" : "Inactivo"}
                      </Badge>
                    </TableCell>
                    <TableCell className="pr-5">
                      {pendiente && accionId === t.id ? (
                        <div className="flex justify-end pr-1">
                          <Loader2 className="size-4 animate-spin text-muted-foreground" />
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setError(null);
                              setModal({ modo: "editar", tipo: t });
                            }}
                            title="Editar"
                            aria-label={`Editar ${t.codigo}`}
                            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggle(t)}
                            title={t.activo ? "Desactivar" : "Activar"}
                            aria-label={
                              t.activo
                                ? `Desactivar ${t.codigo}`
                                : `Activar ${t.codigo}`
                            }
                            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                          >
                            <Power className="size-3.5" />
                          </button>
                          {!t.esBase && (
                            <button
                              type="button"
                              onClick={() => eliminar(t)}
                              title={
                                t.usos > 0
                                  ? "No se puede eliminar: tiene documentos asociados"
                                  : "Eliminar"
                              }
                              aria-label={`Eliminar ${t.codigo}`}
                              className="grid size-8 place-items-center rounded-lg text-destructive hover:bg-destructive/10"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          )}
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
        <ModalTipoRetencion
          empresaId={empresaId}
          tipo={modal.modo === "editar" ? modal.tipo : null}
          onCerrar={() => setModal(null)}
        />
      )}
    </div>
  );
}

function ModalTipoRetencion({
  empresaId,
  tipo,
  onCerrar,
}: {
  empresaId: number;
  tipo: TipoRetencionVista | null;
  onCerrar: () => void;
}) {
  const esEdicion = Boolean(tipo);
  const accion = esEdicion
    ? editarTipoRetencionAction.bind(null, empresaId)
    : crearTipoRetencionAction.bind(null, empresaId);
  const [estado, formAction, pendiente] = useActionState(
    accion,
    {} as EstadoTipoRetencion,
  );
  const tituloId = useId();
  const impuestoBloqueado = Boolean(tipo && tipo.usos > 0 && tipo.impuesto);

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
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 id={tituloId} className="text-base font-semibold tracking-tight">
              {esEdicion ? "Editar tipo de retención" : "Nuevo tipo de retención"}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {esEdicion
                ? "Los documentos ya registrados conservan el porcentaje aplicado."
                : "Casillero, impuesto y porcentaje para calcular retenciones en ventas y compras."}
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
          {esEdicion && tipo && (
            <input type="hidden" name="id" value={tipo.id} />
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

          <div className="grid gap-3.5 sm:grid-cols-[140px_1fr]">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tr-codigo">Casillero</Label>
              <Input
                id="tr-codigo"
                name="codigo"
                defaultValue={tipo?.codigo ?? ""}
                placeholder="Ej. 307"
                maxLength={10}
                autoFocus
                autoComplete="off"
                className="font-mono uppercase"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tr-descripcion">Descripción del casillero</Label>
              <Input
                id="tr-descripcion"
                name="descripcion"
                defaultValue={tipo?.descripcion ?? ""}
                placeholder="Ej. PREDOMINA LA MANO DE OBRA"
                maxLength={150}
                autoComplete="off"
                required
              />
            </div>
          </div>
          <p className="-mt-2 text-[11px] text-muted-foreground">
            El casillero se guarda en mayúsculas (letras, números, guiones o
            guion bajo).
          </p>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tr-impuesto">Impuesto</Label>
              {impuestoBloqueado && tipo ? (
                <>
                  <input
                    type="hidden"
                    name="impuesto"
                    value={tipo.impuesto ?? ""}
                  />
                  <Select id="tr-impuesto" value={tipo.impuesto ?? ""} disabled>
                    <option value="">Sin definir</option>
                    <option value="RENTA">Renta</option>
                    <option value="IVA">IVA</option>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">
                    Ya se usó en documentos: no se puede cambiar el impuesto.
                  </p>
                </>
              ) : (
                <Select
                  id="tr-impuesto"
                  name="impuesto"
                  defaultValue={tipo?.impuesto ?? ""}
                >
                  <option value="">Sin definir</option>
                  <option value="RENTA">Renta</option>
                  <option value="IVA">IVA</option>
                </Select>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tr-porcentaje">Porcentaje (%)</Label>
              <Input
                id="tr-porcentaje"
                name="porcentaje"
                type="number"
                step="0.01"
                min="0"
                max="100"
                inputMode="decimal"
                defaultValue={
                  tipo && tipo.porcentaje !== null
                    ? String(tipo.porcentaje)
                    : ""
                }
                placeholder="Por definir"
              />
            </div>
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
                  : "Crear tipo de retención"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
