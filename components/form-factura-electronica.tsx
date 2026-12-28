"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  Plus,
  Send,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import {
  emitirFacturaElectronicaAction,
  type EstadoEmisionFactura,
} from "@/app/actions/facturacion";
import {
  OPCIONES_FORMA_PAGO,
  OPCIONES_IVA,
  calcularTotalesFactura,
  opcionIva,
} from "@/lib/facturacion/calculos";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { money } from "@/lib/format";

export type ClienteFacturaOpcion = {
  id: number;
  razonSocial: string;
  identificacion: string;
  tipoIdentificacion: string;
  correo: string | null;
  direccion: string | null;
};

type LineaForm = {
  key: number;
  codigoPrincipal: string;
  descripcion: string;
  cantidad: string;
  precioUnitario: string;
  descuento: string;
  codigoPorcentajeIva: string;
};

let secuenciaLinea = 1;
function nuevaLinea(): LineaForm {
  return {
    key: secuenciaLinea++,
    codigoPrincipal: "",
    descripcion: "",
    cantidad: "1",
    precioUnitario: "",
    descuento: "0",
    codigoPorcentajeIva: "4",
  };
}

export function FormFacturaElectronica({
  empresaId,
  clientes,
  fechaHoy,
  ambienteSri,
  establecimiento,
  puntoEmision,
}: {
  empresaId: number;
  clientes: ClienteFacturaOpcion[];
  fechaHoy: string;
  ambienteSri: string;
  establecimiento: string;
  puntoEmision: string;
}) {
  const accion = emitirFacturaElectronicaAction.bind(null, empresaId);
  const [estado, formAction, pendiente] = useActionState<
    EstadoEmisionFactura,
    FormData
  >(accion, {});

  const [comprador, setComprador] = useState("consumidor");
  const [fechaEmision, setFechaEmision] = useState(fechaHoy);
  const [formaPago, setFormaPago] = useState("01");
  const [propina, setPropina] = useState("0");
  const [lineas, setLineas] = useState<LineaForm[]>([nuevaLinea()]);

  const lineasNumericas = useMemo(
    () =>
      lineas.map((l) => ({
        codigoPrincipal: l.codigoPrincipal,
        descripcion: l.descripcion,
        cantidad: Number(l.cantidad) || 0,
        precioUnitario: Number(l.precioUnitario) || 0,
        descuento: Number(l.descuento) || 0,
        codigoPorcentajeIva: l.codigoPorcentajeIva,
      })),
    [lineas],
  );
  const totales = useMemo(
    () => calcularTotalesFactura(lineasNumericas, Number(propina) || 0),
    [lineasNumericas, propina],
  );

  const detallesJson = JSON.stringify(
    lineas.map((l) => ({
      codigoPrincipal: l.codigoPrincipal.trim(),
      descripcion: l.descripcion.trim(),
      cantidad: Number(l.cantidad),
      precioUnitario: Number(l.precioUnitario),
      descuento: Number(l.descuento) || 0,
      codigoPorcentajeIva: l.codigoPorcentajeIva,
    })),
  );

  function actualizarLinea(key: number, campo: keyof LineaForm, valor: string) {
    setLineas((prev) =>
      prev.map((l) => (l.key === key ? { ...l, [campo]: valor } : l)),
    );
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[1.4fr_0.6fr]">
      <form action={formAction} className="flex flex-col gap-4">
        <input type="hidden" name="detallesJson" value={detallesJson} />

        {estado.error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
          >
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
            <span className="flex-1">{estado.error}</span>
          </div>
        )}
        {estado.ok && (
          <div
            role="status"
            className="flex flex-col gap-2 rounded-lg border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] px-3 py-2.5 text-xs text-foreground"
          >
            <p className="flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="size-3.5 text-[var(--success)]" />
              {estado.mensaje ?? "Factura emitida correctamente."}
            </p>
            {estado.facturaId && (
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/empresa/${empresaId}/facturacion`}
                  className="font-medium text-primary underline-offset-2 hover:underline"
                >
                  Ver facturas emitidas
                </Link>
                <a
                  href={`/empresa/${empresaId}/facturacion/${estado.facturaId}/ride`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-primary underline-offset-2 hover:underline"
                >
                  Abrir RIDE PDF
                </a>
              </div>
            )}
          </div>
        )}

        <Card>
          <CardContent className="p-5">
            <h2 className="text-sm font-semibold tracking-tight">Comprador</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Elige un cliente registrado o emite a consumidor final.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="fact-comprador">Cliente</Label>
                <Select
                  id="fact-comprador"
                  name="comprador"
                  value={comprador}
                  onChange={(e) => setComprador(e.target.value)}
                  required
                >
                  <option value="consumidor">
                    Consumidor final · 9999999999999
                  </option>
                  {clientes.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.razonSocial} · {c.tipoIdentificacion} {c.identificacion}
                    </option>
                  ))}
                </Select>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  Consumidor final: máximo USD 50.00 por factura (regla SRI).
                  Para montos mayores, selecciona o crea un cliente con RUC o
                  cédula.
                </p>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="fact-fecha">Fecha de emisión</Label>
                <Input
                  id="fact-fecha"
                  name="fechaEmision"
                  type="date"
                  value={fechaEmision}
                  onChange={(e) => setFechaEmision(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="fact-forma-pago">Forma de pago</Label>
                <Select
                  id="fact-forma-pago"
                  name="formaPago"
                  value={formaPago}
                  onChange={(e) => setFormaPago(e.target.value)}
                >
                  {OPCIONES_FORMA_PAGO.map((f) => (
                    <option key={f.codigo} value={f.codigo}>
                      {f.codigo} · {f.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold tracking-tight">
                  Detalle de la factura
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Agrega los productos o servicios; el IVA y los totales se
                  calculan automáticamente.
                </p>
              </div>
              <Badge variant="outline">
                <FileText className="size-3" />
                {ambienteSri === "2" ? "Producción" : "Pruebas"} ·{" "}
                {establecimiento}-{puntoEmision}
              </Badge>
            </div>

            <div className="mt-4 hidden gap-2 text-[11px] font-medium text-muted-foreground md:grid md:grid-cols-[90px_minmax(160px,1fr)_80px_110px_90px_150px_36px]">
              <span>Código</span>
              <span>Descripción</span>
              <span>Cantidad</span>
              <span>P. unitario</span>
              <span>Descuento</span>
              <span>IVA</span>
              <span />
            </div>

            <div className="mt-2 flex flex-col gap-2">
              {lineas.map((linea, idx) => {
                const calculada = totales.lineas[idx];
                return (
                  <div
                    key={linea.key}
                    className="grid gap-2 rounded-lg border border-border p-3 md:grid-cols-[90px_minmax(160px,1fr)_80px_110px_90px_150px_36px] md:items-center md:border-0 md:p-0"
                  >
                    <Input
                      aria-label="Código del ítem"
                      placeholder="Código"
                      value={linea.codigoPrincipal}
                      onChange={(e) =>
                        actualizarLinea(
                          linea.key,
                          "codigoPrincipal",
                          e.target.value,
                        )
                      }
                      maxLength={25}
                    />
                    <Input
                      aria-label="Descripción"
                      placeholder="Descripción del producto o servicio"
                      value={linea.descripcion}
                      onChange={(e) =>
                        actualizarLinea(linea.key, "descripcion", e.target.value)
                      }
                      maxLength={300}
                      required
                    />
                    <Input
                      aria-label="Cantidad"
                      type="number"
                      min="0.000001"
                      step="any"
                      value={linea.cantidad}
                      onChange={(e) =>
                        actualizarLinea(linea.key, "cantidad", e.target.value)
                      }
                      required
                    />
                    <Input
                      aria-label="Precio unitario"
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={linea.precioUnitario}
                      onChange={(e) =>
                        actualizarLinea(
                          linea.key,
                          "precioUnitario",
                          e.target.value,
                        )
                      }
                      required
                    />
                    <Input
                      aria-label="Descuento"
                      type="number"
                      min="0"
                      step="0.01"
                      value={linea.descuento}
                      onChange={(e) =>
                        actualizarLinea(linea.key, "descuento", e.target.value)
                      }
                    />
                    <Select
                      aria-label="IVA"
                      value={linea.codigoPorcentajeIva}
                      onChange={(e) =>
                        actualizarLinea(
                          linea.key,
                          "codigoPorcentajeIva",
                          e.target.value,
                        )
                      }
                    >
                      {OPCIONES_IVA.map((o) => (
                        <option key={o.codigo} value={o.codigo}>
                          {o.label}
                        </option>
                      ))}
                    </Select>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Eliminar línea"
                      disabled={lineas.length === 1}
                      onClick={() =>
                        setLineas((prev) =>
                          prev.filter((l) => l.key !== linea.key),
                        )
                      }
                    >
                      <Trash2 className="text-destructive" />
                    </Button>
                    <p className="text-[11px] text-muted-foreground md:col-span-7">
                      Línea {idx + 1}: {money(calculada?.total ?? 0)} (subtotal{" "}
                      {money(calculada?.subtotal ?? 0)} ·{" "}
                      {opcionIva(linea.codigoPorcentajeIva).label})
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLineas((prev) => [...prev, nuevaLinea()])}
              >
                <Plus />
                Agregar línea
              </Button>
              <div className="flex items-center gap-2">
                <Label htmlFor="fact-propina" className="text-xs">
                  Propina
                </Label>
                <Input
                  id="fact-propina"
                  name="propina"
                  type="number"
                  min="0"
                  step="0.01"
                  value={propina}
                  onChange={(e) => setPropina(e.target.value)}
                  className="h-8 w-24"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <Link
            href={`/empresa/${empresaId}/facturacion`}
            className="inline-flex h-9 items-center rounded-lg px-3 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            Cancelar
          </Link>
          <Button type="submit" disabled={pendiente}>
            {pendiente ? <Loader2 className="animate-spin" /> : <Send />}
            {pendiente ? "Firmando y enviando al SRI…" : "Emitir factura electrónica"}
          </Button>
        </div>
      </form>

      <div className="flex flex-col gap-4">
        <Card>
          <CardContent className="p-5">
            <h2 className="text-sm font-semibold tracking-tight">Resumen</h2>
            <dl className="mt-4 flex flex-col gap-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="font-mono">{money(totales.subtotal)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Descuento</dt>
                <dd className="font-mono">{money(totales.descuento)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">IVA</dt>
                <dd className="font-mono">{money(totales.iva)}</dd>
              </div>
              {totales.propina > 0 && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Propina</dt>
                  <dd className="font-mono">{money(totales.propina)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-3 border-t border-border pt-2.5 text-base font-semibold">
                <dt>Total</dt>
                <dd className="font-mono">{money(totales.total)}</dd>
              </div>
            </dl>
            {totales.porTarifa.length > 0 && (
              <div className="mt-4 flex flex-col gap-1.5 border-t border-border pt-3 text-[11px] text-muted-foreground">
                {totales.porTarifa.map((g) => (
                  <div key={`${g.codigo}-${g.tarifa}`} className="flex justify-between">
                    <span>
                      {opcionIva(g.codigo).label} · base {money(g.baseImponible)}
                    </span>
                    <span className="font-mono">{money(g.valor)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 text-xs leading-relaxed text-muted-foreground">
            <p className="font-medium text-foreground">Al emitir</p>
            <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-4">
              <li>Se genera el XML y se firma con el certificado .p12 de la empresa.</li>
              <li>Se envía al SRI y se consulta la autorización automáticamente.</li>
              <li>Si se autoriza, podrás descargar el RIDE PDF y el XML.</li>
              <li>La factura queda registrada en el listado con su estado SRI.</li>
            </ul>
            <a
              href={`/empresa/${empresaId}/firma-electronica`}
              className="mt-3 inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              Revisar certificado y configuración
              <ArrowRight className="size-3.5" />
            </a>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
