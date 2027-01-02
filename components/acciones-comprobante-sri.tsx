"use client";

import {
  useActionState,
  useEffect,
  useId,
  useState,
  useTransition,
} from "react";
import { createPortal } from "react-dom";
import {
  Ban,
  Check,
  CircleCheck,
  Loader2,
  Pencil,
  Play,
  Power,
  RotateCcw,
  Save,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  anularComprobanteAction,
  contabilizarComprobanteAction,
  eliminarComprobanteSriAction,
  procesarComprobanteAction,
  reactivarComprobanteAction,
  revisarComprobanteAction,
  volverARecibidoAction,
  type EstadoProcesarSri,
  type EstadoRevisarSri,
} from "@/app/actions/comprobantes-sri";
import { destinoContable } from "@/lib/comprobantes-sri";
import {
  calcularRetencion,
  porcentajeTexto,
  type TipoRetencionOpcion,
} from "@/lib/retenciones";
import {
  SUSTENTO_TRIBUTARIO_DEFECTO,
  normalizarSustento,
  opcionesSustentoTributario,
} from "@/lib/datos-tributarios";
import { money } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

function OpcionesSustentoTributario({
  valorActual,
}: {
  valorActual?: string | null;
}) {
  return (
    <>
      {opcionesSustentoTributario(valorActual).map((o) => (
        <option key={o.valor} value={o.valor}>
          {o.etiqueta}
        </option>
      ))}
    </>
  );
}

export type TerceroOpcion = {
  id: number;
  razonSocial: string;
  identificacion: string;
};

export type BorradorAjuste = {
  destino: "COMPRA" | "VENTA";
  terceroId: number | null;
  formaPago: string;
  tipoIngreso: string;
  sustento: string;
  deducible: boolean;
  subtotal: number;
  iva: number;
  total: number;
  retRenta: number;
  retRentaTipoId: number | null;
  retIva: number;
  retIvaTipoId: number | null;
};

export type ComprobanteSriAccionInput = {
  id: number;
  numero: string;
  direccion: "RECIBIDO" | "EMITIDO";
  tipo: string;
  estadoSri: string;
  fase: string;
  fechaTexto: string;
  baseImponible: number;
  iva: number;
  total: number;
  razonSocialEmisor: string;
  rucEmisor: string;
  razonSocialReceptor: string;
  rucReceptor: string;
  documentoRelacionado: string | null;
  puedeContabilizar: boolean;
  borrador: BorradorAjuste | null;
};

/**
 * Acciones por fila de la bandeja de comprobantes SRI (solo contador):
 * procesar (modal con retenciones R2), contabilizar, volver a recibido,
 * anular, reactivar y eliminar.
 */
