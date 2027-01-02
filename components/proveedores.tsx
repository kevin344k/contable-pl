"use client";

import {
  useActionState,
  useEffect,
  useId,
  useState,
  useTransition,
} from "react";
import {
  CircleCheck,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  TriangleAlert,
  Truck,
  X,
} from "lucide-react";
import {
  crearProveedorAction,
  editarProveedorAction,
  eliminarProveedorAction,
  type EstadoFormulario,
  type ResultadoProveedor,
} from "@/app/actions/catalogos";
import {
  BotonConsultaSri,
  PanelConsultaSri,
  normalizarEntradaIdentificacion,
  useConsultaSri,
} from "@/components/consulta-sri";
import { PageHeader } from "@/components/page-header";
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
import {
  SUSTENTO_TRIBUTARIO_DEFECTO,
  TIPOS_CONTRIBUYENTE,
  normalizarSustento,
  opcionesSustentoTributario,
  tipoContribuyenteLabel,
} from "@/lib/datos-tributarios";
import { porcentajeTexto } from "@/lib/retenciones";

export type TipoRetencionProveedorOpcion = {
  id: number;
  codigo: string;
  descripcion: string;
  impuesto: "RENTA" | "IVA" | null;
  porcentaje: number | null;
  activo: boolean;
};

export type ProveedorVista = {
  id: number;
  tipoIdentificacion: string;
  identificacion: string;
  razonSocial: string;
  correo: string | null;
  telefono: string | null;
  direccion: string | null;
  sustento: string | null;
  deducible: boolean;
  tipoContribuyente: string | null;
  retencionFuenteId: number | null;
  retencionIvaId: number | null;
  retencionFuente: { codigo: string; descripcion: string } | null;
  retencionIva: { codigo: string; descripcion: string } | null;
  compras: number;
};

const IDENTIFICACION_LABEL: Record<string, string> = {
  RUC: "RUC",
  CEDULA: "Cédula",
  PASAPORTE: "Pasaporte",
  CONSUMIDOR_FINAL: "Consumidor final",
};

type Modal = { proveedor: ProveedorVista };

function opcionesRetencion(
  tipos: TipoRetencionProveedorOpcion[],
  impuesto: "RENTA" | "IVA",
  actualId: number | null,
) {
  const propios = tipos.filter((t) => t.impuesto === impuesto);
  const sinImpuesto = tipos.filter((t) => t.impuesto === null);
  const base = propios.length > 0 ? propios : sinImpuesto;

  const opciones = base
    .filter((t) => t.activo || t.id === actualId)
    .map((t) => ({
      id: t.id,
      etiqueta: `${t.codigo} · ${t.descripcion} (${
        t.porcentaje === null ? "Por definir" : porcentajeTexto(t.porcentaje)
      })${t.activo ? "" : " · Inactivo"}`,
    }));

  if (actualId && !opciones.some((o) => o.id === actualId)) {
    const actual = tipos.find((t) => t.id === actualId);
    if (actual) {
      opciones.unshift({
        id: actual.id,
        etiqueta: `${actual.codigo} · ${actual.descripcion} (${
          actual.porcentaje === null
            ? "Por definir"
            : porcentajeTexto(actual.porcentaje)
        })${actual.activo ? "" : " · Inactivo"}`,
      });
    }
  }

  return opciones;
}

