"use client";

import {
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  CircleCheck,
  CirclePlus,
  FolderTree,
  Info,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Power,
  PowerOff,
  RotateCcw,
  Save,
  Search,
  Settings2,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  cambiarEstadoCuentaAction,
  crearCuentaAction,
  editarCuentaAction,
  eliminarCuentaAction,
  guardarCuentasPorDefectoAction,
  type EstadoCuentaFormulario,
  type EstadoCuentasPorDefecto,
} from "@/app/actions/cuentas-contables";
import {
  CUENTAS_POR_DEFECTO,
  NATURALEZA_LABEL,
  SECCIONES,
  SECCION_CORTA,
  TIPO_CUENTA_LABEL,
  TIPOS_CONTABLES,
  TIPOS_CUENTA,
  definicionCuentaPorDefecto,
  normalizarTexto,
  siguienteCodigoHijo,
  type DefinicionCuentaPorDefecto,
  type NaturalezaValor,
  type SeccionValor,
  type TipoCuentaValor,
  type UsoCuentaValor,
} from "@/lib/cuentas";
import { cn } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

export type CuentaVista = {
  id: number;
  codigo: string;
  nombre: string;
  tipo: TipoCuentaValor;
  naturaleza: NaturalezaValor;
  seccion: SeccionValor;
  nivel: number;
  padreId: number | null;
  imputable: boolean;
  activa: boolean;
  esBase: boolean;
  usos: UsoCuentaValor[];
};

export type ParametroVista = {
  uso: UsoCuentaValor;
  cuentaId: number;
};

const TIPO_BADGE_CLASS: Record<TipoCuentaValor, string> = {
  ACTIVO: "border-transparent bg-primary/10 text-primary",
  PASIVO:
    "border-transparent bg-[color-mix(in_oklch,var(--warning)_22%,transparent)] text-[oklch(0.48_0.12_70)] dark:text-[var(--warning)]",
  PATRIMONIO: "border-transparent bg-secondary text-secondary-foreground",
  INGRESO:
    "border-transparent bg-[color-mix(in_oklch,var(--success)_16%,transparent)] text-[var(--success)]",
  COSTO: "border-border bg-transparent text-foreground/75",
  GASTO:
    "border-transparent bg-[color-mix(in_oklch,var(--destructive)_10%,transparent)] text-[color-mix(in_oklch,var(--destructive)_82%,var(--foreground))]",
  RESULTADO: "border-border bg-transparent text-muted-foreground",
  ORDEN: "border-border bg-transparent text-muted-foreground",
};

function recortar(texto: string, max: number) {
  return texto.length > max ? `${texto.slice(0, max - 1)}…` : texto;
}

function TipoBadge({ tipo }: { tipo: TipoCuentaValor }) {
  return (
    <Badge className={cn("px-2", TIPO_BADGE_CLASS[tipo])}>
      {TIPO_CUENTA_LABEL[tipo]}
    </Badge>
  );
}

function AvisoError({ error }: { error?: string }) {
  if (!error) return null;
  return (
    <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive">
      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
      <span>{error}</span>
    </div>
  );
}

function Sheet({
  titulo,
  descripcion,
  onCerrar,
  children,
}: {
  titulo: string;
  descripcion?: string;
  onCerrar: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCerrar();
    }
    window.addEventListener("keydown", onKey);
    const previo = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previo;
    };
  }, [onCerrar]);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
    >
      <button
        type="button"
        aria-label="Cerrar"
        onClick={onCerrar}
        className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
      />
      <div className="relative flex h-full w-full max-w-md flex-col border-l border-border bg-card shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight">{titulo}</h2>
            {descripcion && (
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {descripcion}
              </p>
            )}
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
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

type ExitoCuenta = {
  tipo: "creada" | "editada";
  codigo: string;
  padreId: number | null;
};

