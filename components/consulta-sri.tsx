"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  CircleCheck,
  Loader2,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";
import {
  consultarSriAction,
  consultarSriParaEmpresaAction,
} from "@/app/actions/sri";
import { Badge } from "@/components/ui/badge";
import {
  tipoContribuyenteLabel,
  type DatosSri,
} from "@/lib/datos-tributarios";

export type ConsultaSri =
  | { clave: string; estado: "cargando" }
  | { clave: string; estado: "ok"; datos: DatosSri }
  | { clave: string; estado: "error"; mensaje: string };

const LONGITUD_POR_TIPO: Record<string, number> = {
  RUC: 13,
  CEDULA: 10,
};

/** Limpia/recorta lo escrito según el tipo de identificación elegido. */
export function normalizarEntradaIdentificacion(
  tipoIdentificacion: string,
  valor: string,
): string {
  if (tipoIdentificacion === "PASAPORTE") return valor.slice(0, 20);
  const maximo = LONGITUD_POR_TIPO[tipoIdentificacion];
  if (!maximo) return valor.slice(0, 20);
  return valor.replace(/\D/g, "").slice(0, maximo);
}

export function useConsultaSri({
  empresaId,
  tipoIdentificacion,
  identificacion,
  onDatos,
}: {
  /** `null` = alta de empresa: consulta con permiso de sesión, sin empresa aún. */
  empresaId: number | null;
  tipoIdentificacion: string;
  identificacion: string;
  onDatos: (datos: DatosSri) => void;
}) {
  const digitos = identificacion.replace(/\D/g, "");
  const clave = `${tipoIdentificacion}:${digitos}`;
  const longitud = LONGITUD_POR_TIPO[tipoIdentificacion] ?? 0;
  const habilitada =
    (tipoIdentificacion === "RUC" || tipoIdentificacion === "CEDULA") &&
    longitud > 0 &&
    digitos.length === longitud;

  const [consulta, setConsulta] = useState<ConsultaSri | null>(null);
  const peticionRef = useRef(0);
  const claveRef = useRef(clave);
  const ultimaAutoRef = useRef<string | null>(clave);
  const onDatosRef = useRef(onDatos);

  useEffect(() => {
    onDatosRef.current = onDatos;
  }, [onDatos]);

  useEffect(() => {
    claveRef.current = clave;
    peticionRef.current += 1;
  }, [clave]);

  const ejecutar = useCallback(
    async (tipo: string, docs: string, claveSolicitada: string) => {
      const idPeticion = ++peticionRef.current;
      setConsulta({ clave: claveSolicitada, estado: "cargando" });
      try {
        const resultado =
          empresaId === null
            ? await consultarSriParaEmpresaAction(docs)
            : await consultarSriAction(empresaId, tipo, docs);
        if (
          peticionRef.current !== idPeticion ||
          claveRef.current !== claveSolicitada
        ) {
          return;
        }
        if (resultado.ok) {
          setConsulta({
            clave: claveSolicitada,
            estado: "ok",
            datos: resultado.datos,
          });
          onDatosRef.current(resultado.datos);
        } else {
          setConsulta({
            clave: claveSolicitada,
            estado: "error",
            mensaje: resultado.mensaje,
          });
        }
      } catch {
        if (
          peticionRef.current !== idPeticion ||
          claveRef.current !== claveSolicitada
        ) {
          return;
        }
        setConsulta({
          clave: claveSolicitada,
          estado: "error",
          mensaje:
            "No se pudo consultar el SRI. Intenta nuevamente o completa los datos manualmente.",
        });
      }
    },
    [empresaId],
  );

  useEffect(() => {
    if (!habilitada) {
      ultimaAutoRef.current = null;
      return;
    }
    if (ultimaAutoRef.current === clave) return;
    const temporizador = window.setTimeout(() => {
      if (ultimaAutoRef.current === clave) return;
      ultimaAutoRef.current = clave;
      void ejecutar(tipoIdentificacion, digitos, clave);
    }, 450);
    return () => window.clearTimeout(temporizador);
  }, [clave, digitos, ejecutar, habilitada, tipoIdentificacion]);

  const consultar = useCallback(() => {
    if (!habilitada) return;
    ultimaAutoRef.current = clave;
    void ejecutar(tipoIdentificacion, digitos, clave);
  }, [clave, digitos, ejecutar, habilitada, tipoIdentificacion]);

  const consultaActual =
    consulta && consulta.clave === clave ? consulta : null;

  return { consulta: consultaActual, consultar, habilitada };
}