function CamposProveedor({
  empresaId,
  proveedor,
  tiposRetencion,
}: {
  empresaId: number;
  proveedor?: ProveedorVista | null;
  tiposRetencion: TipoRetencionProveedorOpcion[];
}) {
  const uid = useId();
  const id = (campo: string) => `${uid}-${campo}`;

  const [tipoIdentificacion, setTipoIdentificacion] = useState(
    proveedor?.tipoIdentificacion ?? "RUC",
  );
  const [identificacion, setIdentificacion] = useState(
    proveedor?.identificacion ?? "",
  );
  const [razonSocial, setRazonSocial] = useState(
    proveedor?.razonSocial ?? "",
  );
  const [direccion, setDireccion] = useState(proveedor?.direccion ?? "");
  const [tipoContribuyente, setTipoContribuyente] = useState(
    proveedor?.tipoContribuyente ?? "",
  );

  const consultaSri = useConsultaSri({
    empresaId,
    tipoIdentificacion,
    identificacion,
    onDatos: (datos) => {
      setRazonSocial(datos.razonSocial);
      if (datos.direccion) setDireccion(datos.direccion);
      if (datos.tipoContribuyente) {
        setTipoContribuyente(datos.tipoContribuyente);
      }
    },
  });

  const sustentoInicial = proveedor
    ? normalizarSustento(proveedor.sustento) || SUSTENTO_TRIBUTARIO_DEFECTO
    : SUSTENTO_TRIBUTARIO_DEFECTO;
  const opcionesSustento = opcionesSustentoTributario(sustentoInicial);

  const fuentes = opcionesRetencion(
    tiposRetencion,
    "RENTA",
    proveedor?.retencionFuenteId ?? null,
  );
  const ivas = opcionesRetencion(
    tiposRetencion,
    "IVA",
    proveedor?.retencionIvaId ?? null,
  );

  return (
    <div className="grid items-start gap-4 md:grid-cols-[1.05fr_1fr]">
      <div className="flex flex-col gap-3.5">
      <div className="grid grid-cols-[110px_1fr] gap-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={id("tipo")}>Tipo</Label>
          <Select
            id={id("tipo")}
            name="tipoIdentificacion"
            value={tipoIdentificacion}
            onChange={(e) => {
              const nuevoTipo = e.target.value;
              setTipoIdentificacion(nuevoTipo);
              setIdentificacion((valor) =>
                normalizarEntradaIdentificacion(nuevoTipo, valor),
              );
            }}
          >
            <option value="RUC">RUC</option>
            <option value="CEDULA">Cédula</option>
            <option value="PASAPORTE">Pasaporte</option>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor={id("ident")}>Identificación</Label>
            <BotonConsultaSri
              consulta={consultaSri.consulta}
              onConsultar={consultaSri.consultar}
              habilitada={consultaSri.habilitada}
              tipoIdentificacion={tipoIdentificacion}
            />
          </div>
          <Input
            id={id("ident")}
            name="identificacion"
            placeholder={
              tipoIdentificacion === "CEDULA"
                ? "1712345678"
                : tipoIdentificacion === "PASAPORTE"
                  ? "Pasaporte"
                  : "1790000000001"
            }
            inputMode={
              tipoIdentificacion === "PASAPORTE" ? "text" : "numeric"
            }
            value={identificacion}
            onChange={(e) =>
              setIdentificacion(
                normalizarEntradaIdentificacion(
                  tipoIdentificacion,
                  e.target.value,
                ),
              )
            }
            maxLength={
              tipoIdentificacion === "PASAPORTE"
                ? 20
                : tipoIdentificacion === "RUC"
                  ? 13
                  : 10
            }
            autoComplete="off"
            className="font-mono"
            required
          />
        </div>
      </div>

      <PanelConsultaSri
        consulta={consultaSri.consulta}
        onConsultar={consultaSri.consultar}
        habilitada={consultaSri.habilitada}
        tipoIdentificacion={tipoIdentificacion}
        mostrarBoton={false}
      />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("razon")}>Razón social</Label>
        <Input
          id={id("razon")}
          name="razonSocial"
          placeholder="PROVEEDOR S.A."
          value={razonSocial}
          onChange={(e) => setRazonSocial(e.target.value)}
          maxLength={200}
          autoComplete="off"
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={id("correo")}>Correo</Label>
          <Input
            id={id("correo")}
            name="correo"
            type="email"
            placeholder="ventas@…"
            defaultValue={proveedor?.correo ?? ""}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={id("tel")}>Teléfono</Label>
          <Input
            id={id("tel")}
            name="telefono"
            placeholder="04…"
            defaultValue={proveedor?.telefono ?? ""}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id("dir")}>Dirección</Label>
        <Input
          id={id("dir")}
          name="direccion"
          placeholder="Opcional"
          value={direccion}
          onChange={(e) => setDireccion(e.target.value)}
          maxLength={200}
          autoComplete="off"
        />
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="deducible"
          defaultChecked={proveedor?.deducible ?? true}
          className="size-4 rounded border-input accent-[var(--primary)]"
        />
        Compras deducibles por defecto
      </label>
      </div>

      <div className="rounded-xl border border-primary/25 bg-primary/[0.06] p-3">
        <h3 className="text-xs font-semibold tracking-tight text-primary">
          Datos tributarios
        </h3>

        <div className="mt-2.5 flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={id("contribuyente")}>Tipo de contribuyente</Label>
            <Select
              id={id("contribuyente")}
              name="tipoContribuyente"
              value={tipoContribuyente}
              onChange={(e) => setTipoContribuyente(e.target.value)}
            >
              <option value="">Selecciona…</option>
              {TIPOS_CONTRIBUYENTE.map((t) => (
                <option key={t.valor} value={t.valor}>
                  {t.etiqueta}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={id("ret-fuente")}>Retención en la fuente</Label>
            <Select
              id={id("ret-fuente")}
              name="retencionFuenteId"
              defaultValue={
                proveedor?.retencionFuenteId
                  ? String(proveedor.retencionFuenteId)
                  : ""
              }
            >
              <option value="">Sin retención en la fuente</option>
              {fuentes.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.etiqueta}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={id("ret-iva")}>Retención de IVA</Label>
            <Select
              id={id("ret-iva")}
              name="retencionIvaId"
              defaultValue={
                proveedor?.retencionIvaId
                  ? String(proveedor.retencionIvaId)
                  : ""
              }
            >
              <option value="">Sin retención de IVA</option>
              {ivas.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.etiqueta}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={id("sustento")}>Sustento tributario</Label>
            <Select
              id={id("sustento")}
              name="sustento"
              defaultValue={sustentoInicial}
            >
              {opcionesSustento.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.etiqueta}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProveedoresCliente({
  empresaId,
  proveedores,
  tiposRetencion,
  mostrarCreado = false,
}: {
  empresaId: number;
  proveedores: ProveedorVista[];
  tiposRetencion: TipoRetencionProveedorOpcion[];
  mostrarCreado?: boolean;
}) {
  const [modal, setModal] = useState<Modal | null>(null);
  const [nuevoAbierto, setNuevoAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accionId, setAccionId] = useState<number | null>(null);
  const [pendiente, startTransition] = useTransition();

  function eliminar(p: ProveedorVista) {
    const ok = window.confirm(
      `¿Eliminar el proveedor ${p.razonSocial}? Esta acción no se puede deshacer.`,
    );
    if (!ok) return;
    setError(null);
    setAccionId(p.id);
    startTransition(async () => {
      const r: ResultadoProveedor = await eliminarProveedorAction(
        empresaId,
        p.id,
      );
      setAccionId(null);
      if (r?.error) setError(r.error);
    });
  }

  return (
    <div>
      <PageHeader titulo="Proveedores">
        <Button type="button" onClick={() => setNuevoAbierto(true)}>
          <Plus />
          Agregar proveedor
        </Button>
      </PageHeader>

      {mostrarCreado && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] px-3 py-2.5 text-xs text-[var(--success)]">
          <CircleCheck className="size-4" />
          Proveedor creado correctamente.
        </div>
      )}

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
          {proveedores.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
              <div className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
                <Truck className="size-5" />
              </div>
              <p className="text-sm font-medium">Aún no hay proveedores</p>
              <p className="text-xs text-muted-foreground">
                Agrega tu primer proveedor para registrar compras.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5 pr-2">Identificación</TableHead>
                  <TableHead className="px-2">Razón social</TableHead>
                  <TableHead className="px-2">Sustento</TableHead>
                  <TableHead className="px-2">Datos tributarios</TableHead>
                  <TableHead className="px-2 text-right">Compras</TableHead>
                  <TableHead className="pl-2 pr-5 text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {proveedores.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="max-w-[160px] pl-5 pr-2">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="muted" className="font-mono">
                          {IDENTIFICACION_LABEL[p.tipoIdentificacion] ??
                            p.tipoIdentificacion}
                        </Badge>
                        <span className="truncate font-mono text-xs">
                          {p.identificacion}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[165px] px-2">
                      <p className="truncate text-[13px] font-medium">
                        {p.razonSocial}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-[11px] text-muted-foreground">
                          {p.correo || p.telefono || "—"}
                        </p>
                        <Badge
                          variant={p.deducible ? "success" : "muted"}
                          className="px-1.5 text-[10px]"
                        >
                          {p.deducible ? "Deducible" : "No deducible"}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[135px] px-2">
                      <p
                        className="truncate text-xs text-muted-foreground"
                        title={p.sustento ?? undefined}
                      >
                        {p.sustento || "—"}
                      </p>
                    </TableCell>
                    <TableCell className="max-w-[150px] px-2">
                      <p className="truncate text-xs">
                        {tipoContribuyenteLabel(p.tipoContribuyente)}
                      </p>
                      <p
                        className="truncate text-[11px] text-muted-foreground"
                        title={[
                          p.retencionFuente
                            ? `Fuente: ${p.retencionFuente.codigo} · ${p.retencionFuente.descripcion}`
                            : "Sin retención en la fuente",
                          p.retencionIva
                            ? `IVA: ${p.retencionIva.codigo} · ${p.retencionIva.descripcion}`
                            : "Sin retención de IVA",
                        ].join(" · ")}
                      >
                        Fuente: {p.retencionFuente?.codigo ?? "—"} · IVA:{" "}
                        {p.retencionIva?.codigo ?? "—"}
                      </p>
                    </TableCell>
                    <TableCell className="px-2 text-right font-mono text-xs tabular-nums">
                      {p.compras}
                    </TableCell>
                    <TableCell className="pl-2 pr-5">
                      {pendiente && accionId === p.id ? (
                        <div className="flex justify-end pr-1">
                          <Loader2 className="size-4 animate-spin text-muted-foreground" />
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setError(null);
                              setModal({ proveedor: p });
                            }}
                            title="Editar"
                            aria-label={`Editar ${p.razonSocial}`}
                            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => eliminar(p)}
                            title={
                              p.compras > 0
                                ? "No se puede eliminar: tiene compras asociadas"
                                : "Eliminar"
                            }
                            aria-label={`Eliminar ${p.razonSocial}`}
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
        <ModalEditarProveedor
          empresaId={empresaId}
          proveedor={modal.proveedor}
          tiposRetencion={tiposRetencion}
          onCerrar={() => setModal(null)}
        />
      )}

      {nuevoAbierto && (
        <ModalNuevoProveedor
          empresaId={empresaId}
          tiposRetencion={tiposRetencion}
          onCerrar={() => setNuevoAbierto(false)}
        />
      )}
    </div>
  );
}

