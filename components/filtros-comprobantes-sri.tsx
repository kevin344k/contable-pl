"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import {
  ESTADOS_SRI,
  FASES_COMPROBANTE,
  TIPOS_COMPROBANTE_SRI,
  estadoSriLabel,
  faseComprobanteLabel,
  tipoComprobanteSriLabel,
} from "@/lib/comprobantes-sri";
import { cn } from "@/lib/format";

const SELECT_CLASS =
  "h-8 rounded-lg border border-input bg-card px-2 text-xs shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";

/** Filtros de la bandeja SRI con envío automático al cambiar cada campo. */
export function FiltrosComprobantesSri({
  vista,
  q: qInicial,
  tipo: tipoInicial,
  estado: estadoInicial,
  fase: faseInicial,
}: {
  vista: string;
  q: string;
  tipo: string;
  estado: string;
  fase: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pendiente, startTransition] = useTransition();

  const [q, setQ] = useState(qInicial);
  const [tipo, setTipo] = useState(tipoInicial);
  const [estado, setEstado] = useState(estadoInicial);
  const [fase, setFase] = useState(faseInicial);

  const hayFiltros = Boolean(q.trim() || tipo || estado || fase);

  function navegar(cambios: {
    q?: string;
    tipo?: string;
    estado?: string;
    fase?: string;
  }) {
    const siguiente = {
      q: q.trim(),
      tipo,
      estado,
      fase,
      ...cambios,
    };
    const params = new URLSearchParams();
    params.set("vista", vista);
    if (siguiente.q) params.set("q", siguiente.q);
    if (siguiente.tipo) params.set("tipo", siguiente.tipo);
    if (siguiente.estado) params.set("estado", siguiente.estado);
    if (siguiente.fase) params.set("fase", siguiente.fase);
    startTransition(() => {
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    });
  }

  function limpiar() {
    setQ("");
    setTipo("");
    setEstado("");
    setFase("");
    startTransition(() => {
      router.replace(`${pathname}?vista=${vista}`, { scroll: false });
    });
  }

  useEffect(() => {
    const valor = q.trim();
    if (valor === qInicial.trim()) return;
    const timer = setTimeout(() => {
      const params = new URLSearchParams();
      params.set("vista", vista);
      if (valor) params.set("q", valor);
      if (tipo) params.set("tipo", tipo);
      if (estado) params.set("estado", estado);
      if (fase) params.set("fase", fase);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    }, 400);
    return () => clearTimeout(timer);
  }, [q, qInicial, tipo, estado, fase, vista, pathname, router]);

  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 flex-wrap items-center gap-1.5 transition-opacity",
        pendiente && "opacity-60",
      )}
    >
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <input
          name="q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") navegar({ q: e.currentTarget.value.trim() });
          }}
          placeholder="Número, RUC, razón social o clave…"
          aria-label="Buscar comprobantes"
          className="h-8 w-44 rounded-lg border border-input bg-card pr-2 pl-7 text-xs shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
        />
      </div>

      <select
        name="tipo"
        value={tipo}
        onChange={(e) => {
          const valor = e.target.value;
          setTipo(valor);
          navegar({ tipo: valor });
        }}
        aria-label="Filtrar por tipo de comprobante"
        className={SELECT_CLASS}
      >
        <option value="">Todos los tipos</option>
        {TIPOS_COMPROBANTE_SRI.map((t) => (
          <option key={t} value={t}>
            {tipoComprobanteSriLabel(t)}
          </option>
        ))}
      </select>

      <select
        name="estado"
        value={estado}
        onChange={(e) => {
          const valor = e.target.value;
          setEstado(valor);
          navegar({ estado: valor });
        }}
        aria-label="Filtrar por estado SRI"
        className={SELECT_CLASS}
      >
        <option value="">Todos los estados SRI</option>
        {ESTADOS_SRI.map((e) => (
          <option key={e} value={e}>
            {estadoSriLabel(e)}
          </option>
        ))}
      </select>

      <select
        name="fase"
        value={fase}
        onChange={(e) => {
          const valor = e.target.value;
          setFase(valor);
          navegar({ fase: valor });
        }}
        aria-label="Filtrar por fase"
        className={SELECT_CLASS}
      >
        <option value="">Todas las fases</option>
        {FASES_COMPROBANTE.map((f) => (
          <option key={f} value={f}>
            {faseComprobanteLabel(f)}
          </option>
        ))}
      </select>

      {hayFiltros && (
        <button
          type="button"
          onClick={limpiar}
          className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground hover:text-foreground"
        >
          <X className="size-3" />
          Limpiar
        </button>
      )}
    </div>
  );
}
