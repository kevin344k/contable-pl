"use client";

import { useActionState, useEffect, useId, useState } from "react";
import {
  CircleCheck,
  Contact,
  Loader2,
  Plus,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  crearClienteAction,
  crearGastoAction,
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
import { money } from "@/lib/format";
import { CATEGORIAS_GASTO } from "@/lib/reglas-contables";

function ErrorForm({ error }: { error?: string }) {
  if (!error) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
    >
      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
      <span>{error}</span>
    </div>
  );
}

function BotonGuardar({ pendiente, texto }: { pendiente: boolean; texto: string }) {
  return (
    <Button type="submit" disabled={pendiente} className="w-full">
      {pendiente ? <Loader2 className="animate-spin" /> : <Plus />}
      {pendiente ? "Guardando…" : texto}
    </Button>
  );
}

export function NuevoClienteForm({
  empresaId,
  onCancelar,
}: {
  empresaId: number;
  onCancelar?: () => void;
}) {
  const accion = crearClienteAction.bind(null, empresaId);
  const [estado, formAction, pendiente] = useActionState(accion, {});

  const [tipoIdentificacion, setTipoIdentificacion] = useState("RUC");
  const [identificacion, setIdentificacion] = useState("");
  const [razonSocial, setRazonSocial] = useState("");
  const [direccion, setDireccion] = useState("");

  const consultaSri = useConsultaSri({
    empresaId,
    tipoIdentificacion,
    identificacion,
    onDatos: (datos) => {
      setRazonSocial(datos.razonSocial);
      if (datos.direccion) setDireccion(datos.direccion);
    },
  });

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <ErrorForm error={estado.error} />

      <div className="grid grid-cols-[110px_1fr] gap-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="cli-tipo">Tipo</Label>
          <Select
            id="cli-tipo"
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
            <Label htmlFor="cli-ident">Identificación</Label>
            <BotonConsultaSri
              consulta={consultaSri.consulta}
              onConsultar={consultaSri.consultar}
              habilitada={consultaSri.habilitada}
              tipoIdentificacion={tipoIdentificacion}
            />
          </div>
          <Input
            id="cli-ident"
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
        <Label htmlFor="cli-razon">Razón social</Label>
        <Input
          id="cli-razon"
          name="razonSocial"
          placeholder="EMPRESA S.A."
          value={razonSocial}
          onChange={(e) => setRazonSocial(e.target.value)}
          maxLength={200}
          autoComplete="off"
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="cli-correo">Correo</Label>
          <Input id="cli-correo" name="correo" type="email" placeholder="compras@…" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="cli-tel">Teléfono</Label>
          <Input id="cli-tel" name="telefono" placeholder="09…" />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="cli-dir">Dirección</Label>
        <Input
          id="cli-dir"
          name="direccion"
          placeholder="Opcional"
          value={direccion}
          onChange={(e) => setDireccion(e.target.value)}
          maxLength={200}
          autoComplete="off"
        />
      </div>

      {onCancelar ? (
        <div className="mt-1 flex items-center justify-end gap-2 border-t border-border pt-3">
          <Button
            type="button"
            variant="outline"
            onClick={onCancelar}
            disabled={pendiente}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={pendiente}>
            {pendiente && <Loader2 className="animate-spin" />}
            {pendiente ? "Guardando…" : "Agregar cliente"}
          </Button>
        </div>
      ) : (
        <BotonGuardar pendiente={pendiente} texto="Agregar cliente" />
      )}
    </form>
  );
}

export type ClienteVista = {
  id: number;
  tipoIdentificacion: string;
  identificacion: string;
  razonSocial: string;
  correo: string | null;
  telefono: string | null;
  direccion: string | null;
  ventas: number;
};

