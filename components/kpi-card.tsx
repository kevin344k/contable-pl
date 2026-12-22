import type * as React from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn, money, pct } from "@/lib/format";

export function KpiCard({
  label,
  value,
  sub,
  delta,
  icon,
  tono = "primary",
  deltaLabel = "vs. mes anterior",
}: {
  label: string;
  value: string;
  sub?: string;
  delta?: number | null;
  icon: React.ReactNode;
  tono?: "primary" | "warning" | "success" | "destructive";
  deltaLabel?: string;
}) {
  const deltaTxt = pct(delta);
  const positivo = (delta ?? 0) > 0;
  const neutro = delta === 0 || delta == null;

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <span
            className={cn(
              "grid size-8 shrink-0 place-items-center rounded-lg",
              tono === "primary" && "bg-primary/10 text-primary",
              tono === "warning" &&
                "bg-[color-mix(in_oklch,var(--warning)_18%,transparent)] text-[oklch(0.55_0.13_70)] dark:text-[var(--warning)]",
              tono === "success" &&
                "bg-[color-mix(in_oklch,var(--success)_15%,transparent)] text-[var(--success)]",
              tono === "destructive" && "bg-destructive/10 text-destructive",
            )}
          >
            {icon}
          </span>
        </div>

        <p className="mt-3 font-mono text-2xl font-semibold tracking-tight tabular-nums">
          {value}
        </p>

        {sub && (
          <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
        )}

        <div className="mt-3 flex items-center gap-1.5 text-[11px]">
          {deltaTxt && !neutro ? (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium",
                positivo
                  ? "bg-[color-mix(in_oklch,var(--success)_15%,transparent)] text-[var(--success)]"
                  : "bg-destructive/10 text-destructive",
              )}
            >
              {positivo ? (
                <ArrowUpRight className="size-3" />
              ) : (
                <ArrowDownRight className="size-3" />
              )}
              {deltaTxt}
            </span>
          ) : (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-muted px-1.5 py-0.5 font-medium text-muted-foreground">
              <Minus className="size-3" />
              sin variación
            </span>
          )}
          <span className="text-muted-foreground">{deltaLabel}</span>
        </div>
      </CardContent>
    </Card>
  );
}

export function MoneyDelta({ valor }: { valor: number }) {
  const total = money(valor);
  return (
    <span className={cn(valor < 0 && "text-destructive")}>{total}</span>
  );
}
