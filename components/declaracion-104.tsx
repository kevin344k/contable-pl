import type * as React from "react";
import {
  Calculator,
  HandCoins,
  Info,
  Landmark,
  Receipt,
} from "lucide-react";
import type { DocumentoDeclaracion } from "@/lib/declaraciones/calcular";
import {
  SECCION_CASILLERO_LABEL,
  resultadoDeclaracion,
  valorCasillero,
  type Casillero,
  type ResumenDeclaracion104,
  type SeccionCasillero,
} from "@/lib/declaraciones-sri";
import { cn, fechaCorta, money } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const SECCIONES: SeccionCasillero[] = [
  "VENTAS",
  "COMPRAS",
  "RETENCIONES",
  "RESULTADO",
];

function fechaISO(valor: string) {
  const [anio, mes, dia] = valor.split("-");
  return dia && mes && anio ? `${dia}/${mes}/${anio}` : valor;
}

function TarjetaResumen({
  label,
  value,
  sub,
  icon,
  destacada = false,
  tono = "primary",
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  destacada?: boolean;
  tono?: "primary" | "teal";
}) {
  return (
    <Card className={cn(destacada && "border-primary/25")}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <span
            className={cn(
              "grid size-8 shrink-0 place-items-center rounded-lg",
              tono === "teal"
                ? "bg-[color-mix(in_oklch,var(--success)_15%,transparent)] text-[var(--success)]"
                : "bg-primary/10 text-primary",
            )}
          >
            {icon}
          </span>
        </div>
        <p className="mt-2 font-mono text-xl font-semibold tracking-tight tabular-nums">
          {value}
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          {sub}
        </p>
      </CardContent>
    </Card>
  );
}

/**
 * Resumen visual del Formulario 104 (IVA): tarjetas de totales y tabla de
 * casilleros agrupada por secciones. Sirve tanto para el cálculo en vivo como
 * para la foto congelada de una declaración guardada.
 */
