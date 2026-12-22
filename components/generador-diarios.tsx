"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  CircleCheck,
  CircleX,
  FileSpreadsheet,
  Info,
  Loader2,
  RefreshCw,
  Settings2,
  Sparkles,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  generarPendientesAction,
  type ResultadoGenerarPendientes,
} from "@/app/actions/asientos";
import type {
  ChequeoCuenta,
  PendienteGenerador,
} from "@/lib/contabilidad/generador";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn, money } from "@/lib/format";

export type ConfiguracionGenerador = {
  ok: boolean;
  usos: ChequeoCuenta[];
  gastos: ChequeoCuenta[];
  problemas: string[];
};

export type PendientesGenerador = {
  items: PendienteGenerador[];
  totales: {
    ventas: number;
    compras: number;
    gastos: number;
    total: number;
  };
  asientos: number;
};

const TIPO_BADGE: Record<string, "default" | "outline" | "secondary"> = {
  VENTA: "default",
  COMPRA: "outline",
  GASTO: "secondary",
};

export function GeneradorDiariosCliente({
  empresaId,
  pendientes,
  config,
}: {
  empresaId: number;
  pendientes: PendientesGenerador;
  config: ConfiguracionGenerador;
}) {
  const [resultado, setResultado] = useState<ResultadoGenerarPendientes | null>(
    null,
  );
  const [pendiente, startTransition] = useTransition();

  const base = `/empresa/${empresaId}/contabilidad`;

  function generar() {
    setResultado(null);
    startTransition(async () => {
      const r = await generarPendientesAction(empresaId);
      setResultado(r);
    });
  }

  const { totales, items, asientos } = pendientes;
  const generados = resultado?.ok ? resultado.generados : 0;

  return (
    <div className="flex flex-col gap-4">
      {resultado && (
        <div
          role={resultado.ok && resultado.errores.length === 0 ? "status" : "alert"}
          className={cn(
            "flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs",
            !resultado.ok
              ? "border-destructive/30 bg-destructive/8 text-destructive"
              : resultado.errores.length > 0
                ? "border-[color-mix(in_oklch,var(--warning)_45%,transparent)] bg-[color-mix(in_oklch,var(--warning)_12%,transparent)] text-foreground"
                : "border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] text-[var(--success)]",
          )}
        >
          {!resultado.ok ? (
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          ) : resultado.errores.length > 0 ? (
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[oklch(0.55_0.14_70)]" />
          ) : (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          )}
          <div className="flex-1">
            {!resultado.ok ? (
              <p>{resultado.error}</p>
            ) : (
              <>
                <p className="font-medium">
                  {generados > 0
                    ? `Se generaron ${generados} asiento${generados === 1 ? "" : "s"} contable${generados === 1 ? "" : "s"}.`
                    : "No se generó ningún asiento nuevo."}
                  {resultado.errores.length > 0 &&
                    ` ${resultado.errores.length} documento${resultado.errores.length === 1 ? "" : "s"} no se pudo${resultado.errores.length === 1 ? "" : "ieron"} contabilizar.`}
                </p>
                {resultado.errores.length > 0 && (
                  <ul className="mt-2 flex list-disc flex-col gap-1 pl-4 text-foreground/80">
                    {resultado.errores.map((e, i) => (
                      <li key={`${e.tipo}-${e.referencia}-${i}`}>
                        <span className="font-medium">
                          {e.tipo === "VENTA"
                            ? "Venta"
                            : e.tipo === "COMPRA"
                              ? "Compra"
                              : e.tipo === "GASTO"
                                ? "Gasto"
                                : "Manual"}{" "}
                          {e.referencia}:
                        </span>{" "}
                        {e.error}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => setResultado(null)}
            aria-label="Cerrar aviso"
            className="grid size-5 shrink-0 place-items-center rounded hover:bg-black/5"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Settings2 className="size-4 text-muted-foreground" />
              Configuración contable
              <Badge variant={config.ok ? "success" : "warning"}>
                {config.ok ? "Lista" : "Revisar"}
              </Badge>
            </CardTitle>
            <CardDescription className="mt-1">
              El generador usa las cuentas por defecto del plan de cuentas y las
              cuentas SCVS de gasto por categoría. Todas deben estar activas, ser
              imputables y del tipo correcto.
            </CardDescription>
          </div>
          <Link
            href={`${base}/cuentas-contables?tab=defecto`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Settings2 />
            Cuentas por defecto
          </Link>
        </CardHeader>
        <CardContent>
          {config.problemas.length > 0 && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              <div>
                <p className="font-medium">
                  {config.problemas.length} problema
                  {config.problemas.length === 1 ? "" : "s"} de configuración
                </p>
                <p className="mt-0.5 text-destructive/85">
                  Puedes generar de todos modos: los documentos que usen una
                  cuenta con problemas se reportarán como error y no crearán
                  asiento.
                </p>
              </div>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <ListaChequeos titulo="Cuentas por defecto" chequeos={config.usos} />
            <ListaChequeos
              titulo="Cuentas de gasto por categoría"
              chequeos={config.gastos}
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">
              Ventas por generar
            </p>
            <p className="mt-1 font-mono text-lg font-semibold">
              {totales.ventas}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">
              Compras por generar
            </p>
            <p className="mt-1 font-mono text-lg font-semibold">
              {totales.compras}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">
              Gastos por generar
            </p>
            <p className="mt-1 font-mono text-lg font-semibold">
              {totales.gastos}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">
              Asientos contabilizados
            </p>
            <p className="mt-1 font-mono text-lg font-semibold">{asientos}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="size-4 text-muted-foreground" />
              Documentos contabilizados sin asiento
              {totales.total > 0 && (
                <Badge variant="warning">{totales.total}</Badge>
              )}
            </CardTitle>
            <CardDescription className="mt-1">
              Cada venta, compra o gasto en estado Contabilizada genera un
              asiento con numeración automática y fecha del documento. Los
              documentos pendientes o anulados no generan asiento.
            </CardDescription>
          </div>
          <Button
            type="button"
            onClick={generar}
            disabled={pendiente || totales.total === 0}
          >
            {pendiente ? (
              <Loader2 className="animate-spin" />
            ) : (
              <Sparkles />
            )}
            {pendiente
              ? "Generando asientos…"
              : totales.total > 0
                ? `Generar ${totales.total} asiento${totales.total === 1 ? "" : "s"}`
                : "Generar asientos"}
          </Button>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2.5 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            <div className="flex flex-col gap-1">
              <p>
                <span className="font-medium text-foreground">Ventas:</span>{" "}
                debe Clientes / Caja / Banco (neto a cobrar) y retenciones
                recibidas; haber Ventas de bienes o servicios (subtotal) e IVA
                en ventas. Las notas de crédito invierten debe y haber.
              </p>
              <p>
                <span className="font-medium text-foreground">Compras:</span>{" "}
                debe Inventario (subtotal) e IVA en compras si es deducible (si
                no, el IVA va al inventario); haber Proveedores / Caja / Banco
                (neto a pagar) y retenciones emitidas.
              </p>
              <p>
                <span className="font-medium text-foreground">Gastos:</span>{" "}
                debe la cuenta SCVS de la categoría e IVA en compras si es
                deducible (si no, el IVA va al gasto); haber Caja o Banco.
              </p>
            </div>
          </div>

          {totales.total === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-6 py-12 text-center">
              <div className="grid size-11 place-items-center rounded-xl bg-[color-mix(in_oklch,var(--success)_14%,transparent)] text-[var(--success)]">
                <CircleCheck className="size-5" />
              </div>
              <p className="text-sm font-medium">
                Todo está contabilizado en el libro diario
              </p>
              <p className="max-w-md text-xs text-muted-foreground">
                No hay ventas, compras ni gastos contabilizados pendientes de
                generar asiento. Cuando contabilices un documento nuevo, su
                asiento se crea automáticamente.
              </p>
              <Link
                href={`${base}/libros-diarios`}
                className={buttonVariants({
                  variant: "outline",
                  size: "sm",
                  className: "mt-1",
                })}
              >
                <BookOpen />
                Ver libro diario
              </Link>
            </div>
          ) : (
            <div className="max-h-[460px] overflow-y-auto rounded-xl border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Tipo</TableHead>
                    <TableHead>Referencia</TableHead>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Tercero / categoría</TableHead>
                    <TableHead className="pr-4 text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((it) => (
                    <TableRow key={it.clave}>
                      <TableCell className="pl-4">
                        <Badge variant={TIPO_BADGE[it.tipo] ?? "outline"}>
                          {it.tipoLabel}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-[240px] truncate font-mono text-xs">
                        {it.referencia}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                        {it.fecha}
                      </TableCell>
                      <TableCell className="max-w-[260px] truncate text-[13px]">
                        {it.tercero}
                      </TableCell>
                      <TableCell className="pr-4 text-right font-mono text-xs tabular-nums">
                        {money(it.total)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`${base}/libros-diarios`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <BookOpen />
          Libro diario
        </Link>
        <Link
          href={`${base}/libros-diarios/nuevo`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <RefreshCw />
          Nuevo asiento manual
        </Link>
      </div>
    </div>
  );
}

function ListaChequeos({
  titulo,
  chequeos,
}: {
  titulo: string;
  chequeos: ChequeoCuenta[];
}) {
  const fallas = chequeos.filter((c) => !c.ok).length;
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2">
        <p className="text-xs font-semibold">{titulo}</p>
        <span className="text-[11px] text-muted-foreground">
          {chequeos.length - fallas}/{chequeos.length} correctas
        </span>
      </div>
      <ul className="divide-y divide-border">
        {chequeos.map((c) => (
          <li key={c.clave} className="flex items-start gap-2 px-3 py-2">
            {c.ok ? (
              <CircleCheck className="mt-0.5 size-3.5 shrink-0 text-[var(--success)]" />
            ) : (
              <CircleX className="mt-0.5 size-3.5 shrink-0 text-destructive" />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium">{c.etiqueta}</p>
                {c.cuenta ? (
                  <span className="max-w-[55%] truncate text-right font-mono text-[11px] text-muted-foreground">
                    {c.cuenta.codigo} · {c.cuenta.nombre}
                  </span>
                ) : (
                  <span className="text-[11px] text-destructive">
                    Sin asignar
                  </span>
                )}
              </div>
              {!c.ok && c.problema && (
                <p className="mt-0.5 text-[11px] leading-relaxed text-destructive">
                  {c.problema}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