function DatosSriResumen({
  datos,
  tipoIdentificacion,
}: {
  datos: DatosSri;
  tipoIdentificacion: string;
}) {
  const activo = datos.estado === "ACTIVO";
  return (
    <div role="status" aria-live="polite" className="text-[11px]">
      <details className="group rounded-lg border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_8%,transparent)]">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-2.5 py-2 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-1 font-medium text-[var(--success)]">
            <CircleCheck className="size-3.5 shrink-0" />
            Datos cargados del SRI
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            <Badge
              variant={activo ? "success" : "warning"}
              className="px-1.5 text-[10px]"
            >
              {datos.estado || "SIN ESTADO"}
            </Badge>
            <ChevronDown
              aria-hidden="true"
              className="size-3.5 text-muted-foreground transition-transform group-open:rotate-180"
            />
          </span>
        </summary>

        <div className="flex flex-col gap-1.5 border-t border-[color-mix(in_oklch,var(--success)_25%,transparent)] px-2.5 py-2">
          {tipoIdentificacion === "CEDULA" && (
            <p className="text-muted-foreground">
              Cédula consultada con RUC{" "}
              <span className="font-mono text-foreground">{datos.ruc}</span>.
            </p>
          )}

          {datos.nombreComercial && (
            <p className="break-words text-foreground">
              <span className="text-muted-foreground">Nombre comercial:</span>{" "}
              {datos.nombreComercial}
            </p>
          )}

          <p className="text-foreground">
            <span className="text-muted-foreground">Contribuyente:</span>{" "}
            {datos.tipoContribuyente
              ? tipoContribuyenteLabel(datos.tipoContribuyente)
              : datos.tipoContribuyenteSri || "—"}
            {datos.regimen ? ` · Régimen: ${datos.regimen}` : ""}
          </p>

          <p className="text-foreground">
            <span className="text-muted-foreground">Contabilidad:</span>{" "}
            {datos.obligadoLlevarContabilidad ? "Obligado" : "No obligado"}
            {" · "}
            <span className="text-muted-foreground">
              Agente de retención:
            </span>{" "}
            {datos.agenteRetencion ? "Sí" : "No"}
            {datos.contribuyenteEspecial ? " · Contribuyente especial" : ""}
          </p>

          {datos.actividadEconomica && (
            <p className="break-words text-muted-foreground">
              <span className="text-foreground">Actividad:</span>{" "}
              {datos.actividadEconomica}
            </p>
          )}

          <p className="text-muted-foreground">
            Puedes corregir los campos completados manualmente.
          </p>
        </div>
      </details>
    </div>
  );
}

export function BotonConsultaSri({
  consulta,
  onConsultar,
  habilitada,
  tipoIdentificacion,
}: {
  consulta: ConsultaSri | null;
  onConsultar: () => void;
  habilitada: boolean;
  tipoIdentificacion: string;
}) {
  if (tipoIdentificacion === "PASAPORTE") return null;
  const cargando = consulta?.estado === "cargando";

  return (
    <button
      type="button"
      onClick={onConsultar}
      disabled={!habilitada || cargando}
      className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-primary transition-colors hover:bg-primary/10 disabled:pointer-events-none disabled:opacity-50"
    >
      {cargando ? (
        <Loader2 className="size-3 animate-spin" />
      ) : (
        <RefreshCw className="size-3" />
      )}
      {cargando
        ? "Consultando…"
        : consulta?.estado === "ok"
          ? "Actualizar SRI"
          : "Consultar SRI"}
    </button>
  );
}

export function PanelConsultaSri({
  consulta,
  onConsultar,
  habilitada,
  tipoIdentificacion,
  mostrarBoton = true,
}: {
  consulta: ConsultaSri | null;
  onConsultar: () => void;
  habilitada: boolean;
  tipoIdentificacion: string;
  mostrarBoton?: boolean;
}) {
  if (tipoIdentificacion === "PASAPORTE") return null;
  if (!mostrarBoton && !consulta) return null;

  return (
    <div className="flex flex-col gap-1.5">
      {mostrarBoton && (
        <div className="flex items-center justify-end gap-2">
          <BotonConsultaSri
            consulta={consulta}
            onConsultar={onConsultar}
            habilitada={habilitada}
            tipoIdentificacion={tipoIdentificacion}
          />
        </div>
      )}

      {consulta?.estado === "cargando" && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-2.5 py-2 text-[11px] text-muted-foreground"
        >
          <Loader2 className="size-3.5 animate-spin" />
          Consultando datos en el SRI…
        </div>
      )}

      {consulta?.estado === "error" && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2 rounded-lg border border-[color-mix(in_oklch,var(--warning)_40%,transparent)] bg-[color-mix(in_oklch,var(--warning)_12%,transparent)] px-2.5 py-2 text-[11px] text-foreground"
        >
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-[oklch(0.55_0.14_70)] dark:text-[var(--warning)]" />
          <span>{consulta.mensaje}</span>
        </div>
      )}

      {consulta?.estado === "ok" && (
        <DatosSriResumen
          key={consulta.datos.ruc}
          datos={consulta.datos}
          tipoIdentificacion={tipoIdentificacion}
        />
      )}
    </div>
  );
}
