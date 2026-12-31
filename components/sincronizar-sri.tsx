"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CheckCircle2,
  DownloadCloud,
  ExternalLink,
  FileUp,
  Loader2,
  RefreshCw,
  Square,
  TriangleAlert,
  X,
} from "lucide-react";
import { sincronizarEmitidosDiaAction } from "@/app/actions/sri-emitidos";
import {
  TIPOS_EMITIDOS_SRI,
  type TipoEmitidoSriValor,
} from "@/lib/comprobantes-sri";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const SRI_PORTAL_URL =
  "https://srienlinea.sri.gob.ec/comprobantes-electronicos-internet/pages/consultas/recibidos/comprobantesRecibidos.jsf?pathMPT=Facturacion";

function hoyEcuadorIso() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guayaquil",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function sumarDiasIso(iso: string, dias: number) {
  const [anio, mes, dia] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(anio, mes - 1, dia + dias));
  return d.toISOString().slice(0, 10);
}

function listarDias(desde: string, hasta: string) {
  const dias: string[] = [];
  let actual = desde;
  while (actual <= hasta && dias.length < 400) {
    dias.push(actual);
    actual = sumarDiasIso(actual, 1);
  }
  return dias;
}

type Progreso = {
  hecho: number;
  total: number;
  fecha: string;
  importados: number;
  omitidos: number;
  errores: string[];
};

type Resultado = {
  ok: boolean;
  importados: number;
  omitidos: number;
  errores: string[];
  error?: string;
  detenido?: boolean;
};

