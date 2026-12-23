"use client";

import { useState, useTransition } from "react";
import { Layers, Loader2, TriangleAlert } from "lucide-react";
import { ampliarPlanCompletoAction } from "@/app/actions/cuentas-contables";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/**
 * Muestra la plantilla del plan de cuentas de la empresa y permite ampliar del
 * plan simplificado al catálogo SCVS completo (agrega solo las cuentas que
 * faltan; conserva cuentas propias y configuraciones).
 */
export function SelectorPlantillaCuentas({
  empresaId,
  planActual,
  cuentasBase,
}: {
  empresaId: number;
  planActual: "SIMPLIFICADO" | "COMPLETO_SCVS";
  cuentasBase: number;
}) {
  const [pendiente, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const esSimplificado = planActual === "SIMPLIFICADO";

  function ampliar() {
    const ok = window.confirm(
      "¿Cargar el catálogo SCVS completo? Se agregarán las cuentas base que falten; tus cuentas propias, nombres editados, estados y cuentas por defecto se conservan.",
    );
    if (!ok) return;
    setError(null);
    startTransition(async () => {
      const r = await ampliarPlanCompletoAction(empresaId);
      if (r?.error) setError(r.error);
    });
  }

  return (
    <Card className="mb-4">
      <CardContent className="flex flex-wrap items-start justify-between gap-3 p-4">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <Layers className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium">
              Plantilla del plan:{" "}
              {esSimplificado ? "Plan simplificado" : "Catálogo SCVS completo"}
            </p>
            <p className="mt-0.5 max-w-3xl text-xs leading-relaxed text-muted-foreground">
              {esSimplificado
                ? `Usando ${cuentasBase} cuentas base editables. Puedes modificar nombres, desactivar cuentas y agregar subcuentas propias; si lo necesitas, amplía al catálogo SCVS completo (445 cuentas) sin perder tus cuentas ni configuraciones.`
                : `Usando el catálogo SCVS completo con ${cuentasBase} cuentas base editables. Puedes modificar nombres, desactivar cuentas y agregar subcuentas propias.`}
            </p>
            {error && (
              <div
                role="alert"
                className="mt-2 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2 text-xs text-destructive"
              >
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        </div>
        {esSimplificado && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={ampliar}
            disabled={pendiente}
          >
            {pendiente ? (
              <Loader2 className="animate-spin" />
            ) : (
              <Layers />
            )}
            {pendiente ? "Ampliando…" : "Cargar plan completo SCVS"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
