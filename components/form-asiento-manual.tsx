"use client";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Plus,
  Save,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import {
  crearAsientoManualAction,
  type EstadoAsientoManual,
} from "@/app/actions/asientos";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  TIPOS_CUENTA,
  TIPO_CUENTA_LABEL,
  type TipoCuentaValor,
} from "@/lib/cuentas";
import { cn, money } from "@/lib/format";

export type CuentaOpcion = {
  id: number;
  codigo: string;
  nombre: string;
  tipo: string;
};

export type CentroOpcion = {
  id: number;
  codigo: string;
  nombre: string;
};

type Linea = {
  key: number;
  cuentaId: string;
  centroCostoId: string;
  tercero: string;
  documento: string;
  debe: string;
  haber: string;
};

function lineaVacia(key: number): Linea {
  return {
    key,
    cuentaId: "",
    centroCostoId: "",
    tercero: "",
    documento: "",
    debe: "",
    haber: "",
  };
}

function parsearMonto(valor: string) {
  const n = Number(valor.trim().replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function FormAsientoManual({
  empresaId,
  fechaHoy,
  cuentas,
  centros,
}: {
  empresaId: number;
  fechaHoy: string;
  cuentas: CuentaOpcion[];
  centros: CentroOpcion[];
}) {
  const accion = crearAsientoManualAction.bind(null, empresaId);
  const [estado, formAction, pendiente] = useActionState(
    accion,
    {} as EstadoAsientoManual,
  );

  const siguienteKey = useRef(3);
  const [fecha, setFecha] = useState(fechaHoy);
  const [concepto, setConcepto] = useState("");
  const [lineas, setLineas] = useState<Linea[]>(() => [
    lineaVacia(1),
    lineaVacia(2),
  ]);

  const cuentasPorTipo = new Map<string, CuentaOpcion[]>();
  for (const c of cuentas) {
    const arr = cuentasPorTipo.get(c.tipo) ?? [];
    arr.push(c);
    cuentasPorTipo.set(c.tipo, arr);
  }
  const tiposOrdenados = [
    ...TIPOS_CUENTA.filter((t) => cuentasPorTipo.has(t)),
    ...[...cuentasPorTipo.keys()].filter(
      (t) => !TIPOS_CUENTA.includes(t as TipoCuentaValor),
    ),
  ];

  const totalDebe =
    Math.round(lineas.reduce((s, l) => s + parsearMonto(l.debe), 0) * 100) /
    100;
  const totalHaber =
    Math.round(lineas.reduce((s, l) => s + parsearMonto(l.haber), 0) * 100) /
    100;
  const diferencia = Math.round((totalDebe - totalHaber) * 100) / 100;
  const hayMontos = totalDebe > 0 || totalHaber > 0;
  const cuadra = totalDebe > 0 && Math.abs(diferencia) < 0.005;

  function agregarLinea() {
    const key = siguienteKey.current++;
    setLineas((prev) => [...prev, lineaVacia(key)]);
  }

  function quitarLinea(key: number) {
    setLineas((prev) => (prev.length <= 2 ? prev : prev.filter((l) => l.key !== key)));
  }

  function cambiar(key: number, campo: keyof Linea, valor: string) {
    setLineas((prev) =>
      prev.map((l) => {
        if (l.key !== key) return l;
        const next = { ...l, [campo]: valor };
        // Cada línea va en una sola columna: escribir en debe limpia el haber y viceversa.
        if (campo === "debe" && valor.trim() !== "") next.haber = "";
        if (campo === "haber" && valor.trim() !== "") next.debe = "";
        return next;
      }),
    );
  }

  const base = `/empresa/${empresaId}/contabilidad/libros-diarios`;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {estado.error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
        >
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
          <span>{estado.error}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Datos del asiento</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-[190px_1fr]">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="asiento-fecha">Fecha</Label>
            <Input
              id="asiento-fecha"
              name="fecha"
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="asiento-concepto">Concepto</Label>
            <Input
              id="asiento-concepto"
              name="concepto"
              value={concepto}
              onChange={(e) => setConcepto(e.target.value)}
              placeholder="Ej. Ajuste de caja, provisión, reclasificación…"
              maxLength={200}
              autoComplete="off"
              required
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3">
          <div>
            <CardTitle>Líneas del asiento</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Cada línea lleva su valor en el debe o en el haber. El asiento debe
              cuadrar para poder guardarse.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={agregarLinea}>
            <Plus />
            Agregar línea
          </Button>
        </CardHeader>
        <CardContent className="px-0 pb-0">
          <div className="overflow-x-auto">
            <Table className="min-w-[1040px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10 pl-5 text-center">#</TableHead>
                  <TableHead className="min-w-[230px]">Cuenta</TableHead>
                  <TableHead className="min-w-[150px]">Centro de costo</TableHead>
                  <TableHead className="min-w-[150px]">Tercero</TableHead>
                  <TableHead className="min-w-[120px]">Documento</TableHead>
                  <TableHead className="w-[120px] text-right">Debe</TableHead>
                  <TableHead className="w-[120px] text-right">Haber</TableHead>
                  <TableHead className="w-12 pr-5" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {lineas.map((l, i) => (
                  <TableRow key={l.key} className="align-top">
                    <TableCell className="pt-4 pl-5 text-center font-mono text-xs text-muted-foreground">
                      {i + 1}
                    </TableCell>
                    <TableCell className="py-2">
                      <Select
                        name="cuentaId"
                        value={l.cuentaId}
                        onChange={(e) => cambiar(l.key, "cuentaId", e.target.value)}
                        aria-label={`Cuenta línea ${i + 1}`}
                      >
                        <option value="">Selecciona una cuenta…</option>
                        {tiposOrdenados.map((tipo) => (
                          <optgroup
                            key={tipo}
                            label={TIPO_CUENTA_LABEL[tipo as TipoCuentaValor] ?? tipo}
                          >
                            {(cuentasPorTipo.get(tipo) ?? []).map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.codigo} · {c.nombre}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </Select>
                    </TableCell>
                    <TableCell className="py-2">
                      <Select
                        name="centroCostoId"
                        value={l.centroCostoId}
                        onChange={(e) =>
                          cambiar(l.key, "centroCostoId", e.target.value)
                        }
                        aria-label={`Centro de costo línea ${i + 1}`}
                      >
                        <option value="">Sin centro de costo</option>
                        {centros.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.codigo} · {c.nombre}
                          </option>
                        ))}
                      </Select>
                    </TableCell>
                    <TableCell className="py-2">
                      <Input
                        name="tercero"
                        value={l.tercero}
                        onChange={(e) => cambiar(l.key, "tercero", e.target.value)}
                        placeholder="Opcional"
                        maxLength={160}
                        autoComplete="off"
                        aria-label={`Tercero línea ${i + 1}`}
                      />
                    </TableCell>
                    <TableCell className="py-2">
                      <Input
                        name="documento"
                        value={l.documento}
                        onChange={(e) =>
                          cambiar(l.key, "documento", e.target.value)
                        }
                        placeholder="Opcional"
                        maxLength={60}
                        autoComplete="off"
                        className="font-mono text-xs"
                        aria-label={`Documento línea ${i + 1}`}
                      />
                    </TableCell>
                    <TableCell className="py-2">
                      <Input
                        name="debe"
                        value={l.debe}
                        onChange={(e) => cambiar(l.key, "debe", e.target.value)}
                        inputMode="decimal"
                        placeholder="0.00"
                        autoComplete="off"
                        className="text-right font-mono tabular-nums"
                        aria-label={`Debe línea ${i + 1}`}
                      />
                    </TableCell>
                    <TableCell className="py-2">
                      <Input
                        name="haber"
                        value={l.haber}
                        onChange={(e) => cambiar(l.key, "haber", e.target.value)}
                        inputMode="decimal"
                        placeholder="0.00"
                        autoComplete="off"
                        className="text-right font-mono tabular-nums"
                        aria-label={`Haber línea ${i + 1}`}
                      />
                    </TableCell>
                    <TableCell className="py-2 pr-5">
                      <button
                        type="button"
                        onClick={() => quitarLinea(l.key)}
                        disabled={lineas.length <= 2}
                        title="Quitar línea"
                        aria-label={`Quitar línea ${i + 1}`}
                        className="grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:pointer-events-none disabled:opacity-35"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/30 px-5 py-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
              <span>
                <span className="text-muted-foreground">Total debe </span>
                <span className="font-mono font-semibold tabular-nums">
                  {money(totalDebe)}
                </span>
              </span>
              <span>
                <span className="text-muted-foreground">Total haber </span>
                <span className="font-mono font-semibold tabular-nums">
                  {money(totalHaber)}
                </span>
              </span>
              <span
                className={cn(
                  "font-mono font-semibold tabular-nums",
                  !hayMontos
                    ? "text-muted-foreground"
                    : cuadra
                      ? "text-[var(--success)]"
                      : "text-destructive",
                )}
              >
                {!hayMontos
                  ? "Ingresa los montos"
                  : cuadra
                    ? "Cuadra"
                    : `Diferencia ${money(Math.abs(diferencia))} ${diferencia > 0 ? "(más debe)" : "(más haber)"}`}
              </span>
            </div>
            <Badge
              variant={
                !hayMontos ? "muted" : cuadra ? "success" : "destructive"
              }
            >
              {cuadra ? (
                <CheckCircle2 className="size-3" />
              ) : (
                <TriangleAlert className="size-3" />
              )}
              {!hayMontos ? "Sin montos" : cuadra ? "Partida doble" : "No cuadra"}
            </Badge>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-xs text-muted-foreground">
          El asiento se guarda contabilizado y con numeración automática. Solo
          los asientos manuales se pueden anular desde el libro diario.
        </p>
        <div className="flex items-center gap-2">
          <Link
            href={base}
            className={buttonVariants({ variant: "outline" })}
          >
            <ArrowLeft />
            Cancelar
          </Link>
          <Button type="submit" disabled={pendiente}>
            {pendiente ? <Loader2 className="animate-spin" /> : <Save />}
            {pendiente ? "Guardando…" : "Guardar asiento"}
          </Button>
        </div>
      </div>
    </form>
  );
}
