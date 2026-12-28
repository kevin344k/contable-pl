"use client";

import { useActionState } from "react";
import { CheckCircle2, Loader2, Settings2, TriangleAlert } from "lucide-react";
import {
  guardarConfiguracionFacturacionAction,
  type EstadoConfigFacturacion,
} from "@/app/actions/facturacion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

export type ConfiguracionFacturacionVista = {
  ambienteSri: string;
  establecimientoSri: string;
  puntoEmisionSri: string;
  direccionEstablecimiento: string;
  ruc: string;
  razonSocial: string;
};

export function ConfiguracionFacturacion({
  empresaId,
  config,
}: {
  empresaId: number;
  config: ConfiguracionFacturacionVista;
}) {
  const [estado, accion, pendiente] = useActionState<
    EstadoConfigFacturacion,
    FormData
  >(guardarConfiguracionFacturacionAction.bind(null, empresaId), {});

  return (
    <details className="mb-4 rounded-xl border border-border bg-card text-card-foreground shadow-xs">
      <summary className="flex cursor-pointer select-none list-none items-center gap-2.5 px-4 py-3 text-sm font-medium hover:bg-accent/50 [&::-webkit-details-marker]:hidden">
        <Settings2 className="size-4 text-primary" />
        <span className="flex-1">
          Configuración SRI · Facturador Electrónico
        </span>
        <span className="text-[11px] font-normal text-muted-foreground">
          {config.ambienteSri === "2" ? "Producción" : "Pruebas"} ·{" "}
          {config.establecimientoSri}-{config.puntoEmisionSri} · RUC{" "}
          {config.ruc}
        </span>
      </summary>
      <div className="border-t border-border px-4 py-4">
        {estado.error && (
          <div
            role="alert"
            className="mb-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
          >
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
            <span>{estado.error}</span>
          </div>
        )}
        {estado.ok && (
          <div
            role="status"
            className="mb-3 flex items-start gap-2 rounded-lg border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] px-3 py-2.5 text-xs text-foreground"
          >
            <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-[var(--success)]" />
            <span>{estado.mensaje}</span>
          </div>
        )}
        <form action={accion} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fact-ambiente">Ambiente SRI</Label>
            <Select
              id="fact-ambiente"
              name="ambienteSri"
              defaultValue={config.ambienteSri === "2" ? "2" : "1"}
            >
              <option value="1">Pruebas (celcer)</option>
              <option value="2">Producción (cel)</option>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fact-estab">Establecimiento</Label>
            <Input
              id="fact-estab"
              name="establecimientoSri"
              defaultValue={config.establecimientoSri}
              maxLength={3}
              inputMode="numeric"
              pattern="\d{3}"
              className="font-mono"
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fact-pto">Punto de emisión</Label>
            <Input
              id="fact-pto"
              name="puntoEmisionSri"
              defaultValue={config.puntoEmisionSri}
              maxLength={3}
              inputMode="numeric"
              pattern="\d{3}"
              className="font-mono"
              required
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-4">
            <Label htmlFor="fact-dir-est">
              Dirección del establecimiento (opcional)
            </Label>
            <Input
              id="fact-dir-est"
              name="direccionEstablecimiento"
              defaultValue={config.direccionEstablecimiento}
              maxLength={250}
              placeholder="Si la dejas vacía se usa la dirección de la empresa"
            />
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2 lg:col-span-4 lg:flex-row lg:items-center lg:justify-between">
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Emisor: <span className="font-medium text-foreground">{config.razonSocial}</span>{" "}
              · RUC <span className="font-mono">{config.ruc}</span>. Empieza en
              ambiente de pruebas; cambia a producción cuando el SRI te haya
              autorizado tus primeros comprobantes.
            </p>
            <Button type="submit" disabled={pendiente} size="sm">
              {pendiente ? <Loader2 className="animate-spin" /> : null}
              {pendiente ? "Guardando…" : "Guardar configuración"}
            </Button>
          </div>
        </form>
      </div>
    </details>
  );
}