export function AccionesComprobanteSri({
  empresaId,
  comprobante,
  tiposRetencion,
  proveedores = [],
  clientes = [],
}: {
  empresaId: number;
  comprobante: ComprobanteSriAccionInput;
  tiposRetencion: TipoRetencionOpcion[];
  proveedores?: TerceroOpcion[];
  clientes?: TerceroOpcion[];
}) {
  const c = comprobante;
  const [modalAbierto, setModalAbierto] = useState(false);
  const [modalRevisarAbierto, setModalRevisarAbierto] = useState(false);
  const [confirmacion, setConfirmacion] = useState<{
    titulo: string;
    mensaje: string;
    textoConfirmar: string;
    destructivo?: boolean;
    accion: () => Promise<{ error?: string }>;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  function ejecutar(fn: () => Promise<{ error?: string }>) {
    setError(null);
    startTransition(async () => {
      const r = await fn();
      if (r?.error) setError(r.error);
    });
  }

  useEffect(() => {
    if (!confirmacion) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !pendiente) setConfirmacion(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmacion, pendiente]);

  const puedeProcesar = c.fase === "RECIBIDO" && c.estadoSri === "AUTORIZADO";
  const puedeAnular = c.estadoSri !== "ANULADO" && c.fase !== "CONTABILIZADO";
  const puedeReactivar = c.estadoSri === "ANULADO" && c.fase === "RECIBIDO";
  const puedeEliminar = c.fase === "RECIBIDO";
  const puedeVolver = c.fase === "PROCESADO";

  return (
    <>
      <div className="flex items-center justify-end gap-1">
        {pendiente ? (
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        ) : (
          <>
            {puedeProcesar && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setModalAbierto(true);
                }}
                title="Procesar"
                aria-label={`Procesar ${c.numero}`}
                className="grid size-8 place-items-center rounded-lg text-primary hover:bg-primary/10"
              >
                <Play className="size-4" />
              </button>
            )}
            {c.borrador && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setModalRevisarAbierto(true);
                }}
                title="Revisar y ajustar"
                aria-label={`Revisar ${c.numero}`}
                className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Pencil className="size-3.5" />
              </button>
            )}
            {c.fase === "PROCESADO" && c.puedeContabilizar && (
              <button
                type="button"
                onClick={() =>
                  ejecutar(() => contabilizarComprobanteAction(empresaId, c.id))
                }
                title="Contabilizar"
                aria-label={`Contabilizar ${c.numero}`}
                className="grid size-8 place-items-center rounded-lg text-[var(--success)] hover:bg-[color-mix(in_oklch,var(--success)_12%,transparent)]"
              >
                <Check className="size-4" />
              </button>
            )}
            {puedeVolver && (
              <button
                type="button"
                onClick={() =>
                  setConfirmacion({
                    titulo: "Volver a recibido",
                    mensaje: `¿Volver a Recibido el comprobante ${c.numero}? Si se creó una compra/venta pendiente se eliminará.`,
                    textoConfirmar: "Volver a recibido",
                    accion: () => volverARecibidoAction(empresaId, c.id),
                  })
                }
                title="Volver a recibido"
                aria-label={`Volver a recibido ${c.numero}`}
                className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <RotateCcw className="size-3.5" />
              </button>
            )}
            {puedeAnular && (
              <button
                type="button"
                onClick={() =>
                  setConfirmacion({
                    titulo: "Anular comprobante",
                    mensaje: `¿Anular el comprobante ${c.numero}? No se podrá procesar ni contabilizar mientras esté anulado.`,
                    textoConfirmar: "Anular",
                    destructivo: true,
                    accion: () => anularComprobanteAction(empresaId, c.id),
                  })
                }
                title="Anular"
                aria-label={`Anular ${c.numero}`}
                className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Ban className="size-3.5" />
              </button>
            )}
            {puedeReactivar && (
              <button
                type="button"
                onClick={() =>
                  ejecutar(() => reactivarComprobanteAction(empresaId, c.id))
                }
                title="Reactivar"
                aria-label={`Reactivar ${c.numero}`}
                className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Power className="size-3.5" />
              </button>
            )}
            {puedeEliminar && (
              <button
                type="button"
                onClick={() =>
                  setConfirmacion({
                    titulo: "Eliminar comprobante",
                    mensaje: `¿Eliminar el comprobante ${c.numero} de la bandeja? Esta acción no se puede deshacer.`,
                    textoConfirmar: "Eliminar",
                    destructivo: true,
                    accion: () => eliminarComprobanteSriAction(empresaId, c.id),
                  })
                }
                title="Eliminar"
                aria-label={`Eliminar ${c.numero}`}
                className="grid size-8 place-items-center rounded-lg text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="size-3.5" />
              </button>
            )}
          </>
        )}
      </div>

      {modalAbierto && (
        <ModalProcesarComprobante
          empresaId={empresaId}
          comprobante={c}
          tiposRetencion={tiposRetencion}
          onCerrar={() => setModalAbierto(false)}
        />
      )}

      {modalRevisarAbierto && c.borrador && (
        <ModalRevisarComprobante
          empresaId={empresaId}
          comprobante={c}
          borrador={c.borrador}
          terceros={
            c.borrador.destino === "COMPRA" ? proveedores : clientes
          }
          tiposRetencion={tiposRetencion}
          onCerrar={() => setModalRevisarAbierto(false)}
        />
      )}

      {confirmacion &&
        createPortal(
          <div className="fixed inset-0 z-[100] grid place-items-center p-4">
            <button
              type="button"
              aria-label="Cerrar"
              className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
              onClick={() => {
                if (!pendiente) setConfirmacion(null);
              }}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="titulo-confirmar-comprobante"
              className="animate-fade-in-up relative w-full max-w-md rounded-2xl border border-border bg-popover p-5 text-popover-foreground shadow-2xl"
            >
              <div className="flex items-start gap-3">
                <span
                  className={
                    confirmacion.destructivo
                      ? "grid size-10 shrink-0 place-items-center rounded-xl bg-destructive/10 text-destructive"
                      : "grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"
                  }
                >
                  {confirmacion.destructivo ? (
                    <TriangleAlert className="size-5" />
                  ) : (
                    <RotateCcw className="size-5" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <h3
                    id="titulo-confirmar-comprobante"
                    className="text-sm font-semibold"
                  >
                    {confirmacion.titulo}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {confirmacion.mensaje}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!pendiente) setConfirmacion(null);
                  }}
                  aria-label="Cerrar"
                  className="grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={pendiente}
                  onClick={() => setConfirmacion(null)}
                  className="inline-flex h-9 items-center rounded-lg border border-input bg-card px-3.5 text-sm font-medium shadow-xs hover:bg-accent disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={pendiente}
                  onClick={() => {
                    const accion = confirmacion.accion;
                    setConfirmacion(null);
                    ejecutar(accion);
                  }}
                  className={
                    confirmacion.destructivo
                      ? "inline-flex h-9 items-center gap-2 rounded-lg bg-destructive px-3.5 text-sm font-medium text-white hover:bg-destructive/90 disabled:opacity-50"
                      : "inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  }
                >
                  {confirmacion.destructivo ? (
                    <Trash2 className="size-4" />
                  ) : (
                    <CircleCheck className="size-4" />
                  )}
                  {confirmacion.textoConfirmar}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {error &&
        createPortal(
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
          </div>,
          document.body,
        )}
    </>
  );
}

