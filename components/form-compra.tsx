"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Loader2, Save, TriangleAlert, ArrowLeft } from "lucide-react";
import { crearCompraAction } from "@/app/actions/compras";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { money } from "@/lib/format";
import {
  calcularRetencion,
  porcentajeTexto,
  type TipoRetencionOpcion,
} from "@/lib/retenciones";
import {
  SUSTENTO_TRIBUTARIO_DEFECTO,
  SUSTENTOS_TRIBUTARIOS,
  etiquetaSustento,
} from "@/lib/datos-tributarios";

type ProveedorOpcion = { id: number; razonSocial: string; identificacion: string };

export function FormCompra({
  empresaId,
  proveedores,
  tiposRetencion,
  numeroSugerido,
  fechaHoy,
}: {
  empresaId: number;
  proveedores: ProveedorOpcion[];
  tiposRetencion: TipoRetencionOpcion[];
  numeroSugerido: string;
  fechaHoy: string;
}) {
  const accion = crearCompraAction.bind(null, empresaId);
  const [estado, formAction, pendiente] = useActionState(accion, {});

  const tiposRenta = tiposRetencion.filter((t) => t.impuesto === "RENTA");
  const tiposIva = tiposRetencion.filter((t) => t.impuesto === "IVA");

  const [subtotal, setSubtotal] = useState("");
  const [iva, setIva] = useState("");
  const [ivaTocado, setIvaTocado] = useState(false);
  const [retRentaTipoId, setRetRentaTipoId] = useState("0");
  const [retRenta, setRetRenta] = useState("");
  const [retRentaManual, setRetRentaManual] = useState(false);
  const [retIvaTipoId, setRetIvaTipoId] = useState("0");
  const [retIva, setRetIva] = useState("");
  const [retIvaManual, setRetIvaManual] = useState(false);

  const nSub = Number(subtotal) || 0;
  const nIva = Number(iva) || 0;
  const nRetRenta = Number(retRenta) || 0;
  const nRetIva = Number(retIva) || 0;
  const total = nSub + nIva;
  const neto = total - nRetRenta - nRetIva;

  const tipoRentaSel =
    tiposRenta.find((t) => String(t.id) === retRentaTipoId) ?? null;
  const tipoIvaSel =
    tiposIva.find((t) => String(t.id) === retIvaTipoId) ?? null;

  function onSubtotal(valor: string) {
    setSubtotal(valor);
    const n = Number(valor) || 0;

    let nIvaActual = nIva;
    if (!ivaTocado) {
      nIvaActual = n > 0 ? Math.round(n * 0.15 * 100) / 100 : 0;
      setIva(n > 0 ? nIvaActual.toFixed(2) : "");
    }

    if (tipoRentaSel && !retRentaManual) {
      setRetRenta(
        n > 0 ? calcularRetencion(n, tipoRentaSel.porcentaje).toFixed(2) : "",
      );
    }
    if (tipoIvaSel && !retIvaManual) {
      setRetIva(
        nIvaActual > 0
          ? calcularRetencion(nIvaActual, tipoIvaSel.porcentaje).toFixed(2)
          : "",
      );
    }
  }

  function onIva(valor: string) {
    setIvaTocado(true);
    setIva(valor);
    const n = Number(valor) || 0;
    if (tipoIvaSel && !retIvaManual) {
      setRetIva(
        n > 0 ? calcularRetencion(n, tipoIvaSel.porcentaje).toFixed(2) : "",
      );
    }
  }

  function onTipoRenta(id: string) {
    setRetRentaTipoId(id);
    setRetRentaManual(false);
    const tipo = tiposRenta.find((t) => String(t.id) === id) ?? null;
    setRetRenta(
      tipo && nSub > 0 ? calcularRetencion(nSub, tipo.porcentaje).toFixed(2) : "",
    );
  }

  function onTipoIva(id: string) {
    setRetIvaTipoId(id);
    setRetIvaManual(false);
    const tipo = tiposIva.find((t) => String(t.id) === id) ?? null;
    setRetIva(
      tipo && nIva > 0 ? calcularRetencion(nIva, tipo.porcentaje).toFixed(2) : "",
    );
  }

  return (
    <form action={formAction} className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <Card>
        <CardContent className="grid gap-4 p-5 sm:grid-cols-2">
          {estado.error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive sm:col-span-2"
            >
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              <span>{estado.error}</span>
            </div>
          )}

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="proveedorId">Proveedor</Label>
            <Select id="proveedorId" name="proveedorId" defaultValue="0">
              <option value="0">Sin proveedor identificado</option>
              {proveedores.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.razonSocial} · {p.identificacion}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tipoComprobante">Tipo de comprobante</Label>
            <Select
              id="tipoComprobante"
              name="tipoComprobante"
              defaultValue="FACTURA"
            >
              <option value="FACTURA">Factura</option>
              <option value="NOTA_VENTA">Nota de venta</option>
              <option value="LIQUIDACION_COMPRA">Liquidación de compra</option>
              <option value="NOTA_CREDITO">Nota de crédito (reverso)</option>
              <option value="NOTA_DEBITO">Nota de débito</option>
              <option value="OTRO">Otro</option>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="formaPago">Forma de pago</Label>
            <Select id="formaPago" name="formaPago" defaultValue="CREDITO">
              <option value="CREDITO">Crédito (por pagar)</option>
              <option value="CAJA">Caja (efectivo)</option>
              <option value="BANCO">Banco</option>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="numeroComprobante">Número de comprobante</Label>
            <Input
              id="numeroComprobante"
              name="numeroComprobante"
              defaultValue={numeroSugerido}
              className="font-mono"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fecha">Fecha de emisión</Label>
            <Input
              id="fecha"
              name="fecha"
              type="date"
              defaultValue={fechaHoy}
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="estado">Estado</Label>
            <Select id="estado" name="estado" defaultValue="PENDIENTE">
              <option value="PENDIENTE">Pendiente de contabilizar</option>
              <option value="CONTABILIZADA">Contabilizada</option>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sustento">Sustento tributario</Label>
            <Select
              id="sustento"
              name="sustento"
              defaultValue={SUSTENTO_TRIBUTARIO_DEFECTO}
            >
              {SUSTENTOS_TRIBUTARIOS.map((s) => (
                <option key={s.codigo} value={etiquetaSustento(s)}>
                  {etiquetaSustento(s)}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="subtotal">Subtotal (sin IVA)</Label>
            <Input
              id="subtotal"
              name="subtotal"
              type="number"
              step="0.01"
              min="0.01"
              inputMode="decimal"
              placeholder="0.00"
              value={subtotal}
              onChange={(e) => onSubtotal(e.target.value)}
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="iva">IVA (15%)</Label>
            <Input
              id="iva"
              name="iva"
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              placeholder="0.00"
              value={iva}
              onChange={(e) => onIva(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="retRentaTipoId">Tipo de retención de renta</Label>
            <Select
              id="retRentaTipoId"
              name="retRentaTipoId"
              value={retRentaTipoId}
              onChange={(e) => onTipoRenta(e.target.value)}
            >
              <option value="0">Sin retención de renta</option>
              {tiposRenta.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.codigo} · {t.descripcion} ({porcentajeTexto(t.porcentaje)})
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="retRenta">Monto retenido de renta</Label>
            <Input
              id="retRenta"
              name="retRenta"
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              placeholder="0.00"
              value={retRenta}
              onChange={(e) => {
                setRetRentaManual(true);
                setRetRenta(e.target.value);
              }}
            />
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              {tipoRentaSel
                ? `Sugerido: ${porcentajeTexto(tipoRentaSel.porcentaje)} de ${money(nSub)} = ${money(calcularRetencion(nSub, tipoRentaSel.porcentaje))}. Puedes editarlo.`
                : "Elige un tipo para calcularlo sobre el subtotal."}
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="retIvaTipoId">Tipo de retención de IVA</Label>
            <Select
              id="retIvaTipoId"
              name="retIvaTipoId"
              value={retIvaTipoId}
              onChange={(e) => onTipoIva(e.target.value)}
            >
              <option value="0">Sin retención de IVA</option>
              {tiposIva.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.codigo} · {t.descripcion} ({porcentajeTexto(t.porcentaje)})
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="retIva">Monto retenido de IVA</Label>
            <Input
              id="retIva"
              name="retIva"
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              placeholder="0.00"
              value={retIva}
              onChange={(e) => {
                setRetIvaManual(true);
                setRetIva(e.target.value);
              }}
            />
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              {tipoIvaSel
                ? `Sugerido: ${porcentajeTexto(tipoIvaSel.porcentaje)} del IVA (${money(nIva)}) = ${money(calcularRetencion(nIva, tipoIvaSel.porcentaje))}. Puedes editarlo.`
                : "Elige un tipo para calcularlo sobre el IVA."}
            </p>
          </div>

          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              name="deducible"
              defaultChecked
              className="size-4 rounded border-input accent-[var(--primary)]"
            />
            Gasto deducible para renta
          </label>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="observacion">Observación</Label>
            <Textarea
              id="observacion"
              name="observacion"
              placeholder="Detalle opcional del comprobante…"
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4">
        <Card>
          <CardContent className="flex flex-col gap-2.5 p-5 text-sm">
            <p className="text-xs font-medium text-muted-foreground">
              Resumen del comprobante
            </p>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="font-mono tabular-nums">{money(nSub)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">IVA</span>
              <span className="font-mono tabular-nums">{money(nIva)}</span>
            </div>
            <div className="my-1 h-px bg-border" />
            <div className="flex justify-between text-base font-semibold">
              <span>Total</span>
              <span className="font-mono tabular-nums">{money(total)}</span>
            </div>
            <div className="mt-1 flex justify-between text-xs text-muted-foreground">
              <span>
                Retención de renta
                {tipoRentaSel ? ` (${porcentajeTexto(tipoRentaSel.porcentaje)})` : ""}
              </span>
              <span className="font-mono tabular-nums">− {money(nRetRenta)}</span>
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>
                Retención de IVA
                {tipoIvaSel ? ` (${porcentajeTexto(tipoIvaSel.porcentaje)})` : ""}
              </span>
              <span className="font-mono tabular-nums">− {money(nRetIva)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-sm font-medium">
              <span>Neto a pagar</span>
              <span className="font-mono tabular-nums">{money(neto)}</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              El total es subtotal + IVA. Las retenciones que aplicas al
              proveedor se registran como retenciones por pagar y se descuentan
              al momento del pago.
            </p>
          </CardContent>
        </Card>

        <div className="flex items-center gap-2">
          <Button type="submit" disabled={pendiente} className="flex-1">
            {pendiente ? <Loader2 className="animate-spin" /> : <Save />}
            {pendiente ? "Guardando…" : "Guardar compra"}
          </Button>
          <Link
            href={`/empresa/${empresaId}/compras`}
            className={buttonVariants({ variant: "outline" })}
          >
            <ArrowLeft />
            Cancelar
          </Link>
        </div>
      </div>
    </form>
  );
}