export function SincronizarSriButton({
  empresaId,
  tieneCredenciales,
}: {
  empresaId: number;
  tieneCredenciales: boolean;
}) {
  const [ayer] = useState(() => sumarDiasIso(hoyEcuadorIso(), -1));
  const [abierto, setAbierto] = useState(false);
  const [desde, setDesde] = useState(ayer);
  const [hasta, setHasta] = useState(ayer);
  const [tipo, setTipo] = useState<TipoEmitidoSriValor>("1");
  const [corriendo, setCorriendo] = useState(false);
  const [deteniendo, setDeteniendo] = useState(false);
  const [progreso, setProgreso] = useState<Progreso | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const detenerRef = useRef(false);

  useEffect(() => {
    if (!abierto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !corriendo) setAbierto(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [abierto, corriendo]);

  const cerrar = () => {
    if (corriendo) return;
    setAbierto(false);
  };

  const abrir = () => {
    setAbierto(true);
    setResultado(null);
    setProgreso(null);
  };

  const detener = () => {
    detenerRef.current = true;
    setDeteniendo(true);
  };

  const iniciar = async () => {
    setResultado(null);
    setDeteniendo(false);
    if (!desde || !hasta) {
      setResultado({
        ok: false,
        importados: 0,
        omitidos: 0,
        errores: [],
        error: "Selecciona la fecha inicial y la fecha final.",
      });
      return;
    }
    if (desde > hasta) {
      setResultado({
        ok: false,
        importados: 0,
        omitidos: 0,
        errores: [],
        error: "La fecha inicial no puede ser mayor que la fecha final.",
      });
      return;
    }
    const hastaEfectivo = hasta > ayer ? ayer : hasta;
    if (hastaEfectivo < desde) {
      setResultado({
        ok: false,
        importados: 0,
        omitidos: 0,
        errores: [],
        error:
          "El SRI muestra los comprobantes emitidos hasta ayer. Elige un rango que incluya una fecha hasta ayer.",
      });
      return;
    }
    const dias = listarDias(desde, hastaEfectivo);
    if (dias.length === 0) {
      setResultado({
        ok: false,
        importados: 0,
        omitidos: 0,
        errores: [],
        error: "No hay días para consultar en ese rango.",
      });
      return;
    }
    if (dias.length >= 400) {
      setResultado({
        ok: false,
        importados: 0,
        omitidos: 0,
        errores: [],
        error: "El rango es demasiado amplio. Divide la descarga en períodos más cortos.",
      });
      return;
    }

    detenerRef.current = false;
    setCorriendo(true);
    setProgreso({
      hecho: 0,
      total: dias.length,
      fecha: dias[0],
      importados: 0,
      omitidos: 0,
      errores: [],
    });

    let importados = 0;
    let omitidos = 0;
    const errores: string[] = [];

    try {
      for (let i = 0; i < dias.length; i += 1) {
        if (detenerRef.current) break;
        const fecha = dias[i];
        setProgreso({
          hecho: i,
          total: dias.length,
          fecha,
          importados,
          omitidos,
          errores: errores.slice(-10),
        });

        const res = await sincronizarEmitidosDiaAction(empresaId, fecha, tipo);
        if (!res.ok) {
          setResultado({
            ok: false,
            importados,
            omitidos,
            errores: [...errores],
            error: `${fecha}: ${res.error ?? "No se pudo sincronizar."}`,
          });
          return;
        }
        importados += res.importados;
        omitidos += res.omitidos;
        for (const error of res.errores) {
          errores.push(`${fecha}: ${error}`);
        }
        setProgreso({
          hecho: i + 1,
          total: dias.length,
          fecha,
          importados,
          omitidos,
          errores: errores.slice(-10),
        });
      }
      setResultado({
        ok: true,
        importados,
        omitidos,
        errores,
        detenido: detenerRef.current,
      });
    } catch {
      setResultado({
        ok: false,
        importados,
        omitidos,
        errores,
        error:
          "No se pudo conectar con el SRI para descargar los comprobantes. Intenta nuevamente en unos minutos.",
      });
    } finally {
      setCorriendo(false);
      setProgreso(null);
    }
  };

  return (
    <>
      <Button type="button" size="sm" onClick={abrir}>
        <RefreshCw />
        Sincronizar con SRI
      </Button>

      {abierto && (
        <div
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sincronizar-sri-titulo"
        >
          <button
            type="button"
            aria-label="Cerrar"
            onClick={cerrar}
            className="absolute inset-0 bg-black/45 backdrop-blur-[1px]"
          />
          <div className="relative my-4 flex max-h-[calc(100vh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div className="flex items-start gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <DownloadCloud className="size-4" />
                </span>
                <div>
                  <h2
                    id="sincronizar-sri-titulo"
                    className="text-base font-semibold tracking-tight"
                  >
                    Traer comprobantes del SRI
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Comprobantes electrónicos emitidos, día por día y sin
                    descargar uno por uno
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={cerrar}
                disabled={corriendo}
                aria-label="Cerrar"
                className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex flex-col gap-4 overflow-y-auto px-5 py-4 text-sm">
              {!tieneCredenciales && (
                <>
                  <div className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/8 px-3 py-2.5 text-xs leading-relaxed">
                    <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    <span>
                      Primero guarda las credenciales de SRI en Línea de esta
                      empresa en{" "}
                      <Link
                        href={`/empresa/${empresaId}/firma-electronica#credenciales-sri`}
                        className="font-medium text-primary underline-offset-2 hover:underline"
                        onClick={cerrar}
                      >
                        Firma y acceso SRI → Credenciales de SRI en Línea
                      </Link>
                      .
                    </span>
                  </div>
                  <div className="flex justify-end">
                    <Button type="button" variant="outline" onClick={cerrar}>
                      Cerrar
                    </Button>
                  </div>
                </>
              )}

              {tieneCredenciales && (
                <>
                  <div className="rounded-lg border border-border bg-muted/40 px-3 py-3 text-xs leading-relaxed text-muted-foreground">
                    <p className="font-medium text-foreground">
                      Facturas y comprobantes emitidos
                    </p>
                    <p className="mt-1">
                      El SRI permite consultar los comprobantes{" "}
                      <strong>emitidos</strong> día por día, hasta ayer. Aquí se
                      recorren automáticamente todos los días del rango, se leen
                      todas las páginas y se descarga el <strong>XML</strong> de
                      cada comprobante nuevo para dejarlo en la bandeja de
                      Comprobantes SRI. Los que ya existen se omiten.
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1.2fr]">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="sri-emitidos-desde">Desde</Label>
                      <Input
                        id="sri-emitidos-desde"
                        type="date"
                        value={desde}
                        max={ayer}
                        disabled={corriendo}
                        onChange={(e) => setDesde(e.target.value)}
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="sri-emitidos-hasta">Hasta</Label>
                      <Input
                        id="sri-emitidos-hasta"
                        type="date"
                        value={hasta}
                        max={ayer}
                        disabled={corriendo}
                        onChange={(e) => setHasta(e.target.value)}
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="sri-emitidos-tipo">Tipo de comprobante</Label>
                      <select
                        id="sri-emitidos-tipo"
                        value={tipo}
                        disabled={corriendo}
                        onChange={(e) =>
                          setTipo(e.target.value as TipoEmitidoSriValor)
                        }
                        className="h-9 rounded-lg border border-input bg-card px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-60"
                      >
                        {TIPOS_EMITIDOS_SRI.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                        <option value="todos">Todos los tipos</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <CalendarDays className="size-3.5" />
                    Hasta ayer ({ayer}). El día de hoy el SRI recién lo muestra
                    mañana.
                  </div>

                  {progreso && (
                    <div
                      role="status"
                      className="rounded-lg border border-border bg-muted/40 px-3 py-3 text-xs"
                    >
                      <div className="flex items-center gap-2 font-medium">
                        <Loader2 className="size-3.5 animate-spin text-primary" />
                        {deteniendo
                          ? "Deteniendo después de este día…"
                          : "Descargando comprobantes emitidos…"}
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{
                            width: `${progreso.total > 0 ? Math.round((progreso.hecho / progreso.total) * 100) : 0}%`,
                          }}
                        />
                      </div>
                      <p className="mt-1.5 text-muted-foreground">
                        Día {Math.min(progreso.hecho + 1, progreso.total)} de{" "}
                        {progreso.total} · {progreso.fecha} ·{" "}
                        <strong className="text-foreground">
                          {progreso.importados}
                        </strong>{" "}
                        importados · {progreso.omitidos} omitidos
                      </p>
                      {progreso.errores.length > 0 && (
                        <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-[11px] text-destructive">
                          {progreso.errores.map((e, i) => (
                            <li key={i} className="break-words">
                              {e}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {resultado?.error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
                    >
                      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                      <span className="flex-1">{resultado.error}</span>
                    </div>
                  )}

                  {resultado?.ok && (
                    <div
                      role="status"
                      className="rounded-lg border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] px-3 py-2.5 text-xs text-foreground"
                    >
                      <p className="flex items-center gap-1.5 font-medium">
                        <CheckCircle2 className="size-3.5 text-[var(--success)]" />
                        {resultado.detenido
                          ? "Sincronización detenida"
                          : "Sincronización completada"}
                        : {resultado.importados} comprobante
                        {resultado.importados === 1 ? "" : "s"} importado
                        {resultado.importados === 1 ? "" : "s"} ·{" "}
                        {resultado.omitidos} omitido
                        {resultado.omitidos === 1 ? "" : "s"} (ya existían)
                      </p>
                      {resultado.importados === 0 &&
                        resultado.omitidos === 0 && (
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            El SRI no devolvió comprobantes de ese tipo en los
                            días consultados.
                          </p>
                        )}
                    </div>
                  )}

                  {resultado && resultado.errores.length > 0 && (
                    <div className="rounded-lg border border-warning/40 bg-warning/8 px-3 py-2.5 text-xs">
                      <p className="flex items-center gap-1.5 font-medium">
                        <TriangleAlert className="size-3.5 text-[var(--warning,oklch(0.65_0.16_70))]" />
                        {resultado.errores.length} aviso
                        {resultado.errores.length === 1 ? "" : "s"} durante la
                        descarga
                      </p>
                      <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-[11px] text-muted-foreground">
                        {resultado.errores.slice(0, 20).map((e, i) => (
                          <li key={i} className="break-words">
                            {e}
                          </li>
                        ))}
                        {resultado.errores.length > 20 && (
                          <li>… y {resultado.errores.length - 20} más.</li>
                        )}
                      </ul>
                    </div>
                  )}

                  <div className="flex flex-wrap justify-end gap-2">
                    {corriendo ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={detener}
                        disabled={deteniendo}
                      >
                        <Square />
                        Detener
                      </Button>
                    ) : (
                      <>
                        {resultado?.ok && resultado.importados > 0 && (
                          <Link
                            href={`/empresa/${empresaId}/comprobantes-sri?vista=emitidos`}
                            className={buttonVariants({
                              variant: "outline",
                              size: "sm",
                            })}
                            onClick={cerrar}
                          >
                            Ver emitidos en la bandeja
                          </Link>
                        )}
                        <Button type="button" size="sm" onClick={iniciar}>
                          <DownloadCloud />
                          Traer emitidos
                        </Button>
                      </>
                    )}
                  </div>

                  <details className="rounded-lg border border-border bg-muted/20 px-3 py-2.5 text-xs text-muted-foreground">
                    <summary className="cursor-pointer select-none font-medium text-foreground">
                      ¿Y los comprobantes recibidos?
                    </summary>
                    <p className="mt-2 leading-relaxed">
                      El portal del SRI pide un captcha invisible para listar
                      los comprobantes recibidos, por eso no se pueden traer
                      automáticamente desde el servidor. Descarga el reporte{" "}
                      <strong>TXT/XML</strong> de recibidos en SRI en Línea y
                      súbelo aquí:
                    </p>
                    <ol className="mt-2 flex list-decimal flex-col gap-1.5 pl-4">
                      <li>
                        Abre SRI en Línea y entra a{" "}
                        <strong>
                          Facturación Electrónica → Comprobantes electrónicos
                          recibidos
                        </strong>
                        .
                      </li>
                      <li>
                        Elige el período y el tipo de comprobante, completa la
                        consulta y descarga el <strong>reporte TXT</strong> o
                        los <strong>XML</strong>.
                      </li>
                      <li>
                        Vuelve aquí y súbelos en{" "}
                        <strong>Cargar comprobantes del SRI</strong>.
                      </li>
                    </ol>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link
                        href={`/empresa/${empresaId}/firma-electronica#cargar-xml`}
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                        })}
                        onClick={cerrar}
                      >
                        <FileUp />
                        Cargar XML/CSV
                      </Link>
                      <a
                        href={SRI_PORTAL_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants({
                          variant: "default",
                          size: "sm",
                        })}
                      >
                        <ExternalLink />
                        Abrir SRI en Línea
                      </a>
                    </div>
                  </details>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