export function Declaracion104Resumen({
  casilleros,
  resumen,
  congelado = false,
}: {
  casilleros: Casillero[];
  resumen: ResumenDeclaracion104;
  congelado?: boolean;
}) {
  const totales = resumen.totales;
  const resultado = resultadoDeclaracion(totales);

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <TarjetaResumen
          label="IVA generado en ventas"
          value={money(totales.ivaGenerado)}
          sub={`${resumen.ventas.documentos} venta${resumen.ventas.documentos === 1 ? "" : "s"} · base ${money(totales.baseVentas)}`}
          icon={<Landmark className="size-4" />}
        />
        <TarjetaResumen
          label="IVA crédito"
          value={money(totales.ivaCredito)}
          sub={`${resumen.compras.documentos} compra${resumen.compras.documentos === 1 ? "" : "s"} · ${resumen.gastos.documentos} gasto${resumen.gastos.documentos === 1 ? "" : "s"}`}
          icon={<Receipt className="size-4" />}
        />
        <TarjetaResumen
          label="Retenciones netas de IVA"
          value={money(totales.retencionesNetas)}
          sub={`Sufridas ${money(totales.retIvaSufrida)} · practicadas ${money(totales.retIvaPracticada)}`}
          icon={<HandCoins className="size-4" />}
        />
        <TarjetaResumen
          label={resultado.etiqueta}
          value={money(resultado.valor)}
          sub={`Vencimiento SRI: ${fechaISO(resumen.vencimiento)}`}
          icon={<Calculator className="size-4" />}
          destacada
          tono={resultado.esCredito ? "teal" : "primary"}
        />
      </div>

      <Card className="mt-4 overflow-hidden">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Casilleros del Formulario 104</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Ventas, IVA crédito, retenciones y liquidación del período.
            </p>
          </div>
          <Badge variant={congelado ? "success" : "default"}>
            {congelado ? "Valores guardados" : "Cálculo en vivo"}
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Concepto</TableHead>
                <TableHead className="text-right">Base imponible</TableHead>
                <TableHead className="text-right">Valor</TableHead>
              </TableRow>
            </TableHeader>
            {SECCIONES.map((seccion) => {
              const filas = casilleros.filter((c) => c.seccion === seccion);
              if (filas.length === 0) return null;
              return (
                <TableBody key={seccion}>
                  <TableRow className="border-border/70 bg-muted/40 hover:bg-muted/40">
                    <TableCell
                      colSpan={3}
                      className="py-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
                    >
                      {SECCION_CASILLERO_LABEL[seccion]}
                    </TableCell>
                  </TableRow>
                  {filas.map((fila, i) => {
                    const esTotal = fila.operacion === "total";
                    const esResultado =
                      fila.seccion === "RESULTADO" && esTotal;
                    return (
                      <TableRow
                        key={`${seccion}-${i}`}
                        className={cn(
                          esTotal && "bg-muted/25 font-semibold hover:bg-muted/40",
                          esResultado && "bg-primary/5 hover:bg-primary/10",
                        )}
                      >
                        <TableCell
                          className={cn(
                            "text-[13px]",
                            esResultado && "font-semibold text-foreground",
                          )}
                        >
                          {fila.etiqueta}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          {fila.base === null ? (
                            <span className="text-muted-foreground">—</span>
                          ) : (
                            money(fila.base)
                          )}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-right font-mono text-xs tabular-nums whitespace-nowrap",
                            fila.operacion === "resta" &&
                              "text-destructive",
                            esResultado && "text-sm font-semibold text-primary",
                          )}
                        >
                          {valorCasillero(fila)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              );
            })}
          </Table>
        </CardContent>
      </Card>

      <p className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        {congelado
          ? "Valores congelados al momento de registrar la declaración como presentada; no cambian aunque después se editen documentos del período."
          : "Cálculo en vivo a partir de ventas, compras y gastos no anulados del período. Borrador preliminar sujeto a revisión del contador; el envío automático al SRI se implementará en una fase posterior."}
      </p>
    </div>
  );
}

function TablaDocumentos({
  titulo,
  filas,
  tipo,
}: {
  titulo: string;
  filas: DocumentoDeclaracion[];
  tipo: "venta" | "compra" | "gasto";
}) {
  const esGasto = tipo === "gasto";
  return (
    <div>
      <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
        {titulo} ({filas.length})
      </h3>
      {filas.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Sin documentos en el período.
        </p>
      ) : (
        <div className="rounded-xl border border-border/70">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Fecha</TableHead>
                {esGasto ? (
                  <>
                    <TableHead>Categoría</TableHead>
                    <TableHead>Concepto</TableHead>
                  </>
                ) : (
                  <>
                    <TableHead>Comprobante</TableHead>
                    <TableHead>
                      {tipo === "venta" ? "Cliente" : "Proveedor"}
                    </TableHead>
                  </>
                )}
                <TableHead className="text-right">Base</TableHead>
                <TableHead className="text-right">IVA</TableHead>
                {!esGasto && (
                  <TableHead className="text-right">Ret. IVA</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filas.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                    {fechaCorta(d.fecha)}
                  </TableCell>
                  {esGasto ? (
                    <>
                      <TableCell className="text-xs">{d.categoria}</TableCell>
                      <TableCell className="text-xs">{d.tercero}</TableCell>
                    </>
                  ) : (
                    <>
                      <TableCell className="font-mono text-xs">
                        {d.numero}
                      </TableCell>
                      <TableCell className="text-xs">{d.tercero}</TableCell>
                    </>
                  )}
                  <TableCell className="text-right font-mono text-xs tabular-nums whitespace-nowrap">
                    {money(d.base)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums whitespace-nowrap">
                    {money(d.iva)}
                  </TableCell>
                  {!esGasto && (
                    <TableCell className="text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      {d.retIva > 0 ? (
                        money(d.retIva)
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

/** Listado desplegable de los documentos que alimentan el cálculo en vivo. */
export function DocumentosDeclaracion104({
  documentos,
}: {
  documentos: {
    ventas: DocumentoDeclaracion[];
    compras: DocumentoDeclaracion[];
    gastos: DocumentoDeclaracion[];
  };
}) {
  const total =
    documentos.ventas.length +
    documentos.compras.length +
    documentos.gastos.length;
  return (
    <details className="glass mb-5 rounded-2xl">
      <summary className="cursor-pointer list-none px-5 py-4 text-sm font-medium transition-colors hover:text-primary [&::-webkit-details-marker]:hidden">
        Documentos considerados en el cálculo
        <span className="ml-2 text-xs font-normal text-muted-foreground">
          {total} documento{total === 1 ? "" : "s"} · {documentos.ventas.length}{" "}
          ventas · {documentos.compras.length} compras ·{" "}
          {documentos.gastos.length} gastos
        </span>
      </summary>
      <div className="flex flex-col gap-5 border-t border-border/60 px-5 py-4">
        <TablaDocumentos
          titulo="Ventas"
          filas={documentos.ventas}
          tipo="venta"
        />
        <TablaDocumentos
          titulo="Compras"
          filas={documentos.compras}
          tipo="compra"
        />
        <TablaDocumentos
          titulo="Gastos"
          filas={documentos.gastos}
          tipo="gasto"
        />
      </div>
    </details>
  );
}
