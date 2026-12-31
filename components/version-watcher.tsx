"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Sparkles, X } from "lucide-react";

type NuevaVersion = {
  version: string;
  build: string;
};

/**
 * Consulta periódicamente `/api/version` y muestra un aviso cuando el servidor
 * ya está sirviendo un build distinto al que tiene cargado el navegador.
 */
export function VersionWatcher({
  version,
  build,
}: {
  version: string;
  build: string;
}) {
  const [nueva, setNueva] = useState<NuevaVersion | null>(null);
  const [cerrado, setCerrado] = useState(false);

  useEffect(() => {
    if (!build || build === "dev") return;
    let activo = true;

    async function comprobar() {
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as Partial<NuevaVersion>;
        if (
          activo &&
          typeof data.build === "string" &&
          data.build !== build
        ) {
          setNueva({
            version: data.version || version,
            build: data.build,
          });
        }
      } catch {
        // sin conexión momentánea: se reintenta en el siguiente ciclo
      }
    }

    const intervalo = window.setInterval(comprobar, 30_000);
    const primera = window.setTimeout(comprobar, 2_500);
    const alVolver = () => {
      if (document.visibilityState === "visible") void comprobar();
    };
    const alEnfocar = () => {
      void comprobar();
    };
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", alEnfocar);

    return () => {
      activo = false;
      window.clearInterval(intervalo);
      window.clearTimeout(primera);
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", alEnfocar);
    };
  }, [build, version]);

  if (!nueva || cerrado) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="glass-strong fixed bottom-4 left-4 right-4 z-[120] flex max-w-md items-start gap-3 rounded-2xl p-4 text-left shadow-2xl sm:left-auto sm:right-5 sm:w-[390px]"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
        <Sparkles className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold tracking-tight">
          Nueva versión disponible
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
          Hay una actualización lista (v{nueva.version}). Actualiza para
          continuar con la última versión.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            <RefreshCw className="size-3.5" />
            Actualizar ahora
          </button>
          <button
            type="button"
            onClick={() => setCerrado(true)}
            className="inline-flex h-8 items-center rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            Después
          </button>
        </div>
      </div>
      <button
        type="button"
        aria-label="Cerrar aviso de nueva versión"
        onClick={() => setCerrado(true)}
        className="grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
