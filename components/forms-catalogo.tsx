"use client";

import { useActionState, useState } from "react";
import { Loader2, Plus, TriangleAlert } from "lucide-react";
import {
  crearClienteAction,
  crearGastoAction,
} from "@/app/actions/catalogos";
import {
  PanelConsultaSri,
  normalizarEntradaIdentificacion,
  useConsultaSri,
} from "@/components/consulta-sri";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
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

export function NuevoClienteForm({ empresaId }: { empresaId: number }) {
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
          <Label htmlFor="cli-ident">Identificación</Label>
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

      <BotonGuardar pendiente={pendiente} texto="Agregar cliente" />
    </form>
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