function ModalNuevoProveedor({
  empresaId,
  tiposRetencion,
  onCerrar,
}: {
  empresaId: number;
  tiposRetencion: TipoRetencionProveedorOpcion[];
  onCerrar: () => void;
}) {
  const accion = crearProveedorAction.bind(null, empresaId);
  const [estado, formAction, pendiente] = useActionState(
    accion,
    {} as EstadoFormulario,
  );
  const tituloId = useId();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCerrar();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCerrar]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button
        type="button"
        aria-label="Cerrar"
        onClick={onCerrar}
        className="absolute inset-0 bg-black/45 backdrop-blur-[1px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        className="animate-fade-in-up relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border bg-card px-5 py-4">
          <div>
            <h2 id={tituloId} className="text-base font-semibold tracking-tight">
              Agregar proveedor
            </h2>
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

        <form
          action={formAction}
          className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4"
        >
          {estado.error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
            >
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              <span>{estado.error}</span>
            </div>
          )}

          <CamposProveedor
            empresaId={empresaId}
            tiposRetencion={tiposRetencion}
          />

          <div className="mt-auto flex items-center justify-end gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={onCerrar}
              disabled={pendiente}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={pendiente}>
              {pendiente && <Loader2 className="animate-spin" />}
              {pendiente ? "Guardando…" : "Agregar proveedor"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ModalEditarProveedor({
  empresaId,
  proveedor,
  tiposRetencion,
  onCerrar,
}: {
  empresaId: number;
  proveedor: ProveedorVista;
  tiposRetencion: TipoRetencionProveedorOpcion[];
  onCerrar: () => void;
}) {
  const accion = editarProveedorAction.bind(null, empresaId);
  const [estado, formAction, pendiente] = useActionState(
    accion,
    {} as EstadoFormulario,
  );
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
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button
        type="button"
        aria-label="Cerrar"
        onClick={onCerrar}
        className="absolute inset-0 bg-black/45 backdrop-blur-[1px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        className="animate-fade-in-up relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border bg-card px-5 py-4">
          <div>
            <h2 id={tituloId} className="text-base font-semibold tracking-tight">
              Editar proveedor
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Actualiza los datos generales y tributarios del proveedor.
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

        <form
          action={formAction}
          className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4"
        >
          <input type="hidden" name="id" value={proveedor.id} />

          {estado.error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
            >
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              <span>{estado.error}</span>
            </div>
          )}

          <CamposProveedor
            empresaId={empresaId}
            proveedor={proveedor}
            tiposRetencion={tiposRetencion}
          />

          <div className="mt-auto flex items-center justify-end gap-2 border-t border-border pt-3">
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
                <CircleCheck />
              )}
              {pendiente ? "Guardando…" : "Guardar cambios"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
