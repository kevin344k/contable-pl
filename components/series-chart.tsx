"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { money } from "@/lib/format";

type Series = {
  meses: string[];
  rangoLabel?: string;
  ventasActual: number[];
  ventasAnterior: number[];
  comprasActual: number[];
  comprasAnterior: number[];
};

const COLOR_VENTAS = "var(--primary)";
const COLOR_COMPRAS = "oklch(0.75 0.14 70)";

function compacto(n: number) {
  if (n >= 1000) return `$${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return `$${Math.round(n)}`;
}

export function SeriesChart({ series }: { series: Series }) {
  const W = 820;
  const H = 245;
  const padL = 52;
  const padR = 12;
  const padT = 14;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const [hover, setHover] = useState<{
    i: number;
    tipo: "Ventas" | "Compras";
  } | null>(null);

  const maxVal = Math.max(
    1,
    ...series.ventasActual,
    ...series.comprasActual,
    ...series.ventasAnterior,
  );
  // redondear el máximo a un valor "bonito"
  const paso =
    maxVal > 40000 ? 10000 : maxVal > 10000 ? 5000 : maxVal > 4000 ? 1000 : 500;
  const techo = Math.ceil(maxVal / paso) * paso;
  const marcaY = (v: number) => padT + plotH - (v / techo) * plotH;

  const slotW = plotW / 12;
  const barW = Math.min(18, slotW / 3.2);

  const lineas = [0, 0.25, 0.5, 0.75, 1];

  const puntosPrev = series.ventasAnterior.map((v, i) => {
    const x = padL + slotW * i + slotW / 2;
    const y = marcaY(v);
    return [x, y] as const;
  });
  const pathPrev = puntosPrev
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");

  const tooltip = (() => {
    if (!hover) return null;
    const { i, tipo } = hover;
    const valor =
      tipo === "Ventas"
        ? (series.ventasActual[i] ?? 0)
        : (series.comprasActual[i] ?? 0);
    const centro = padL + slotW * i + slotW / 2;
    const x =
      tipo === "Ventas"
        ? centro - barW / 2 - 2
        : centro + barW / 2 + 2;
    const y = marcaY(valor);
    return {
      mes: series.meses[i] ?? "",
      tipo,
      valor,
      left: `${(x / W) * 100}%`,
      top: `${(y / H) * 100}%`,
      color: tipo === "Ventas" ? COLOR_VENTAS : COLOR_COMPRAS,
    };
  })();

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>Ventas y compras · últimos 12 meses</CardTitle>
        </div>
        <div className="hidden flex-wrap items-center gap-3 text-[11px] text-muted-foreground sm:flex">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-primary" />
            Ventas
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-[oklch(0.75_0.14_70)]" />
            Compras
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3 rounded-full bg-muted-foreground/60" />
            Ventas mismo mes año anterior
          </span>
        </div>
      </CardHeader>

      <CardContent className="pr-4">
        <div className="relative">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full"
            role="img"
            aria-label="Gráfico de ventas y compras de los últimos 12 meses"
            onMouseLeave={() => setHover(null)}
          >
            {/* Grilla y eje Y */}
            {lineas.map((p) => {
              const y = padT + plotH * (1 - p);
              return (
                <g key={p}>
                  <line
                    x1={padL}
                    x2={W - padR}
                    y1={y}
                    y2={y}
                    stroke="var(--border)"
                    strokeWidth={1}
                    strokeDasharray={p === 0 ? undefined : "3 4"}
                  />
                  <text
                    x={padL - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize={10}
                    fill="var(--muted-foreground)"
                  >
                    {compacto(techo * p)}
                  </text>
                </g>
              );
            })}

            {/* Columna resaltada al pasar el cursor */}
            {hover && (
              <rect
                x={padL + slotW * hover.i + 2}
                y={padT}
                width={slotW - 4}
                height={plotH}
                rx={8}
                fill="var(--primary)"
                opacity={0.06}
                pointerEvents="none"
              />
            )}

            {/* Línea ventas año anterior */}
            {series.ventasAnterior.some((v) => v > 0) && (
              <path
                d={pathPrev}
                fill="none"
                stroke="var(--muted-foreground)"
                strokeOpacity={0.55}
                strokeWidth={1.5}
                strokeDasharray="4 4"
                strokeLinejoin="round"
                pointerEvents="none"
              />
            )}

            {/* Barras */}
            {series.meses.map((mes, i) => {
              const centro = padL + slotW * i + slotW / 2;
              const v = series.ventasActual[i] ?? 0;
              const c = series.comprasActual[i] ?? 0;
              const hV = (v / techo) * plotH;
              const hC = (c / techo) * plotH;
              return (
                <g key={mes + i}>
                  <rect
                    x={centro - barW - 2}
                    y={padT + plotH - hV}
                    width={barW}
                    height={Math.max(0, hV)}
                    rx={3}
                    fill={COLOR_VENTAS}
                    opacity={
                      hover && !(hover.i === i && hover.tipo === "Ventas")
                        ? 0.75
                        : 1
                    }
                    className="transition-opacity duration-150"
                    pointerEvents="none"
                  />
                  <rect
                    x={centro + 2}
                    y={padT + plotH - hC}
                    width={barW}
                    height={Math.max(0, hC)}
                    rx={3}
                    fill={COLOR_COMPRAS}
                    opacity={
                      hover && !(hover.i === i && hover.tipo === "Compras")
                        ? 0.75
                        : 1
                    }
                    className="transition-opacity duration-150"
                    pointerEvents="none"
                  />
                  <text
                    x={centro}
                    y={H - 10}
                    textAnchor="middle"
                    fontSize={10.5}
                    fill="var(--muted-foreground)"
                    pointerEvents="none"
                  >
                    {mes}
                  </text>
                  {/* Zonas de hover por barra */}
                  <rect
                    x={centro - barW - 5}
                    y={padT}
                    width={barW + 8}
                    height={plotH}
                    fill="transparent"
                    onMouseEnter={() => setHover({ i, tipo: "Ventas" })}
                  />
                  <rect
                    x={centro - 1}
                    y={padT}
                    width={barW + 8}
                    height={plotH}
                    fill="transparent"
                    onMouseEnter={() => setHover({ i, tipo: "Compras" })}
                  />
                </g>
              );
            })}
          </svg>

          {tooltip && (
            <div
              className="pointer-events-none absolute z-20 -mt-3 -translate-x-1/2 -translate-y-full"
              style={{ left: tooltip.left, top: tooltip.top }}
            >
              <div className="animate-fade-in-up min-w-[130px] rounded-xl border border-border bg-popover px-3 py-2 text-popover-foreground shadow-xl">
                <p className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                  {tooltip.mes}
                </p>
                <div className="mt-1 flex items-center justify-between gap-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <span
                      className="size-2 rounded-full"
                      style={{ background: tooltip.color }}
                    />
                    {tooltip.tipo}
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    {money(tooltip.valor)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