export function ClientesCliente({
  empresaId,
  clientes,
  mostrarCreado = false,
}: {
  empresaId: number;
  clientes: ClienteVista[];
  mostrarCreado?: boolean;
}) {
  const [nuevoAbierto, setNuevoAbierto] = useState(false);

  return (
    <div>
      <PageHeader titulo="Clientes">
        <Button type="button" onClick={() => setNuevoAbierto(true)}>
          <Plus />
          Agregar cliente
        </Button>
      </PageHeader>

      {mostrarCreado && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] px-3 py-2.5 text-xs text-[var(--success)]">
          <CircleCheck className="size-4" />
          Cliente creado correctamente.
        </div>
      )}

      <Card>
        <CardContent className="px-0 pb-0">
          {clientes.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
              <div className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
                <Contact className="size-5" />
              </div>
              <p className="text-sm font-medium">Aún no hay clientes</p>
              <p className="text-xs text-muted-foreground">
                Agrega tu primer cliente para poder emitir ventas.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Identificación</TableHead>
                  <TableHead>Razón social</TableHead>
                  <TableHead>Contacto</TableHead>
                  <TableHead className="pr-5 text-right">Ventas</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clientes.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="pl-5">
                      <div className="flex items-center gap-2">
                        <Badge variant="muted" className="font-mono">
                          {c.tipoIdentificacion === "CEDULA"
                            ? "CÉD."
                            : c.tipoIdentificacion === "PASAPORTE"
                              ? "PAS."
                              : "RUC"}
                        </Badge>
                        <span className="font-mono text-xs">
                          {c.identificacion}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[260px]">
                      <p className="truncate text-[13px] font-medium">
                        {c.razonSocial}
                      </p>
                      {c.direccion && (
                        <p className="truncate text-[11px] text-muted-foreground">
                          {c.direccion}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      <p>{c.correo || "—"}</p>
                      <p>{c.telefono || ""}</p>
                    </TableCell>
                    <TableCell className="pr-5 text-right font-mono text-xs tabular-nums">
                      {c.ventas}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {nuevoAbierto && (
        <ModalNuevoCliente
          empresaId={empresaId}
          onCerrar={() => setNuevoAbierto(false)}
        />
      )}
    </div>
  );
}

function ModalNuevoCliente({
  empresaId,
  onCerrar,
}: {
  empresaId: number;
  onCerrar: () => void;
}) {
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
        className="animate-fade-in-up relative flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border bg-card px-5 py-4">
          <h2 id={tituloId} className="text-base font-semibold tracking-tight">
            Agregar cliente
          </h2>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="px-5 py-4">
            <NuevoClienteForm
              empresaId={empresaId}
              onCancelar={onCerrar}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function NuevoGastoForm({
  empresaId,
  fechaHoy,
}: {
  empresaId: number;
  fechaHoy: string;
}) {
  const accion = crearGastoAction.bind(null, empresaId);
  const [estado, formAction, pendiente] = useActionState(accion, {});

  const [subtotal, setSubtotal] = useState("");
  const [iva, setIva] = useState("");
  const [ivaTocado, setIvaTocado] = useState(false);

  const nSub = Number(subtotal) || 0;
  const nIva = Number(iva) || 0;

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <ErrorForm error={estado.error} />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="gas-con">Concepto</Label>
        <Input id="gas-con" name="concepto" placeholder="Ej. Arriendo de oficina" required />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="gas-cat">Categoría</Label>
          <Select id="gas-cat" name="categoria" defaultValue="Servicios">
            {CATEGORIAS_GASTO.map((categoria) => (
              <option key={categoria} value={categoria}>
                {categoria}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="gas-fecha">Fecha</Label>
          <Input id="gas-fecha" name="fecha" type="date" defaultValue={fechaHoy} required />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="gas-pago">Forma de pago</Label>
        <Select id="gas-pago" name="formaPago" defaultValue="CAJA">
          <option value="CAJA">Caja (efectivo)</option>
          <option value="BANCO">Banco</option>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="gas-sub">Subtotal</Label>
          <Input
            id="gas-sub"
            name="subtotal"
            type="number"
            step="0.01"
            min="0.01"
            value={subtotal}
            onChange={(e) => {
              setSubtotal(e.target.value);
              if (!ivaTocado) {
                const n = Number(e.target.value) || 0;
                setIva(n > 0 ? (Math.round(n * 0.15 * 100) / 100).toFixed(2) : "");
              }
            }}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="gas-iva">IVA</Label>
          <Input
            id="gas-iva"
            name="iva"
            type="number"
            step="0.01"
            min="0"
            value={iva}
            onChange={(e) => {
              setIvaTocado(true);
              setIva(e.target.value);
            }}
          />
        </div>
      </div>

      <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
        Total: <span className="font-mono font-medium text-foreground">{money(nSub + nIva)}</span>
      </p>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="deducible"
          defaultChecked
          className="size-4 rounded border-input accent-[var(--primary)]"
        />
        Gasto deducible para renta
      </label>

      <BotonGuardar pendiente={pendiente} texto="Agregar gasto" />
    </form>
  );
}
