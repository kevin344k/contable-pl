import { CalendarClock, CircleCheck, TriangleAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/format";
import type { Semaforo } from "@/lib/sri";

export function VencimientoCard({
  vencimiento,
}: {
  vencimiento: {
    vence: Date;
    diasRestantes: number;
    semaforo: Semaforo;
    periodo: string;
    formularios: { codigo: string; etiqueta: string }[];
  };
}) {
  const { vence, diasRestantes, semaforo, periodo, formularios } = vencimiento;

  const fecha = new Intl.DateTimeFormat("es-EC", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(vence);

  const etiqueta =
    semaforo === "vencido"
      ? `Vencido hace ${Math.abs(diasRestantes)} ${Math.abs(diasRestantes) === 1 ? "día" : "días"}`
      : diasRestantes === 0
        ? "Vence hoy"
        : `Vence en ${diasRestantes} ${diasRestantes === 1 ? "día" : "días"}`;

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex-row items-center justify-between gap-1 p-3 pb-1">
        <CardTitle className="flex items-center gap-1 text-[11px]">
          <CalendarClock className="size-3.5 shrink-0 text-muted-foreground" />
          Vencimiento SRI
        </CardTitle>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-semibold",
            semaforo === "vencido" && "bg-destructive/10 text-destructive",
            semaforo === "alerta" &&
              "bg-[color-mix(in_oklch,var(--warning)_18%,transparent)] text-[oklch(0.45_0.13_70)] dark:text-[var(--warning)]",
            semaforo === "ok" &&
              "bg-[color-mix(in_oklch,var(--success)_15%,transparent)] text-[var(--success)]",
          )}
        >
          {semaforo === "vencido" ? (
            <TriangleAlert className="size-2.5" />
          ) : (
            <CircleCheck className="size-2.5" />
          )}
          {semaforo === "vencido"
            ? "Vencido"
            : semaforo === "alerta"
              ? "Por vencer"
              : "Al día"}
        </span>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col p-3 pt-0">
        <p className="text-[10px] leading-tight text-muted-foreground capitalize">
          Declaración de {periodo}
        </p>
        <p className="mt-0.5 font-mono text-base leading-tight font-semibold tracking-tight">
          {fecha}
        </p>
        <p
          className={cn(
            "mt-0.5 text-[10px] leading-tight font-medium",
            semaforo === "vencido"
              ? "text-destructive"
              : semaforo === "alerta"
                ? "text-[oklch(0.55_0.13_70)] dark:text-[var(--warning)]"
                : "text-[var(--success)]",
          )}
        >
          {etiqueta}
        </p>

        <div className="mt-auto flex flex-wrap gap-1 pt-2">
          {formularios.map((f) => (
            <span
              key={f.codigo}
              className="inline-flex items-center gap-0.5 rounded border border-border bg-muted/50 px-1 py-0.5 text-[9px] leading-none"
            >
              <span className="font-mono font-semibold">{f.codigo}</span>
              <span className="text-muted-foreground">{f.etiqueta}</span>
            </span>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
