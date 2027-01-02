"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/format";

export type OpcionMes = { valor: string; etiqueta: string };

function claveMes(anio: number, mes: number) {
  return `${anio}-${String(mes + 1).padStart(2, "0")}`;
}

export function FiltroMesDashboard({
  anio,
  mes,
  opciones,
  esMesActual,
}: {
  anio: number;
  mes: number;
  opciones: OpcionMes[];
  esMesActual: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pendiente, startTransition] = useTransition();

  const actual = claveMes(anio, mes);
  const anterior = new Date(anio, mes - 1, 1);
  const siguiente = new Date(anio, mes + 1, 1);
  const claveAnterior = claveMes(anterior.getFullYear(), anterior.getMonth());
  const claveSiguiente = claveMes(siguiente.getFullYear(), siguiente.getMonth());
  const claveActual = opciones[opciones.length - 1]?.valor ?? actual;

  function irA(valor: string) {
    startTransition(() => {
      router.replace(`${pathname}?mes=${valor}`, { scroll: false });
    });
  }

  const conOpcionActual = opciones.some((o) => o.valor === actual)
    ? opciones
    : [...opciones, { valor: actual, etiqueta: actual }];

  return (
    <div
      className={cn(
        "inline-flex flex-wrap items-center gap-0.5 rounded-xl border border-border bg-card/90 p-1 shadow-sm transition-opacity",
        pendiente && "opacity-60",
      )}
    >
      <button
        type="button"
        onClick={() => irA(claveAnterior)}
        aria-label="Mes anterior"
        title="Mes anterior"
        className="grid size-7 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
      >
        <ChevronLeft className="size-3.5" />
      </button>

      <div className="relative">
        <CalendarDays className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-primary" />
        <select
          value={actual}
          onChange={(e) => irA(e.target.value)}
          aria-label="Seleccionar mes del dashboard"
          className="h-7 cursor-pointer appearance-none rounded-lg bg-primary/5 pr-6 pl-7 text-[11px] font-semibold text-foreground outline-none transition-colors hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring/30"
        >
          {[...conOpcionActual].reverse().map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.etiqueta}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-1.5 size-3 -translate-y-1/2 text-muted-foreground" />
      </div>

      <button
        type="button"
        onClick={() => irA(claveSiguiente)}
        disabled={esMesActual}
        aria-label="Mes siguiente"
        title="Mes siguiente"
        className="grid size-7 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-muted-foreground"
      >
        <ChevronRight className="size-3.5" />
      </button>

      <button
        type="button"
        onClick={() => irA(claveActual)}
        disabled={esMesActual}
        className="inline-flex h-7 items-center gap-1 rounded-lg bg-primary px-2 text-[11px] font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-primary/40 disabled:shadow-none"
      >
        <CalendarDays className="size-3" />
        Mes en curso
      </button>
    </div>
  );
}