function ModalProcesarComprobante({
  empresaId,
  comprobante: c,
  tiposRetencion,
  onCerrar,
}: {
  empresaId: number;
  comprobante: ComprobanteSriAccionInput;
  tiposRetencion: TipoRetencionOpcion[];
  onCerrar: () => void;
}) {
  const accion = procesarComprobanteAction.bind(null, empresaId);
  const [estado, formAction, pendiente] = useActionState<
    EstadoProcesarSri,
    FormData
  >(accion, {});
  const tituloId = useId();

  const destino = destinoContable(c.direccion, c.tipo);
  const esCompra = destino === "COMPRA";
  const esVenta = destino === "VENTA";

  const tiposRenta = tiposRetencion.filter((t) => t.impuesto === "RENTA");
  const tiposIva = tiposRetencion.filter((t) => t.impuesto === "IVA");

  const [retRentaTipoId, setRetRentaTipoId] = useState("0");
  const [retRenta, setRetRenta] = useState("");
  const [retIvaTipoId, setRetIvaTipoId] = useState("0");
  const [retIva, setRetIva] = useState("");

  const nRetRenta = Number(retRenta) || 0;
  const nRetIva = Number(retIva) || 0;
  const neto = c.total - nRetRenta - nRetIva;

  const tipoRentaSel =
    tiposRenta.find((t) => String(t.id) === retRentaTipoId) ?? null;
  const tipoIvaSel =
    tiposIva.find((t) => String(t.id) === retIvaTipoId) ?? null;

  const terceroNombre = esCompra
    ? c.direccion === "RECIBIDO"
      ? c.razonSocialEmisor
      : c.razonSocialReceptor
    : c.direccion === "EMITIDO"
      ? c.razonSocialReceptor
      : c.razonSocialEmisor;
  const terceroRuc = esCompra
    ? c.direccion === "RECIBIDO"
      ? c.rucEmisor
      : c.rucReceptor
    : c.direccion === "EMITIDO"
      ? c.rucReceptor
      : c.rucEmisor;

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

  function onTipoRenta(id: string) {
    setRetRentaTipoId(id);
    const tipo = tiposRenta.find((t) => String(t.id) === id) ?? null;
    setRetRenta(
      tipo && c.baseImponible > 0
        ? calcularRetencion(c.baseImponible, tipo.porcentaje).toFixed(2)
        : "",
    );
  }

  function onTipoIva(id: string) {
    setRetIvaTipoId(id);
    const tipo = tiposIva.find((t) => String(t.id) === id) ?? null;
    setRetIva(
      tipo && c.iva > 0
        ? calcularRetencion(c.iva, tipo.porcentaje).toFixed(2)
        : "",
    );
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4"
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
      <div className="relative my-4 w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 id={tituloId} className="text-base font-semibold tracking-tight">
              Procesar comprobante
            </h2>
            <p className="mt-0.5 font-mono text-xs text-muted-foreground">
              {c.numero} · {c.fechaTexto}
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
          className="max-h-[calc(90vh-70px)] overflow-y-auto px-5 py-4"
        >
          <input type="hidden" name="comprobanteId" value={c.id} />

          {estado.error && (
            <div
              role="alert"
              className="mb-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
            >
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              <span>{estado.error}</span>
            </div>
          )}

          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="outline">Base {money(c.baseImponible)}</Badge>
            <Badge variant="outline">IVA {money(c.iva)}</Badge>
            <Badge variant="default">Total {money(c.total)}</Badge>
          </div>

          {c.documentoRelacionado && (
            <p className="mb-3 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
              Documento relacionado (modificado):{" "}
              <span className="font-mono text-foreground">
                {c.documentoRelacionado}
              </span>
            </p>
          )}

          {destino === null ? (
            <p className="rounded-lg border border-dashed border-border bg-muted/30 px-3 py-3 text-xs text-muted-foreground">
              No genera compra/venta ni asiento. Queda en fase Procesado.
            </p>
          ) : (
            <div className="flex flex-col gap-3.5">
              <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                Se creará una {esCompra ? "compra" : "venta"} pendiente para{" "}
                <span className="font-medium text-foreground">
                  {terceroNombre}
                </span>{" "}
                ({terceroRuc}).
              </p>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="sri-forma-pago">Forma de pago</Label>
                  <Select
                    id="sri-forma-pago"
                    name="formaPago"
                    defaultValue="CREDITO"
                  >
                    <option value="CREDITO">
                      Crédito (por {esCompra ? "pagar" : "cobrar"})
                    </option>
                    <option value="CAJA">Caja (efectivo)</option>
                    <option value="BANCO">Banco</option>
                  </Select>
                </div>

                {esVenta && (
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="sri-tipo-ingreso">Tipo de ingreso</Label>
                    <Select
                      id="sri-tipo-ingreso"
                      name="tipoIngreso"
                      defaultValue="BIENES"
                    >
                      <option value="BIENES">Venta de bienes</option>
                      <option value="SERVICIOS">Prestación de servicios</option>
                    </Select>
                  </div>
                )}

                {esCompra && (
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="sri-sustento">Sustento tributario</Label>
                    <Select
                      id="sri-sustento"
                      name="sustento"
                      defaultValue={SUSTENTO_TRIBUTARIO_DEFECTO}
                    >
                      <OpcionesSustentoTributario />
                    </Select>
                  </div>
                )}
              </div>

              {esCompra && (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="deducible"
                    defaultChecked
                    className="size-4 rounded border-input accent-[var(--primary)]"
                  />
                  Gasto deducible para renta
                </label>
              )}

              <div className="rounded-xl border border-border p-3.5">
                <p className="mb-2.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Retenciones (R2)
                </p>
                <div className="flex flex-col gap-3.5">
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="sri-ret-renta-tipo">
                        Tipo de retención de renta
                      </Label>
                      <Select
                        id="sri-ret-renta-tipo"
                        name="retRentaTipoId"
                        value={retRentaTipoId}
                        onChange={(e) => onTipoRenta(e.target.value)}
                      >
                        <option value="0">Sin retención de renta</option>
                        {tiposRenta.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.codigo} · {t.descripcion} (
                            {porcentajeTexto(t.porcentaje)})
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="sri-ret-renta">Monto retenido de renta</Label>
                      <Input
                        id="sri-ret-renta"
                        name="retRenta"
                        type="number"
                        step="0.01"
                        min="0"
                        inputMode="decimal"
                        placeholder="0.00"
                        value={retRenta}
                        onChange={(e) => setRetRenta(e.target.value)}
                      />
                    </div>
                  </div>
                  <p className="-mt-1 text-[11px] leading-relaxed text-muted-foreground">
                    {tipoRentaSel
                      ? `Sugerido: ${porcentajeTexto(tipoRentaSel.porcentaje)} de ${money(c.baseImponible)} = ${money(calcularRetencion(c.baseImponible, tipoRentaSel.porcentaje))}. Puedes editarlo.`
                      : "Elige un tipo para calcularlo sobre la base imponible."}
                  </p>

                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="sri-ret-iva-tipo">
                        Tipo de retención de IVA
                      </Label>
                      <Select
                        id="sri-ret-iva-tipo"
                        name="retIvaTipoId"
                        value={retIvaTipoId}
                        onChange={(e) => onTipoIva(e.target.value)}
                      >
                        <option value="0">Sin retención de IVA</option>
                        {tiposIva.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.codigo} · {t.descripcion} (
                            {porcentajeTexto(t.porcentaje)})
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="sri-ret-iva">Monto retenido de IVA</Label>
                      <Input
                        id="sri-ret-iva"
                        name="retIva"
                        type="number"
                        step="0.01"
                        min="0"
                        inputMode="decimal"
                        placeholder="0.00"
                        value={retIva}
                        onChange={(e) => setRetIva(e.target.value)}
                      />
                    </div>
                  </div>
                  <p className="-mt-1 text-[11px] leading-relaxed text-muted-foreground">
                    {tipoIvaSel
                      ? c.iva > 0
                        ? `Sugerido: ${porcentajeTexto(tipoIvaSel.porcentaje)} del IVA (${money(c.iva)}) = ${money(calcularRetencion(c.iva, tipoIvaSel.porcentaje))}. Puedes editarlo.`
                        : "El comprobante no tiene IVA; puedes ingresar un monto manual."
                      : "Elige un tipo para calcularlo sobre el IVA."}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-xs">
                  <span className="text-muted-foreground">Neto del comprobante</span>
                  <span className="font-mono font-medium tabular-nums">
                    {money(neto)}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="mt-4 flex items-center justify-end gap-2">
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
              ) : estado.ok ? (
                <CircleCheck />
              ) : (
                <Play />
              )}
              {pendiente ? "Procesando…" : "Procesar comprobante"}
            </Button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}

function ModalRevisarComprobante({
  empresaId,
  comprobante: c,
  borrador: b,
  terceros,
  tiposRetencion,
  onCerrar,
}: {
  empresaId: number;
  comprobante: ComprobanteSriAccionInput;
  borrador: BorradorAjuste;
  terceros: TerceroOpcion[];
  tiposRetencion: TipoRetencionOpcion[];
  onCerrar: () => void;
}) {
  const accion = revisarComprobanteAction.bind(null, empresaId);
  const [estado, formAction, pendiente] = useActionState<
    EstadoRevisarSri,
    FormData
  >(accion, {});
  const tituloId = useId();

  const esCompra = b.destino === "COMPRA";
  const tiposRenta = tiposRetencion.filter((t) => t.impuesto === "RENTA");
  const tiposIva = tiposRetencion.filter((t) => t.impuesto === "IVA");

  const inicialRentaTipo =
    b.retRentaTipoId && tiposRenta.some((t) => t.id === b.retRentaTipoId)
      ? String(b.retRentaTipoId)
      : "0";
  const inicialIvaTipo =
    b.retIvaTipoId && tiposIva.some((t) => t.id === b.retIvaTipoId)
      ? String(b.retIvaTipoId)
      : "0";

  const [terceroId, setTerceroId] = useState(
    String(b.terceroId ?? terceros[0]?.id ?? ""),
  );
  const [formaPago, setFormaPago] = useState(b.formaPago || "CREDITO");
  const [tipoIngreso, setTipoIngreso] = useState(b.tipoIngreso || "BIENES");
  const [sustento, setSustento] = useState(
    normalizarSustento(b.sustento) || SUSTENTO_TRIBUTARIO_DEFECTO,
  );
  const [deducible, setDeducible] = useState(b.deducible);

  const [subtotal, setSubtotal] = useState(b.subtotal.toFixed(2));
  const [iva, setIva] = useState(b.iva.toFixed(2));
  const [ivaTocado, setIvaTocado] = useState(true);

  const [retRentaTipoId, setRetRentaTipoId] = useState(inicialRentaTipo);
  const [retRenta, setRetRenta] = useState(
    b.retRenta > 0 ? b.retRenta.toFixed(2) : "",
  );
  const [retRentaManual, setRetRentaManual] = useState(true);
  const [retIvaTipoId, setRetIvaTipoId] = useState(inicialIvaTipo);
  const [retIva, setRetIva] = useState(
    b.retIva > 0 ? b.retIva.toFixed(2) : "",
  );
  const [retIvaManual, setRetIvaManual] = useState(true);

  const nSub = Number(subtotal) || 0;
  const nIva = Number(iva) || 0;
  const nRetRenta = Number(retRenta) || 0;
  const nRetIva = Number(retIva) || 0;
  const total = nSub + nIva;
  const neto = total - nRetRenta - nRetIva;

  const tipoRentaSel =
    tiposRenta.find((t) => String(t.id) === retRentaTipoId) ?? null;
  const tipoIvaSel =
    tiposIva.find((t) => String(t.id) === retIvaTipoId) ?? null;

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

  function onSubtotal(valor: string) {
    setSubtotal(valor);
    const n = Number(valor) || 0;
    let nIvaActual = nIva;
    if (!ivaTocado) {
      nIvaActual = n > 0 ? Math.round(n * 0.15 * 100) / 100 : 0;
      setIva(n > 0 ? nIvaActual.toFixed(2) : "");
    }
    if (tipoRentaSel && !retRentaManual) {
      setRetRenta(
        n > 0 ? calcularRetencion(n, tipoRentaSel.porcentaje).toFixed(2) : "",
      );
    }
    if (tipoIvaSel && !retIvaManual) {
      setRetIva(
        nIvaActual > 0
          ? calcularRetencion(nIvaActual, tipoIvaSel.porcentaje).toFixed(2)
          : "",
      );
    }
  }

  function onIva(valor: string) {
    setIvaTocado(true);
    setIva(valor);
    const n = Number(valor) || 0;
    if (tipoIvaSel && !retIvaManual) {
      setRetIva(
        n > 0 ? calcularRetencion(n, tipoIvaSel.porcentaje).toFixed(2) : "",
      );
    }
  }

  function onTipoRenta(id: string) {
    setRetRentaTipoId(id);
    setRetRentaManual(false);
    const tipo = tiposRenta.find((t) => String(t.id) === id) ?? null;
    setRetRenta(
      tipo && nSub > 0 ? calcularRetencion(nSub, tipo.porcentaje).toFixed(2) : "",
    );
  }

  function onTipoIva(id: string) {
    setRetIvaTipoId(id);
    setRetIvaManual(false);
    const tipo = tiposIva.find((t) => String(t.id) === id) ?? null;
    setRetIva(
      tipo && nIva > 0 ? calcularRetencion(nIva, tipo.porcentaje).toFixed(2) : "",
    );
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4"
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
      <div className="relative my-4 w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 id={tituloId} className="text-base font-semibold tracking-tight">
              Revisar y contabilizar
            </h2>
            <p className="mt-0.5 font-mono text-xs text-muted-foreground">
              {c.numero} · {c.fechaTexto}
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
          className="max-h-[calc(90vh-70px)] overflow-y-auto px-5 py-4"
        >
          <input type="hidden" name="comprobanteId" value={c.id} />

          {estado.error && (
            <div
              role="alert"
              className="mb-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
            >
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              <span>{estado.error}</span>
            </div>
          )}

          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="outline">Base {money(c.baseImponible)}</Badge>
            <Badge variant="outline">IVA {money(c.iva)}</Badge>
            <Badge variant="default">Total {money(c.total)}</Badge>
          </div>

          <div className="flex flex-col gap-3.5">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="sri-aj-tercero">
                  {esCompra ? "Proveedor" : "Cliente"}
                </Label>
                <Select
                  id="sri-aj-tercero"
                  name="terceroId"
                  value={terceroId}
                  onChange={(e) => setTerceroId(e.target.value)}
                  required
                >
                  {terceros.length === 0 && (
                    <option value="">Sin {esCompra ? "proveedores" : "clientes"}</option>
                  )}
                  {terceros.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.razonSocial} · {t.identificacion}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sri-aj-forma-pago">Forma de pago</Label>
                <Select
                  id="sri-aj-forma-pago"
                  name="formaPago"
                  value={formaPago}
                  onChange={(e) => setFormaPago(e.target.value)}
                >
                  <option value="CREDITO">
                    Crédito (por {esCompra ? "pagar" : "cobrar"})
                  </option>
                  <option value="CAJA">Caja (efectivo)</option>
                  <option value="BANCO">Banco</option>
                </Select>
              </div>

              {esCompra ? (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="sri-aj-sustento">Sustento tributario</Label>
                  <Select
                    id="sri-aj-sustento"
                    name="sustento"
                    value={sustento}
                    onChange={(e) => setSustento(e.target.value)}
                  >
                    <OpcionesSustentoTributario valorActual={sustento} />
                  </Select>
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="sri-aj-tipo-ingreso">Tipo de ingreso</Label>
                  <Select
                    id="sri-aj-tipo-ingreso"
                    name="tipoIngreso"
                    value={tipoIngreso}
                    onChange={(e) => setTipoIngreso(e.target.value)}
                  >
                    <option value="BIENES">Venta de bienes</option>
                    <option value="SERVICIOS">Prestación de servicios</option>
                  </Select>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sri-aj-subtotal">Subtotal (sin IVA)</Label>
                <Input
                  id="sri-aj-subtotal"
                  name="subtotal"
                  type="number"
                  step="0.01"
                  min="0.01"
                  inputMode="decimal"
                  value={subtotal}
                  onChange={(e) => onSubtotal(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sri-aj-iva">IVA</Label>
                <Input
                  id="sri-aj-iva"
                  name="iva"
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  value={iva}
                  onChange={(e) => onIva(e.target.value)}
                />
              </div>
            </div>

            {esCompra && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="deducible"
                  checked={deducible}
                  onChange={(e) => setDeducible(e.target.checked)}
                  className="size-4 rounded border-input accent-[var(--primary)]"
                />
                Gasto deducible para renta
              </label>
            )}

            <div className="rounded-xl border border-border p-3.5">
              <p className="mb-2.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Retenciones (R2)
              </p>
              <div className="flex flex-col gap-3.5">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="sri-aj-ret-renta-tipo">
                      Tipo de retención de renta
                    </Label>
                    <Select
                      id="sri-aj-ret-renta-tipo"
                      name="retRentaTipoId"
                      value={retRentaTipoId}
                      onChange={(e) => onTipoRenta(e.target.value)}
                    >
                      <option value="0">Sin retención de renta</option>
                      {tiposRenta.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.codigo} · {t.descripcion} (
                          {porcentajeTexto(t.porcentaje)})
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="sri-aj-ret-renta">
                      Monto retenido de renta
                    </Label>
                    <Input
                      id="sri-aj-ret-renta"
                      name="retRenta"
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={retRenta}
                      onChange={(e) => {
                        setRetRentaManual(true);
                        setRetRenta(e.target.value);
                      }}
                    />
                  </div>
                </div>
                <p className="-mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  {tipoRentaSel
                    ? `Sugerido: ${porcentajeTexto(tipoRentaSel.porcentaje)} de ${money(nSub)} = ${money(calcularRetencion(nSub, tipoRentaSel.porcentaje))}. Puedes editarlo.`
                    : "Sin tipo de retención de renta; puedes elegir uno o dejar el monto manual."}
                </p>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="sri-aj-ret-iva-tipo">
                      Tipo de retención de IVA
                    </Label>
                    <Select
                      id="sri-aj-ret-iva-tipo"
                      name="retIvaTipoId"
                      value={retIvaTipoId}
                      onChange={(e) => onTipoIva(e.target.value)}
                    >
                      <option value="0">Sin retención de IVA</option>
                      {tiposIva.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.codigo} · {t.descripcion} (
                          {porcentajeTexto(t.porcentaje)})
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="sri-aj-ret-iva">
                      Monto retenido de IVA
                    </Label>
                    <Input
                      id="sri-aj-ret-iva"
                      name="retIva"
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={retIva}
                      onChange={(e) => {
                        setRetIvaManual(true);
                        setRetIva(e.target.value);
                      }}
                    />
                  </div>
                </div>
                <p className="-mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  {tipoIvaSel
                    ? nIva > 0
                      ? `Sugerido: ${porcentajeTexto(tipoIvaSel.porcentaje)} del IVA (${money(nIva)}) = ${money(calcularRetencion(nIva, tipoIvaSel.porcentaje))}. Puedes editarlo.`
                      : "El borrador no tiene IVA; puedes ingresar un monto manual."
                    : "Sin tipo de retención de IVA; puedes elegir uno o dejar el monto manual."}
                </p>
              </div>

              <div className="mt-3 flex flex-col gap-1 border-t border-border pt-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    Total del borrador
                  </span>
                  <span className="font-mono tabular-nums">{money(total)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    Neto a {esCompra ? "pagar" : "cobrar"}
                  </span>
                  <span className="font-mono font-medium tabular-nums">
                    {money(neto)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onCerrar}
              disabled={pendiente}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              name="modo"
              value="guardar"
              variant="outline"
              disabled={pendiente}
            >
              {pendiente ? <Loader2 className="animate-spin" /> : <Save />}
              Guardar ajustes
            </Button>
            <Button
              type="submit"
              name="modo"
              value="contabilizar"
              disabled={pendiente}
            >
              {pendiente ? <Loader2 className="animate-spin" /> : <CircleCheck />}
              Guardar y contabilizar
            </Button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
