"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { Building2, Loader2, Plus, TriangleAlert, X } from "lucide-react";
import {
  crearEmpresaAction,
  type EstadoCrearEmpresa,
} from "@/app/actions/empresa";
import {
  PanelConsultaSri,
  normalizarEntradaIdentificacion,
  useConsultaSri,
} from "@/components/consulta-sri";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

/**
 * Botón + modal para crear una empresa desde /empresas (Fase 1.2). Al crearla
 * se provisionan su plan de cuentas (simplificado o SCVS completo), las
 * cuentas por defecto, los tipos de retención y la membresía CONTADOR del
 * usuario actual; luego redirige al dashboard de la empresa nueva.
 */
export function NuevaEmpresa({
  abrirInicial = false,
  etiqueta = "Nueva empresa",
  size = "sm",
  planInicial = "CONTABILIDAD",
}: {
  abrirInicial?: boolean;
  etiqueta?: string;
  size?: "sm" | "default";
  planInicial?: "FACTURADOR" | "CONTABILIDAD";
} = {}) {
  const [abierto, setAbierto] = useState(abrirInicial);
  return (
    <>
      <Button type="button" size={size} onClick={() => setAbierto(true)}>
        <Plus />
        {etiqueta}
      </Button>
      {abierto && (
        <ModalNuevaEmpresa
          onCerrar={() => setAbierto(false)}
          planInicial={planInicial}
        />
      )}
    </>
  );
}

function ModalNuevaEmpresa({
  onCerrar,
  planInicial,
}: {
  onCerrar: () => void;
  planInicial: "FACTURADOR" | "CONTABILIDAD";
}) {
  const [estado, formAction, pendiente] = useActionState<
    EstadoCrearEmpresa,
    FormData
  >(crearEmpresaAction, {});
  const tituloId = useId();

  const [identificacion, setIdentificacion] = useState("");
  const [razonSocial, setRazonSocial] = useState("");
  const [nombreComercial, setNombreComercial] = useState("");
  const [regimen, setRegimen] = useState("GENERAL");
  const [planCuentas, setPlanCuentas] = useState("SIMPLIFICADO");

  const consultaSri = useConsultaSri({
    empresaId: null,
    tipoIdentificacion: "RUC",
    identificacion,
    onDatos: (datos) => {
      setRazonSocial(datos.razonSocial);
      setNombreComercial(datos.nombreComercial ?? "");
      setRegimen(
        datos.regimen.toUpperCase().includes("RIMPE") ? "RIMPE" : "GENERAL",
      );
    },
  });
  const datosSri =
    consultaSri.consulta?.estado === "ok"
      ? consultaSri.consulta.datos
      : null;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCerrar();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCerrar]);

  return (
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
      <div className="glass-strong relative my-4 w-full max-w-md overflow-hidden rounded-3xl">
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 id={tituloId} className="text-base font-semibold tracking-tight">
              Nueva empresa
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Crea la empresa y su configuración contable inicial.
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
          <input type="hidden" name="plan" value={planInicial} />
          {planInicial === "FACTURADOR" && (
            <p className="rounded-lg border border-secondary/40 bg-accent px-3 py-2 text-[11px] leading-relaxed text-accent-foreground">
              <span className="font-semibold">
                Facturador Electrónico by EasyContab
              </span>
              : emisión de facturas electrónicas y RIDE. Podrás agregar
              Contabilidad como plan superior cuando lo necesites.
            </p>
          )}
          {datosSri && (
            <>
              <input
                type="hidden"
                name="direccion"
                value={datosSri.direccion ?? ""}
              />
              <input
                type="hidden"
                name="obligadoContabilidad"
                value={datosSri.obligadoLlevarContabilidad ? "true" : "false"}
              />
              <input
                type="hidden"
                name="contribuyenteEspecial"
                value={datosSri.contribuyenteEspecial ? "true" : "false"}
              />
              <input
                type="hidden"
                name="agenteRetencion"
                value={datosSri.agenteRetencion ? "true" : "false"}
              />
            </>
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
            <Label htmlFor="emp-new-ruc">RUC</Label>
            <Input
              id="emp-new-ruc"
              name="identificacion"
              value={identificacion}
              onChange={(e) =>
                setIdentificacion(
                  normalizarEntradaIdentificacion("RUC", e.target.value),
                )
              }
              placeholder="0990000000001"
              inputMode="numeric"
              maxLength={13}
              autoFocus
              autoComplete="off"
              className="font-mono"
              required
            />
            <p className="text-[11px] text-muted-foreground">
              13 dígitos, sin espacios ni guiones. Al completarlo se consulta el
              SRI y se llenan los datos de la empresa.
            </p>
          </div>

          <PanelConsultaSri
            consulta={consultaSri.consulta}
            onConsultar={consultaSri.consultar}
            habilitada={consultaSri.habilitada}
            tipoIdentificacion="RUC"
          />

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="emp-new-razon">Razón social</Label>
            <Input
              id="emp-new-razon"
              name="razonSocial"
              value={razonSocial}
              onChange={(e) => setRazonSocial(e.target.value)}
              placeholder="Ej. MI EMPRESA S.A."
              maxLength={200}
              autoComplete="off"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="emp-new-nombre">Nombre comercial (opcional)</Label>
            <Input
              id="emp-new-nombre"
              name="nombreComercial"
              value={nombreComercial}
              onChange={(e) => setNombreComercial(e.target.value)}
              placeholder="Ej. Mi Empresa"
              maxLength={200}
              autoComplete="off"
            />
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="emp-new-regimen">Régimen</Label>
              <Select
                id="emp-new-regimen"
                name="regimen"
                value={regimen}
                onChange={(e) => setRegimen(e.target.value)}
              >
                <option value="GENERAL">Régimen general</option>
                <option value="RIMPE">RIMPE</option>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="emp-new-plan">Plan de cuentas</Label>
              <Select
                id="emp-new-plan"
                name="planCuentas"
                value={planCuentas}
                onChange={(e) => setPlanCuentas(e.target.value)}
              >
                <option value="SIMPLIFICADO">Simplificado (81 cuentas)</option>
                <option value="COMPLETO_SCVS">Catálogo SCVS completo (445)</option>
              </Select>
            </div>
          </div>

          <p className="rounded-lg bg-muted/60 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
            <Building2 className="mr-1 inline size-3.5 align-text-bottom" />
            Al crear la empresa se preparan automáticamente su plan de cuentas
            (81 cuentas en la plantilla simplificada o 445 en el catálogo SCVS),
            13 cuentas por defecto para asientos automáticos y 32 casilleros de
            retención base del SRI. Quedarás como contador de la empresa y
            podrás completar sus parámetros y usuarios.
          </p>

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
              ) : (
                <Building2 />
              )}
              {pendiente ? "Creando…" : "Crear empresa"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