function FormCuenta({
  empresaId,
  cuentas,
  cuenta,
  padreInicial,
  planActual,
  onExito,
  onCerrar,
}: {
  empresaId: number;
  cuentas: CuentaVista[];
  cuenta?: CuentaVista;
  padreInicial?: number | null;
  planActual: "SIMPLIFICADO" | "COMPLETO_SCVS";
  onExito: (e: ExitoCuenta) => void;
  onCerrar: () => void;
}) {
  const esEdicion = Boolean(cuenta);
  const accion = esEdicion
    ? editarCuentaAction.bind(null, empresaId)
    : crearCuentaAction.bind(null, empresaId);
  const [estado, formAction, pendiente] = useActionState(accion, {
    error: undefined,
  } as EstadoCuentaFormulario);

  const padres = useMemo(() => cuentas.filter((c) => c.activa), [cuentas]);
  const [padreId, setPadreId] = useState(padreInicial ? String(padreInicial) : "");
  const padreSeleccionado = padreId
    ? cuentas.find((c) => c.id === Number(padreId))
    : undefined;

  const sugerenciaInicial = useMemo(() => {
    if (!padreInicial) return "";
    const p = cuentas.find((c) => c.id === padreInicial);
    if (!p) return "";
    return siguienteCodigoHijo(
      p.codigo,
      cuentas.filter((c) => c.padreId === p.id).map((c) => c.codigo),
    );
  }, [cuentas, padreInicial]);

  const [codigo, setCodigo] = useState(sugerenciaInicial);
  const [codigoTocado, setCodigoTocado] = useState(false);
  const [nombre, setNombre] = useState(cuenta?.nombre ?? "");
  const [imputable, setImputable] = useState(cuenta ? cuenta.imputable : true);

  const notificado = useRef(false);
  useEffect(() => {
    if (estado.ok && !notificado.current) {
      notificado.current = true;
      onExito({
        tipo: esEdicion ? "editada" : "creada",
        codigo: estado.codigo ?? codigo,
        padreId: esEdicion
          ? (cuenta?.padreId ?? null)
          : (padreSeleccionado?.id ?? null),
      });
      onCerrar();
    }
  }, [
    estado,
    esEdicion,
    cuenta,
    codigo,
    padreSeleccionado,
    onExito,
    onCerrar,
  ]);

  function cambiarPadre(valor: string) {
    setPadreId(valor);
    setCodigoTocado(false);
    const p = valor ? cuentas.find((c) => c.id === Number(valor)) : undefined;
    if (p) {
      setCodigo(
        siguienteCodigoHijo(
          p.codigo,
          cuentas.filter((c) => c.padreId === p.id).map((c) => c.codigo),
        ),
      );
    } else {
      setCodigo("");
    }
  }

  const hijasCount = cuenta
    ? cuentas.filter((c) => c.padreId === cuenta.id).length
    : 0;
  const padreEsContable = padreSeleccionado
    ? TIPOS_CONTABLES.includes(padreSeleccionado.tipo)
    : true;
  const puedeSerImputable =
    esEdicion && cuenta
      ? hijasCount === 0 && TIPOS_CONTABLES.includes(cuenta.tipo)
      : padreEsContable;
  const imputableDeshabilitado = esEdicion
    ? !puedeSerImputable
    : !padreEsContable;
  const checkedImputable = imputableDeshabilitado
    ? esEdicion
      ? Boolean(cuenta?.imputable)
      : false
    : imputable;

  return (
    <form action={formAction} className="flex min-h-full flex-col gap-4">
      <AvisoError error={estado.error} />

      {!esEdicion ? (
        <>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cta-padre">Cuenta padre</Label>
            <Select
              id="cta-padre"
              name="padreId"
              value={padreId}
              onChange={(e) => cambiarPadre(e.target.value)}
              required
            >
              <option value="">Selecciona la cuenta padre…</option>
              {padres.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.codigo} — {recortar(c.nombre, 64)}
                </option>
              ))}
            </Select>
            <p className="text-[11px] text-muted-foreground">
              La nueva cuenta hereda tipo, naturaleza y sección del padre.
              Escribe el código para saltar a una cuenta en la lista.
            </p>
          </div>

          {padreSeleccionado && (
            <div className="rounded-lg border border-border bg-muted/40 p-3">
              <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Datos heredados
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <TipoBadge tipo={padreSeleccionado.tipo} />
                <Badge variant="outline">
                  {NATURALEZA_LABEL[padreSeleccionado.naturaleza]}
                </Badge>
                <Badge variant="outline">
                  {SECCION_CORTA[padreSeleccionado.seccion]}
                </Badge>
                <Badge variant="muted">
                  Nivel {padreSeleccionado.nivel + 1}
                </Badge>
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                {padreSeleccionado.codigo} — {padreSeleccionado.nombre}
              </p>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="cta-codigo">Código</Label>
              {padreSeleccionado && !codigoTocado && (
                <span className="text-[11px] text-muted-foreground">
                  Sugerido automáticamente
                </span>
              )}
            </div>
            <Input
              id="cta-codigo"
              name="codigo"
              value={codigo}
              onChange={(e) => {
                setCodigo(e.target.value.replace(/[^\d]/g, ""));
                setCodigoTocado(true);
              }}
              inputMode="numeric"
              autoComplete="off"
              placeholder={
                padreSeleccionado
                  ? `${padreSeleccionado.codigo}01`
                  : "Selecciona primero la cuenta padre"
              }
              className="font-mono"
              required
            />
            <p className="text-[11px] text-muted-foreground">
              Solo dígitos. Debe empezar con el código del padre (
              {padreSeleccionado ? padreSeleccionado.codigo : "…"}) y continuar
              la numeración SCVS. No se podrá modificar después de crear la
              cuenta.
            </p>
          </div>
        </>
      ) : (
        <>
          <input type="hidden" name="id" value={cuenta!.id} />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cta-codigo">Código</Label>
            <div className="relative">
              <Input
                id="cta-codigo"
                value={cuenta!.codigo}
                disabled
                className="pr-9 font-mono"
              />
              <Lock className="pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            </div>
            <p className="text-[11px] text-muted-foreground">
              El código no se puede modificar para no romper referencias en
              otros módulos.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-muted/40 p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <TipoBadge tipo={cuenta!.tipo} />
              <Badge variant="outline">
                {NATURALEZA_LABEL[cuenta!.naturaleza]}
              </Badge>
              <Badge variant="outline">
                {SECCION_CORTA[cuenta!.seccion]}
              </Badge>
              <Badge variant="muted">Nivel {cuenta!.nivel}</Badge>
              <Badge variant="outline">
                {cuenta!.esBase
                  ? planActual === "COMPLETO_SCVS"
                    ? "Catálogo SCVS"
                    : "Cuenta base"
                  : "Cuenta propia"}
              </Badge>
            </div>
            {cuenta!.padreId && (
              <p className="mt-2 text-[11px] text-muted-foreground">
                Padre:{" "}
                {cuentas.find((c) => c.id === cuenta!.padreId)?.codigo ?? "—"} —{" "}
                {cuentas.find((c) => c.id === cuenta!.padreId)?.nombre ?? ""}
              </p>
            )}
          </div>
        </>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="cta-nombre">Nombre de la cuenta</Label>
        <Input
          id="cta-nombre"
          name="nombre"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Ej. Caja general"
          maxLength={220}
          required
        />
      </div>

      <div className="rounded-lg border border-border p-3">
        <label className="flex items-start gap-2.5 text-sm">
          <input
            type="checkbox"
            name="imputable"
            checked={checkedImputable}
            onChange={(e) => setImputable(e.target.checked)}
            disabled={imputableDeshabilitado}
            className="mt-0.5 size-4 shrink-0 rounded border-input accent-[var(--primary)] disabled:opacity-50"
          />
          <span>
            <span className="block text-[13px] font-medium">
              Cuenta de movimiento (imputable)
            </span>
            <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">
              {esEdicion
                ? hijasCount > 0
                  ? "Esta cuenta tiene subcuentas, por lo que es de agrupación y no recibe movimientos directos."
                  : !TIPOS_CONTABLES.includes(cuenta!.tipo)
                    ? "Las cuentas de resultado u orden del catálogo SCVS son informativas y no reciben movimientos."
                    : "Si la desmarcas, solo agrupará subcuentas. No puede estar asignada como cuenta por defecto."
                : !padreEsContable
                  ? "Las cuentas de resultado u orden del catálogo SCVS son informativas y no reciben movimientos."
                  : "Desmárcala si esta cuenta solo agrupará subcuentas. Si la cuenta padre era de movimiento, pasará a agrupación al crear la subcuenta."}
            </span>
          </span>
        </label>
      </div>

      <div className="mt-auto flex items-center justify-end gap-2 border-t border-border pt-4">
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
          disabled={pendiente || (!esEdicion && !padreId)}
        >
          {pendiente ? (
            <Loader2 className="animate-spin" />
          ) : esEdicion ? (
            <Save />
          ) : (
            <Plus />
          )}
          {pendiente
            ? "Guardando…"
            : esEdicion
              ? "Guardar cambios"
              : "Crear cuenta"}
        </Button>
      </div>
    </form>
  );
}

function CuentasPorDefecto({
  empresaId,
  cuentas,
  parametros,
  onCrearSubcuenta,
}: {
  empresaId: number;
  cuentas: CuentaVista[];
  parametros: ParametroVista[];
  onCrearSubcuenta: (codigoPadre: string) => void;
}) {
  const accion = guardarCuentasPorDefectoAction.bind(null, empresaId);
  const [estado, formAction, pendiente] = useActionState(accion, {
    error: undefined,
    ok: undefined,
  } as EstadoCuentasPorDefecto);

  const [valores, setValores] = useState<Record<UsoCuentaValor, string>>(() => {
    const init = {} as Record<UsoCuentaValor, string>;
    for (const def of CUENTAS_POR_DEFECTO) {
      init[def.uso] = String(
        parametros.find((p) => p.uso === def.uso)?.cuentaId ?? "",
      );
    }
    return init;
  });

  const porId = useMemo(() => new Map(cuentas.map((c) => [c.id, c])), [cuentas]);
  const porCodigo = useMemo(
    () => new Map(cuentas.map((c) => [c.codigo, c])),
    [cuentas],
  );

  const elegibles = useMemo(() => {
    const m = new Map<UsoCuentaValor, CuentaVista[]>();
    for (const def of CUENTAS_POR_DEFECTO) {
      m.set(
        def.uso,
        cuentas.filter(
          (c) => c.activa && c.imputable && def.tipos.includes(c.tipo),
        ),
      );
    }
    return m;
  }, [cuentas]);

  const problemas = useMemo(() => {
    const out: { uso: UsoCuentaValor; etiqueta: string; detalle: string }[] =
      [];
    for (const def of CUENTAS_POR_DEFECTO) {
      const p = parametros.find((x) => x.uso === def.uso);
      if (!p) continue;
      const c = porId.get(p.cuentaId);
      if (!c) {
        out.push({
          uso: def.uso,
          etiqueta: def.etiqueta,
          detalle: "la cuenta ya no existe",
        });
      } else if (!c.activa) {
        out.push({
          uso: def.uso,
          etiqueta: def.etiqueta,
          detalle: `${c.codigo} está inactiva`,
        });
      } else if (!c.imputable) {
        out.push({
          uso: def.uso,
          etiqueta: def.etiqueta,
          detalle: `${c.codigo} es de agrupación (no imputable)`,
        });
      } else if (!def.tipos.includes(c.tipo)) {
        out.push({
          uso: def.uso,
          etiqueta: def.etiqueta,
          detalle: `${c.codigo} no es del tipo ${def.tipos
            .map((t) => TIPO_CUENTA_LABEL[t])
            .join("/")}`,
        });
      }
    }
    return out;
  }, [parametros, porId]);

  const configuradas = CUENTAS_POR_DEFECTO.filter((def) => {
    const id = Number(valores[def.uso]);
    return (
      Number.isFinite(id) &&
      (elegibles.get(def.uso) ?? []).some((c) => c.id === id)
    );
  }).length;

  const grupos = useMemo(() => {
    const m = new Map<string, DefinicionCuentaPorDefecto[]>();
    for (const def of CUENTAS_POR_DEFECTO) {
      const arr = m.get(def.grupo) ?? [];
      arr.push(def);
      m.set(def.grupo, arr);
    }
    return [...m.entries()];
  }, []);

  const faltan = CUENTAS_POR_DEFECTO.length - configuradas;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="text-base font-semibold tracking-tight">
            Cuentas por defecto
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Mapeo que usará el generador de asientos automáticos de ventas,
            compras y retenciones (equivalente a los parámetros de cuentas
            contables de Contafácil, adaptado al catálogo SCVS). Solo se listan
            cuentas activas de movimiento del tipo correcto.
          </p>
        </div>
        <Badge variant={faltan === 0 ? "success" : "warning"}>
          {configuradas}/{CUENTAS_POR_DEFECTO.length} configuradas
        </Badge>
      </div>

      <form
        id="form-cuentas-defecto"
        action={formAction}
        className="flex flex-col gap-4"
      >
        <AvisoError error={estado.error} />
        {estado.ok && !estado.error && (
          <div className="flex items-center gap-2 rounded-lg border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] px-3 py-2.5 text-xs text-[var(--success)]">
            <CircleCheck className="size-4 shrink-0" />
            Cuentas por defecto guardadas correctamente.
          </div>
        )}

        {problemas.length > 0 && (
          <div className="flex items-start gap-2 rounded-lg border border-[color-mix(in_oklch,var(--warning)_45%,transparent)] bg-[color-mix(in_oklch,var(--warning)_12%,transparent)] px-3 py-2.5 text-xs text-[oklch(0.45_0.1_70)] dark:text-[var(--warning)]">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
            <div>
              <p className="font-medium">
                Hay asignaciones guardadas que requieren atención:
              </p>
              <ul className="mt-1 list-inside list-disc">
                {problemas.map((p) => (
                  <li key={p.uso}>
                    {p.etiqueta}: {p.detalle}.
                  </li>
                ))}
              </ul>
              <p className="mt-1">
                Elige una cuenta válida para cada caso y guarda los cambios.
              </p>
            </div>
          </div>
        )}

        {grupos.map(([grupo, defs]) => (
          <Card key={grupo}>
            <CardHeader>
              <CardTitle>{grupo}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {defs.map((def) => {
                const actual = valores[def.uso];
                const opciones = elegibles.get(def.uso) ?? [];
                const guardada = parametros.find(
                  (p) => p.uso === def.uso,
                )?.cuentaId;
                const guardadaCuenta = guardada
                  ? porId.get(guardada)
                  : undefined;
                const guardadaInvalida = Boolean(
                  guardada &&
                    guardadaCuenta &&
                    !opciones.some((c) => c.id === guardada),
                );
                const sugerida = def.codigoSugerido
                  ? porCodigo.get(def.codigoSugerido)
                  : undefined;
                const sugeridaValida = Boolean(
                  sugerida && opciones.some((c) => c.id === sugerida.id),
                );
                const padreSugerido = def.codigoPadreSugerido
                  ? porCodigo.get(def.codigoPadreSugerido)
                  : undefined;

                return (
                  <div
                    key={def.uso}
                    className="grid gap-2 border-b border-border pb-4 last:border-0 last:pb-0 sm:grid-cols-[1fr_320px] sm:items-start sm:gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Label
                          htmlFor={`uso-${def.uso}`}
                          className="text-[13px] font-medium"
                        >
                          {def.etiqueta}
                        </Label>
                        {guardadaInvalida && (
                          <Badge variant="warning">Requiere atención</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {def.descripcion}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                        {sugerida && (
                          <span
                            className={cn(
                              "truncate",
                              !sugeridaValida && "text-destructive",
                            )}
                            title={`${sugerida.codigo} — ${sugerida.nombre}`}
                          >
                            Sugerida SCVS:{" "}
                            <span className="font-mono">{sugerida.codigo}</span>{" "}
                            — {recortar(sugerida.nombre, 48)}
                            {!sugeridaValida && " (no disponible)"}
                          </span>
                        )}
                        {sugerida &&
                          sugeridaValida &&
                          actual !== String(sugerida.id) && (
                            <button
                              type="button"
                              onClick={() =>
                                setValores((v) => ({
                                  ...v,
                                  [def.uso]: String(sugerida.id),
                                }))
                              }
                              className="font-medium text-primary hover:underline"
                            >
                              Usar sugerida
                            </button>
                          )}
                        {!def.codigoSugerido &&
                          padreSugerido &&
                          onCrearSubcuenta && (
                            <button
                              type="button"
                              onClick={() =>
                                onCrearSubcuenta(padreSugerido.codigo)
                              }
                              className="font-medium text-primary hover:underline"
                            >
                              Crear subcuenta bajo {padreSugerido.codigo}
                            </button>
                          )}
                      </div>
                    </div>
                    <Select
                      id={`uso-${def.uso}`}
                      name={def.uso}
                      value={actual}
                      onChange={(e) =>
                        setValores((v) => ({
                          ...v,
                          [def.uso]: e.target.value,
                        }))
                      }
                      className="text-xs"
                    >
                      <option value="">— Sin asignar —</option>
                      {guardadaInvalida && guardadaCuenta && (
                        <option value={String(guardadaCuenta.id)}>
                          ⚠ {guardadaCuenta.codigo} —{" "}
                          {recortar(guardadaCuenta.nombre, 44)} (no válida)
                        </option>
                      )}
                      {opciones.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.codigo} — {recortar(c.nombre, 52)}
                        </option>
                      ))}
                    </Select>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
          <p className="text-xs text-muted-foreground">
            {faltan === 0
              ? "Todas las cuentas por defecto están configuradas."
              : `Faltan ${faltan} asignación(es) por configurar.`}
          </p>
          <Button type="submit" disabled={pendiente}>
            {pendiente ? (
              <Loader2 className="animate-spin" />
            ) : (
              <Save />
            )}
            {pendiente ? "Guardando…" : "Guardar cuentas por defecto"}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function PlanCuentasCliente({
  empresaId,
  cuentas,
  parametros,
  tabInicial = "plan",
  planActual = "SIMPLIFICADO",
}: {
  empresaId: number;
  cuentas: CuentaVista[];
  parametros: ParametroVista[];
  tabInicial?: "plan" | "defecto";
  planActual?: "SIMPLIFICADO" | "COMPLETO_SCVS";
}) {
  const [tab, setTab] = useState<"plan" | "defecto">(tabInicial);
  const [q, setQ] = useState("");
  const [tipoFiltro, setTipoFiltro] = useState<TipoCuentaValor | "TODOS">(
    "TODOS",
  );
  const [seccionFiltro, setSeccionFiltro] = useState<SeccionValor | "TODAS">(
    "TODAS",
  );
  const [estadoFiltro, setEstadoFiltro] = useState<
    "TODAS" | "ACTIVAS" | "INACTIVAS"
  >("TODAS");
  const [impFiltro, setImpFiltro] = useState<
    "TODAS" | "IMPUTABLES" | "AGRUPACION"
  >("TODAS");

  const [expandidos, setExpandidos] = useState<Set<number>>(() => {
    const ids = new Set<number>();
    for (const c of cuentas) if (c.padreId !== null) ids.add(c.padreId);
    const inicial = new Set<number>();
    for (const c of cuentas) {
      if (c.padreId === null && ids.has(c.id)) inicial.add(c.id);
    }
    return inicial;
  });

  const [sheet, setSheet] = useState<
    | { tipo: "nueva"; padreId: number | null }
    | { tipo: "editar"; cuentaId: number }
    | null
  >(null);
  const [porEliminar, setPorEliminar] = useState<CuentaVista | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [flash, setFlash] = useState<{
    tipo: "creada" | "editada";
    codigo: string;
  } | null>(null);
  const [destacada, setDestacada] = useState<string | null>(null);
  const desplazada = useRef<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  const porId = useMemo(() => new Map(cuentas.map((c) => [c.id, c])), [cuentas]);

  const hijosPorPadre = useMemo(() => {
    const m = new Map<number | null, CuentaVista[]>();
    for (const c of cuentas) {
      const arr = m.get(c.padreId) ?? [];
      arr.push(c);
      m.set(c.padreId, arr);
    }
    return m;
  }, [cuentas]);

  const raices = useMemo(() => hijosPorPadre.get(null) ?? [], [hijosPorPadre]);

  const stats = useMemo(() => {
    const propias = cuentas.filter((c) => !c.esBase).length;
    return {
      total: cuentas.length,
      base: cuentas.length - propias,
      propias,
      movimiento: cuentas.filter((c) => c.imputable && c.activa).length,
      agrupacion: cuentas.filter((c) => !c.imputable).length,
      inactivas: cuentas.filter((c) => !c.activa).length,
    };
  }, [cuentas]);

  const configuradasDefecto = useMemo(() => {
    return CUENTAS_POR_DEFECTO.filter((def) => {
      const p = parametros.find((x) => x.uso === def.uso);
      if (!p) return false;
      const c = porId.get(p.cuentaId);
      return Boolean(c && c.activa && c.imputable && def.tipos.includes(c.tipo));
    }).length;
  }, [parametros, porId]);

  const qNorm = normalizarTexto(q);
  const filtrosActivos =
    qNorm !== "" ||
    tipoFiltro !== "TODOS" ||
    seccionFiltro !== "TODAS" ||
    estadoFiltro !== "TODAS" ||
    impFiltro !== "TODAS";

  const filtrado = useMemo(() => {
    if (!filtrosActivos) {
      return {
        visibles: null as Set<number> | null,
        autoExpandidos: new Set<number>(),
        totalVisibles: cuentas.length,
        coincidencias: cuentas.length,
      };
    }
    const visibles = new Set<number>();
    const auto = new Set<number>();
    let coincidencias = 0;
    const coincide = (c: CuentaVista) => {
      if (
        qNorm &&
        !normalizarTexto(c.codigo).includes(qNorm) &&
        !normalizarTexto(c.nombre).includes(qNorm)
      ) {
        return false;
      }
      if (tipoFiltro !== "TODOS" && c.tipo !== tipoFiltro) return false;
      if (seccionFiltro !== "TODAS" && c.seccion !== seccionFiltro)
        return false;
      if (estadoFiltro === "ACTIVAS" && !c.activa) return false;
      if (estadoFiltro === "INACTIVAS" && c.activa) return false;
      if (impFiltro === "IMPUTABLES" && !c.imputable) return false;
      if (impFiltro === "AGRUPACION" && c.imputable) return false;
      return true;
    };
    const visitar = (c: CuentaVista): boolean => {
      const self = coincide(c);
      if (self) coincidencias++;
      let hijoCoincide = false;
      for (const h of hijosPorPadre.get(c.id) ?? []) {
        if (visitar(h)) hijoCoincide = true;
      }
      if (self || hijoCoincide) {
        visibles.add(c.id);
        if (hijoCoincide) auto.add(c.id);
        return true;
      }
      return false;
    };
    for (const r of raices) visitar(r);
    return {
      visibles,
      autoExpandidos: auto,
      totalVisibles: visibles.size,
      coincidencias,
    };
  }, [
    filtrosActivos,
    cuentas.length,
    qNorm,
    tipoFiltro,
    seccionFiltro,
    estadoFiltro,
    impFiltro,
    hijosPorPadre,
    raices,
  ]);

  const { visibles, autoExpandidos, totalVisibles, coincidencias } = filtrado;

  const filas = useMemo(() => {
    const out: CuentaVista[] = [];
    const activos = filtrosActivos ? autoExpandidos : expandidos;
    const recorrer = (c: CuentaVista) => {
      if (filtrosActivos && visibles && !visibles.has(c.id)) return;
      out.push(c);
      const hijos = hijosPorPadre.get(c.id) ?? [];
      if (hijos.length === 0 || !activos.has(c.id)) return;
      for (const h of hijos) recorrer(h);
    };
    for (const r of raices) recorrer(r);
    return out;
  }, [
    raices,
    hijosPorPadre,
    filtrosActivos,
    autoExpandidos,
    expandidos,
    visibles,
  ]);

  useEffect(() => {
    if (!destacada) return;
    if (!filtrosActivos) {
      const el = document.getElementById(`cuenta-${destacada}`);
      if (el && desplazada.current !== destacada) {
        desplazada.current = destacada;
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    }
    const t = window.setTimeout(() => setDestacada(null), 5000);
    return () => window.clearTimeout(t);
  }, [destacada, filas, filtrosActivos]);

  function limpiarFiltros() {
    setQ("");
    setTipoFiltro("TODOS");
    setSeccionFiltro("TODAS");
    setEstadoFiltro("TODAS");
    setImpFiltro("TODAS");
  }

  function alternar(id: number) {
    if (filtrosActivos) return;
    setExpandidos((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function expandirTodo() {
    const ids = new Set<number>();
    for (const c of cuentas) {
      if ((hijosPorPadre.get(c.id)?.length ?? 0) > 0) ids.add(c.id);
    }
    setExpandidos(ids);
  }

  function contraerTodo() {
    setExpandidos(new Set());
  }

  function alternarActiva(c: CuentaVista) {
    setErrorAccion(null);
    startTransition(async () => {
      const res = await cambiarEstadoCuentaAction(empresaId, c.id, !c.activa);
      if (res.error) setErrorAccion(res.error);
    });
  }

  function confirmarEliminar() {
    if (!porEliminar) return;
    const objetivo = porEliminar;
    setErrorAccion(null);
    startTransition(async () => {
      const res = await eliminarCuentaAction(empresaId, objetivo.id);
      setPorEliminar(null);
      if (res.error) setErrorAccion(res.error);
    });
  }

  function alCrearExito(e: ExitoCuenta) {
    setFlash({ tipo: e.tipo, codigo: e.codigo });
    setErrorAccion(null);
    setSheet(null);
    setTab("plan");
    limpiarFiltros();
    if (e.padreId !== null) {
      setExpandidos((prev) => {
        const next = new Set(prev);
        let actual: number | null | undefined = e.padreId;
        while (actual != null) {
          next.add(actual);
          actual = porId.get(actual)?.padreId ?? null;
        }
        return next;
      });
    }
    desplazada.current = null;
    setDestacada(e.codigo);
  }

  const cuentaEditada =
    sheet?.tipo === "editar" ? porId.get(sheet.cuentaId) : undefined;

  return (
    <div>
      {flash && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] px-3 py-2.5 text-xs text-[var(--success)]">
          <CircleCheck className="size-4 shrink-0" />
          <span className="flex-1">
            {flash.tipo === "creada"
              ? `Cuenta ${flash.codigo} creada correctamente.`
              : `Cuenta ${flash.codigo} actualizada.`}
          </span>
          <button
            type="button"
            onClick={() => setFlash(null)}
            aria-label="Cerrar aviso"
            className="rounded p-0.5 hover:bg-[color-mix(in_oklch,var(--success)_15%,transparent)]"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {errorAccion && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
          <span className="flex-1">{errorAccion}</span>
          <button
            type="button"
            onClick={() => setErrorAccion(null)}
            aria-label="Cerrar aviso"
            className="rounded p-0.5 hover:bg-destructive/10"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-card p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setTab("plan")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
              tab === "plan"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <FolderTree className="size-3.5" />
            Plan de cuentas
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums",
                tab === "plan" ? "bg-primary-foreground/20" : "bg-muted",
              )}
            >
              {stats.total}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("defecto")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
              tab === "defecto"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <Settings2 className="size-3.5" />
            Cuentas por defecto
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums",
                tab === "defecto" ? "bg-primary-foreground/20" : "bg-muted",
              )}
            >
              {configuradasDefecto}/{CUENTAS_POR_DEFECTO.length}
            </span>
          </button>
        </div>

        {tab === "plan" && (
          <Button
            size="sm"
            onClick={() => setSheet({ tipo: "nueva", padreId: null })}
          >
            <Plus />
            Nueva cuenta
          </Button>
        )}
      </div>

      {tab === "plan" ? (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">Cuentas del plan</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                {stats.total}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {stats.base}{" "}
                {planActual === "COMPLETO_SCVS"
                  ? "del catálogo SCVS completo"
                  : "de la plantilla simplificada"}{" "}
                + {stats.propias} propias
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">
                Cuentas de movimiento
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                {stats.movimiento}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Activas y disponibles para asientos
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">
                Cuentas de agrupación
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                {stats.agrupacion}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Solo suman subcuentas o son informativas
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground">
                Cuentas inactivas
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                {stats.inactivas}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Desactivadas por la empresa
              </p>
            </Card>
          </div>

          <Card className="overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-border p-3 sm:p-4">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full min-w-[220px] flex-1 sm:max-w-xs">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Buscar por código o descripción…"
                    aria-label="Buscar cuentas"
                    className="h-8 pl-8 text-xs"
                  />
                  {q && (
                    <button
                      type="button"
                      onClick={() => setQ("")}
                      aria-label="Limpiar búsqueda"
                      className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
                <Select
                  value={tipoFiltro}
                  onChange={(e) =>
                    setTipoFiltro(e.target.value as TipoCuentaValor | "TODOS")
                  }
                  aria-label="Filtrar por tipo"
                  className="h-8 w-auto min-w-[120px] text-xs"
                >
                  <option value="TODOS">Todos los tipos</option>
                  {TIPOS_CUENTA.map((t) => (
                    <option key={t} value={t}>
                      {TIPO_CUENTA_LABEL[t]}
                    </option>
                  ))}
                </Select>
                <Select
                  value={seccionFiltro}
                  onChange={(e) =>
                    setSeccionFiltro(e.target.value as SeccionValor | "TODAS")
                  }
                  aria-label="Filtrar por sección"
                  className="h-8 w-auto min-w-[140px] text-xs"
                >
                  <option value="TODAS">Todas las secciones</option>
                  {SECCIONES.map((s) => (
                    <option key={s} value={s}>
                      {SECCION_CORTA[s]}
                    </option>
                  ))}
                </Select>
                <Select
                  value={estadoFiltro}
                  onChange={(e) =>
                    setEstadoFiltro(
                      e.target.value as "TODAS" | "ACTIVAS" | "INACTIVAS",
                    )
                  }
                  aria-label="Filtrar por estado"
                  className="h-8 w-auto min-w-[130px] text-xs"
                >
                  <option value="TODAS">Activas e inactivas</option>
                  <option value="ACTIVAS">Solo activas</option>
                  <option value="INACTIVAS">Solo inactivas</option>
                </Select>
                <Select
                  value={impFiltro}
                  onChange={(e) =>
                    setImpFiltro(
                      e.target.value as "TODAS" | "IMPUTABLES" | "AGRUPACION",
                    )
                  }
                  aria-label="Filtrar por imputabilidad"
                  className="h-8 w-auto min-w-[160px] text-xs"
                >
                  <option value="TODAS">Movimiento y agrupación</option>
                  <option value="IMPUTABLES">Solo movimiento</option>
                  <option value="AGRUPACION">Solo agrupación</option>
                </Select>
                {filtrosActivos && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={limpiarFiltros}
                  >
                    <RotateCcw />
                    Limpiar
                  </Button>
                )}
                <div className="ml-auto flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={expandirTodo}
                    disabled={filtrosActivos}
                    title={
                      filtrosActivos
                        ? "Disponible cuando no hay filtros activos"
                        : "Expandir todas las cuentas"
                    }
                  >
                    <ChevronsUpDown />
                    Expandir
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={contraerTodo}
                    disabled={filtrosActivos}
                    title={
                      filtrosActivos
                        ? "Disponible cuando no hay filtros activos"
                        : "Contraer todas las cuentas"
                    }
                  >
                    <ChevronsDownUp />
                    Contraer
                  </Button>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span>
                  {filtrosActivos
                    ? coincidencias === totalVisibles
                      ? `${coincidencias} cuenta(s) coinciden con los filtros`
                      : `${coincidencias} coincidencia(s) · ${totalVisibles} filas visibles con sus agrupaciones`
                    : `${filas.length} de ${cuentas.length} cuentas visibles`}
                </span>
                <span className="flex items-center gap-1.5">
                  <Info className="size-3.5 shrink-0" />
                  Las cuentas de movimiento reciben asientos; las de agrupación
                  solo suman subcuentas.
                </span>
              </div>
            </div>

            {filas.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
                <div className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
                  <Search className="size-5" />
                </div>
                <p className="text-sm font-medium">Sin resultados</p>
                <p className="text-xs text-muted-foreground">
                  Ninguna cuenta coincide con los filtros seleccionados.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={limpiarFiltros}
                >
                  <RotateCcw />
                  Limpiar filtros
                </Button>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-3">Código</TableHead>
                    <TableHead>Cuenta</TableHead>
                    <TableHead>Tipo / naturaleza</TableHead>
                    <TableHead>Imputable</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="pr-4 text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filas.map((c) => {
                    const hijos = hijosPorPadre.get(c.id) ?? [];
                    const tieneHijos = hijos.length > 0;
                    const abierta = filtrosActivos
                      ? autoExpandidos.has(c.id)
                      : expandidos.has(c.id);
                    const resaltada = destacada === c.codigo;
                    const usosTexto =
                      c.usos.length > 0
                        ? c.usos
                            .map(
                              (u) =>
                                definicionCuentaPorDefecto(u)?.etiqueta ?? u,
                            )
                            .join(", ")
                        : null;
                    return (
                      <TableRow
                        key={c.id}
                        id={`cuenta-${c.codigo}`}
                        className={cn(
                          resaltada &&
                            "bg-[color-mix(in_oklch,var(--primary)_8%,transparent)] hover:bg-[color-mix(in_oklch,var(--primary)_10%,transparent)]",
                          !c.activa && "opacity-60",
                        )}
                      >
                        <TableCell
                          className="font-mono text-xs whitespace-nowrap"
                          style={{
                            paddingLeft: 12 + (c.nivel - 1) * 14,
                          }}
                        >
                          <div className="flex items-center gap-1">
                            {tieneHijos ? (
                              filtrosActivos ? (
                                <span className="grid size-5 shrink-0 place-items-center text-muted-foreground">
                                  <ChevronDown className="size-3.5" />
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => alternar(c.id)}
                                  aria-label={
                                    abierta
                                      ? `Contraer ${c.codigo}`
                                      : `Expandir ${c.codigo}`
                                  }
                                  aria-expanded={abierta}
                                  className="grid size-5 shrink-0 place-items-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                                >
                                  <ChevronRight
                                    className={cn(
                                      "size-3.5 transition-transform",
                                      abierta && "rotate-90",
                                    )}
                                  />
                                </button>
                              )
                            ) : (
                              <span className="size-5 shrink-0" />
                            )}
                            <span
                              className={cn(
                                "font-medium",
                                !c.activa &&
                                  "line-through decoration-muted-foreground/50",
                              )}
                            >
                              {c.codigo}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="max-w-[420px] min-w-[220px]">
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "truncate text-[13px]",
                                c.imputable
                                  ? "font-medium"
                                  : "text-muted-foreground",
                              )}
                              title={c.nombre}
                            >
                              {c.nombre}
                            </span>
                            {!c.esBase && (
                              <Badge variant="outline" className="shrink-0">
                                Propia
                              </Badge>
                            )}
                            {usosTexto && (
                              <Badge
                                variant="default"
                                className="hidden shrink-0 xl:inline-flex"
                                title={`Cuenta por defecto: ${usosTexto}`}
                              >
                                <Settings2 className="size-3" />
                                Por defecto
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="flex flex-col gap-1">
                            <TipoBadge tipo={c.tipo} />
                            <span className="text-[11px] text-muted-foreground">
                              {NATURALEZA_LABEL[c.naturaleza]}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge variant={c.imputable ? "success" : "muted"}>
                            {c.imputable ? "Sí" : "No"}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge variant={c.activa ? "success" : "muted"}>
                            {c.activa ? "Activa" : "Inactiva"}
                          </Badge>
                        </TableCell>
                        <TableCell className="pr-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-0.5">
                            <button
                              type="button"
                              title={
                                c.activa
                                  ? "Agregar subcuenta"
                                  : "Activa la cuenta para agregar subcuentas"
                              }
                              aria-label={`Agregar subcuenta a ${c.codigo}`}
                              disabled={!c.activa || pendiente}
                              onClick={() =>
                                setSheet({ tipo: "nueva", padreId: c.id })
                              }
                              className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-35"
                            >
                              <CirclePlus className="size-4" />
                            </button>
                            <button
                              type="button"
                              title="Editar cuenta"
                              aria-label={`Editar ${c.codigo}`}
                              disabled={pendiente}
                              onClick={() =>
                                setSheet({ tipo: "editar", cuentaId: c.id })
                              }
                              className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-35"
                            >
                              <Pencil className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              title={
                                c.activa
                                  ? "Desactivar cuenta"
                                  : "Activar cuenta"
                              }
                              aria-label={`${c.activa ? "Desactivar" : "Activar"} ${c.codigo}`}
                              disabled={pendiente}
                              onClick={() => alternarActiva(c)}
                              className={cn(
                                "grid size-8 place-items-center rounded-lg hover:bg-accent disabled:opacity-35",
                                c.activa
                                  ? "text-muted-foreground hover:text-foreground"
                                  : "text-[var(--success)]",
                              )}
                            >
                              {c.activa ? (
                                <PowerOff className="size-3.5" />
                              ) : (
                                <Power className="size-3.5" />
                              )}
                            </button>
                            {!c.esBase ? (
                              <button
                                type="button"
                                title={
                                  hijos.length > 0
                                    ? "No se puede eliminar: tiene subcuentas"
                                    : usosTexto
                                      ? `No se puede eliminar: es cuenta por defecto (${usosTexto})`
                                      : "Eliminar cuenta"
                                }
                                aria-label={`Eliminar ${c.codigo}`}
                                disabled={
                                  pendiente ||
                                  hijos.length > 0 ||
                                  c.usos.length > 0
                                }
                                onClick={() => setPorEliminar(c)}
                                className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:pointer-events-none disabled:opacity-35"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            ) : (
                              <span
                                className="inline-block size-8"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </Card>

          <p className="mt-3 text-[11px] text-muted-foreground">
            Plan basado en el catálogo de la Superintendencia de Compañías,
            Valores y Seguros (SCVS, NIIF), en su plantilla simplificada o
            completa. Las cuentas base no se eliminan, pero pueden desactivarse;
            las subcuentas propias sí se pueden crear, editar y eliminar.
          </p>
        </>
      ) : (
        <CuentasPorDefecto
          empresaId={empresaId}
          cuentas={cuentas}
          parametros={parametros}
          onCrearSubcuenta={(codigoPadre) => {
            const padre = cuentas.find((c) => c.codigo === codigoPadre);
            if (padre) setSheet({ tipo: "nueva", padreId: padre.id });
          }}
        />
      )}

      {sheet?.tipo === "nueva" && (
        <Sheet
          titulo="Nueva cuenta"
          descripcion="Subcuenta propia bajo una cuenta del plan"
          onCerrar={() => setSheet(null)}
        >
          <FormCuenta
            key={`nueva-${sheet.padreId ?? "sin"}`}
            empresaId={empresaId}
            cuentas={cuentas}
            padreInicial={sheet.padreId}
            planActual={planActual}
            onExito={alCrearExito}
            onCerrar={() => setSheet(null)}
          />
        </Sheet>
      )}

      {sheet?.tipo === "editar" && cuentaEditada && (
        <Sheet
          titulo="Editar cuenta"
          descripcion={`${cuentaEditada.codigo} · ${cuentaEditada.nombre}`}
          onCerrar={() => setSheet(null)}
        >
          <FormCuenta
            key={`editar-${cuentaEditada.id}`}
            empresaId={empresaId}
            cuentas={cuentas}
            cuenta={cuentaEditada}
            planActual={planActual}
            onExito={alCrearExito}
            onCerrar={() => setSheet(null)}
          />
        </Sheet>
      )}

      {porEliminar && (
        <div
          className="fixed inset-0 z-50 grid place-items-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Eliminar cuenta"
        >
          <button
            type="button"
            aria-label="Cerrar"
            onClick={() => !pendiente && setPorEliminar(null)}
            className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
          />
          <div className="relative w-full max-w-sm rounded-xl border border-border bg-card p-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-destructive/10 text-destructive">
                <Trash2 className="size-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold">
                  ¿Eliminar la cuenta {porEliminar.codigo}?
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {porEliminar.nombre}. Esta acción no se puede deshacer.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPorEliminar(null)}
                disabled={pendiente}
              >
                Cancelar
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={confirmarEliminar}
                disabled={pendiente}
              >
                {pendiente ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Trash2 />
                )}
                Eliminar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
