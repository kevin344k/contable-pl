import { CalendarClock, CircleCheck, TriangleAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2">
          <CalendarClock className="size-4 text-muted-foreground" />
          Vencimiento SRI
        </CardTitle>
        <Badge
          variant={
            semaforo === "vencido"
              ? "destructive"
              : semaforo === "alerta"
                ? "warning"
                : "success"
          }
        >
          {semaforo === "vencido" ? (
            <TriangleAlert className="size-3" />
          ) : (
            <CircleCheck className="size-3" />
          )}
          {semaforo === "vencido"
            ? "Vencido"
            : semaforo === "alerta"
              ? "Por vencer"
              : "Al día"}
        </Badge>
      </CardHeader>
      <CardContent>
        <p className="text-xs text-muted-foreground capitalize">
          Declaración de {periodo}
        </p>
        <p className="mt-1 font-mono text-2xl font-semibold tracking-tight">
          {fecha}
        </p>
        <p
          className={
            semaforo === "vencido"
              ? "mt-1 text-xs font-medium text-destructive"
              : semaforo === "alerta"
                ? "mt-1 text-xs font-medium text-[oklch(0.55_0.13_70)] dark:text-[var(--warning)]"
                : "mt-1 text-xs font-medium text-[var(--success)]"
          }
        >
          {etiqueta}
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {formularios.map((f) => (
            <span
              key={f.codigo}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/50 px-2 py-1 text-[11px]"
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
