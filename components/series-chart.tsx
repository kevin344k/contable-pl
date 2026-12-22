import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { money } from "@/lib/format";

type Series = {
  meses: string[];
  ventasActual: number[];
  ventasAnterior: number[];
  comprasActual: number[];
  comprasAnterior: number[];
};

function compacto(n: number) {
  if (n >= 1000) return `$${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return `$${Math.round(n)}`;
}

export function SeriesChart({ series }: { series: Series }) {
  const W = 820;
  const H = 270;
  const padL = 52;
  const padR = 12;
  const padT = 14;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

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

  return (
    <Card className="h-full">
      <CardHeader className="flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>Ventas y compras · últimos 12 meses</CardTitle>
          <CardDescription>
            Comparativo del año actual contra el año anterior (neto, sin IVA).
          </CardDescription>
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
            Ventas año anterior
          </span>
        </div>
      </CardHeader>

      <CardContent className="pr-4">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full"
          role="img"
          aria-label="Gráfico de ventas y compras de los últimos 12 meses"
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
                  fill="var(--primary)"
                >
                  <title>{`${mes}: ventas ${money(v)}`}</title>
                </rect>
                <rect
                  x={centro + 2}
                  y={padT + plotH - hC}
                  width={barW}
                  height={Math.max(0, hC)}
                  rx={3}
                  fill="oklch(0.75 0.14 70)"
                >
                  <title>{`${mes}: compras ${money(c)}`}</title>
                </rect>
                <text
                  x={centro}
                  y={H - 10}
                  textAnchor="middle"
                  fontSize={10.5}
                  fill="var(--muted-foreground)"
                >
                  {mes}
                </text>
              </g>
            );
          })}
        </svg>
      </CardContent>
    </Card>
  );
}
