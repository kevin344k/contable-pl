import { AlarmClock, CircleCheck, Clock, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/format";
import {
  PRIORIDAD_PLAZO_LABEL,
  type EstadoPlazoRetencion,
  type PlazoRetencion,
  type PrioridadPlazoRetencion,
} from "@/lib/plazo-retencion";

const BADGE_VARIANT: Record<
  PrioridadPlazoRetencion,
  "success" | "warning" | "destructive"
> = {
  alta: "destructive",
  media: "warning",
  baja: "success",
};

const ICONO: Record<PrioridadPlazoRetencion, typeof Clock> = {
  alta: TriangleAlert,
  media: Clock,
  baja: CircleCheck,
};

/** Etiqueta de prioridad + detalle de días para una fila de la bandeja. */
export function IndicadorPlazoRetencion({
  plazo,
  className,
}: {
  plazo: PlazoRetencion;
  className?: string;
}) {
  const Icono = ICONO[plazo.prioridad];
  return (
    <div
      className={cn("flex flex-col items-start gap-1", className)}
      title={plazo.detalle}
    >
      <Badge variant={BADGE_VARIANT[plazo.prioridad]}>
        <Icono className="size-3" aria-hidden />
        Prioridad {PRIORIDAD_PLAZO_LABEL[plazo.prioridad].toLowerCase()}
      </Badge>
      <span className="text-[10px] text-muted-foreground">
        {plazo.etiqueta}
      </span>
    </div>
  );
}

/** Resumen superior del estado de los plazos de retención de la empresa. */
export function ResumenPlazoRetencion({
  plazos,
}: {
  plazos: PlazoRetencion[];
}) {
  const total = plazos.length;
  const alta = plazos.filter((p) => p.prioridad === "alta").length;
  const media = plazos.filter((p) => p.prioridad === "media").length;
  const baja = plazos.filter((p) => p.prioridad === "baja").length;

  const estadoGeneral: EstadoPlazoRetencion | "sin_pendientes" =
    alta > 0
      ? "vencido"
      : media > 0
        ? "por_vencer"
        : total > 0
          ? "a_tiempo"
          : "sin_pendientes";

  const titulo =
    estadoGeneral === "vencido"
      ? `Tienes ${alta} ${alta === 1 ? "retención vencida" : "retenciones vencidas"} · prioridad alta`
      : estadoGeneral === "por_vencer"
        ? `Tienes ${media} ${media === 1 ? "retención por vencer" : "retenciones por vencer"} · prioridad media`
        : estadoGeneral === "a_tiempo"
          ? "Estás a tiempo para tus retenciones · prioridad baja"
          : "Sin retenciones pendientes";

  const subtitulo =
    total === 0
      ? "No hay compras recibidas autorizadas pendientes de procesar."
      : "Compras recibidas pendientes de procesar · plazo de 5 días hábiles desde la emisión (lun–vie, sin feriados).";

  const Icono =
    estadoGeneral === "vencido"
      ? TriangleAlert
      : estadoGeneral === "por_vencer"
        ? AlarmClock
        : estadoGeneral === "a_tiempo"
          ? CircleCheck
          : Clock;

  const iconoClase =
    estadoGeneral === "vencido"
      ? "bg-destructive/10 text-destructive"
      : estadoGeneral === "por_vencer"
        ? "bg-[color-mix(in_oklch,var(--warning)_18%,transparent)] text-[oklch(0.55_0.13_70)] dark:text-[var(--warning)]"
        : estadoGeneral === "a_tiempo"
          ? "bg-[color-mix(in_oklch,var(--success)_15%,transparent)] text-[var(--success)]"
          : "bg-muted text-muted-foreground";

  return (
    <Card className="mb-4">
      <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex min-w-0 items-start gap-3">
          <div
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-xl",
              iconoClase,
            )}
          >
            <Icono className="size-5" aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold">{titulo}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{subtitulo}</p>
          </div>
        </div>
        {total > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="destructive">
              <TriangleAlert className="size-3" aria-hidden />
              Prioridad alta · {alta}
            </Badge>
            <Badge variant="warning">
              <Clock className="size-3" aria-hidden />
              Prioridad media · {media}
            </Badge>
            <Badge variant="success">
              <CircleCheck className="size-3" aria-hidden />
              Prioridad baja · {baja}
            </Badge>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
