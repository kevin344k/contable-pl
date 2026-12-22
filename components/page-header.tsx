import * as React from "react";
import { cn } from "@/lib/format";

export function PageHeader({
  titulo,
  descripcion,
  children,
}: {
  titulo: string;
  descripcion?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight">{titulo}</h1>
        {descripcion && (
          <p className="mt-1 text-sm text-muted-foreground">{descripcion}</p>
        )}
      </div>
      {children && (
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  titulo,
  descripcion,
}: {
  icon?: React.ReactNode;
  titulo: string;
  descripcion?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      {icon && (
        <div className="mb-1 grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
          {icon}
        </div>
      )}
      <p className="text-sm font-medium">{titulo}</p>
      {descripcion && (
        <p className="max-w-sm text-xs text-muted-foreground">{descripcion}</p>
      )}
    </div>
  );
}

export function Semaforo({
  estado,
  className,
}: {
  estado: "ok" | "alerta" | "vencido";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "size-2 rounded-full",
        estado === "ok" && "bg-[var(--success)]",
        estado === "alerta" && "bg-[var(--warning)]",
        estado === "vencido" && "bg-destructive",
        className,
      )}
    />
  );
}
