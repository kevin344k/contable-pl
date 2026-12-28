import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  FileDown,
  FileSpreadsheet,
  History,
  Info,
  Search,
} from "lucide-react";
import { requireEmpresaContabilidad } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AccionesDeclaracion } from "@/components/acciones-declaracion";
import {
  Declaracion104Resumen,
  DocumentosDeclaracion104,
} from "@/components/declaracion-104";
import { calcularFormulario104 } from "@/lib/declaraciones/calcular";
import {
  ESTADO_DECLARACION_LABEL,
  FORMULARIO_104,
  TIPO_DECLARACION_LABEL,
  parsePeriodo,
  periodoAnterior,
  periodoDeFecha,
  periodoLabel,
  periodoSiguiente,
  resultadoDeclaracion,
  type Casillero,
  type EstadoDeclaracionValor,
  type ResumenDeclaracion104,
  type TipoDeclaracionValor,
} from "@/lib/declaraciones-sri";
import { vencimientoParaPeriodo } from "@/lib/sri";
import { ahoraEcuador } from "@/lib/tiempo";
import { fechaCorta, fechaInput, money } from "@/lib/format";

export const metadata: Metadata = { title: "Declaraciones SRI" };

function fechaISO(valor: string) {
  const [anio, mes, dia] = valor.split("-");
  return dia && mes && anio ? `${dia}/${mes}/${anio}` : valor;
}

function fechaHoraEcuador(valor: Date) {
  return new Intl.DateTimeFormat("es-EC", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Guayaquil",
  }).format(valor);
}

function etiquetaVencimiento(diasRestantes: number) {
  if (diasRestantes < 0) {
    const dias = Math.abs(diasRestantes);
    return `Vencido hace ${dias} ${dias === 1 ? "día" : "días"}`;
  }
  if (diasRestantes === 0) return "Vence hoy";
  return `Vence en ${diasRestantes} ${diasRestantes === 1 ? "día" : "días"}`;
}

export default async function DeclaracionesSriPage({
  params,
  searchParams,
}: {
  params: Promise<{ empresa: string }>;
  searchParams: Promise<{ periodo?: string }>;
}) {
  const { empresa } = await params;
  const sp = await searchParams;
  const { empresa: emp, esContador } = await requireEmpresaContabilidad(empresa);
  if (!esContador) notFound();

  const hoy = ahoraEcuador();
  const periodoActual = periodoDeFecha(hoy);
  const periodo =
    sp.periodo && parsePeriodo(sp.periodo)
      ? sp.periodo
      : periodoAnterior(periodoActual);
  const p = parsePeriodo(periodo);
  if (!p) notFound();

  const [calculo, declaracionesPeriodo, historial] = await Promise.all([
    calcularFormulario104(emp.id, periodo, emp.identificacion),
    prisma.declaracionSri.findMany({
      where: {
        empresaId: emp.id,
        formulario: FORMULARIO_104,
        periodo,
      },
      orderBy: { id: "desc" },
    }),
    prisma.declaracionSri.findMany({
      where: { empresaId: emp.id, formulario: FORMULARIO_104 },
      orderBy: [{ periodo: "desc" }, { id: "desc" }],
      take: 60,
    }),
  ]);
  if (!calculo) notFound();

  const borrador =
    declaracionesPeriodo.find((d) => d.estado === "BORRADOR") ?? null;
  const ultimaPresentada =
    declaracionesPeriodo.find((d) => d.estado === "PRESENTADA") ?? null;
  const congelado = !borrador && Boolean(ultimaPresentada);

  const casillerosVista: Casillero[] = congelado
    ? (ultimaPresentada!.casilleros as unknown as Casillero[])
    : calculo.casilleros;
  const resumenVista: ResumenDeclaracion104 = congelado
    ? (ultimaPresentada!.resumen as unknown as ResumenDeclaracion104)
    : calculo.resumen;

  const venc = vencimientoParaPeriodo(emp.identificacion, p.anio, p.mes, hoy);
  const vencBadge =
    venc.semaforo === "vencido"
      ? "destructive"
      : venc.semaforo === "alerta"
        ? "warning"
        : "success";
  const base = `/empresa/${emp.id}/declaraciones-sri`;
  const fechaHoy = fechaInput(hoy);

  return (
    <div>
      <PageHeader
        titulo="Declaraciones SRI"
        descripcion="Preparación del Formulario 104 (IVA) por período mensual a partir de ventas, compras, gastos y retenciones de la empresa."
      />

      <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" />
        <p>
          <span className="font-semibold text-foreground">
            Formulario 104 (IVA) · Fase 1.
          </span>{" "}
          El cálculo es un borrador preliminar sujeto a revisión del contador.
          Aquí puedes guardar el borrador y registrar la declaración cuando ya
          la hayas presentado en el portal del SRI; el envío automático al SRI
          se implementará en una fase posterior.
        </p>
      </div>

      <Card className="mb-4">
        <CardContent className="flex flex-col gap-4 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
            <form method="get" className="flex flex-wrap items-end gap-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="periodo">Período mensual</Label>
                <Input
                  id="periodo"
                  name="periodo"
                  type="month"
                  defaultValue={periodo}
                  max={periodoActual}
                  className="w-[180px]"
                />
              </div>
              <Button type="submit" variant="outline" size="sm">
                <Search />
                Consultar
              </Button>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`${base}?periodo=${periodoAnterior(periodo)}`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <ChevronLeft />
                Mes anterior
              </Link>
              {periodo < periodoActual && (
                <Link
                  href={`${base}?periodo=${periodoSiguiente(periodo)}`}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Mes siguiente
                  <ChevronRight />
                </Link>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border/60 pt-3 text-xs text-muted-foreground">
            <CalendarClock className="size-4 text-primary" />
            <span>
              Período{" "}
              <strong className="text-foreground">
                {periodoLabel(periodo, true)}
              </strong>
            </span>
            <span className="hidden sm:inline">·</span>
            <span>
              Vencimiento SRI:{" "}
              <strong className="font-mono text-foreground">
                {fechaISO(calculo.resumen.vencimiento)}
              </strong>
            </span>
            <Badge variant={vencBadge}>
              {etiquetaVencimiento(venc.diasRestantes)}
            </Badge>
          </div>
        </CardContent>
      </Card>

      <Card className="mb-4">
        <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold tracking-tight">
                Estado del período
              </h2>
              {borrador ? (
                <>
                  <Badge variant="warning">Borrador guardado</Badge>
                  <Badge variant="outline">
                    {TIPO_DECLARACION_LABEL[
                      borrador.tipo as TipoDeclaracionValor
                    ] ?? borrador.tipo}
                  </Badge>
                </>
              ) : ultimaPresentada ? (
                <>
                  <Badge variant="success">
                    {ESTADO_DECLARACION_LABEL[
                      ultimaPresentada.estado as EstadoDeclaracionValor
                    ] ?? ultimaPresentada.estado}
                  </Badge>
                  <Badge variant="outline">
                    {TIPO_DECLARACION_LABEL[
                      ultimaPresentada.tipo as TipoDeclaracionValor
                    ] ?? ultimaPresentada.tipo}
                  </Badge>
                </>
              ) : (
                <Badge variant="muted">Sin declaración guardada</Badge>
              )}
            </div>

            {borrador ? (
              <div className="mt-1.5 max-w-2xl text-xs leading-relaxed text-muted-foreground">
                <p>
                  Guardado el{" "}
                  <span className="font-medium text-foreground">
                    {fechaHoraEcuador(borrador.updatedAt)}
                  </span>
                  . Los valores mostrados se recalculan en vivo con los
                  documentos actuales del período; pulsa «Actualizar borrador»
                  para guardar los cambios.
                </p>
                {borrador.tipo === "SUSTITUTIVA" && ultimaPresentada && (
                  <p className="mt-1">
                    Sustitutiva de la declaración{" "}
                    <span className="font-medium text-foreground">
                      N.º {ultimaPresentada.numeroDeclaracion ?? "—"}
                    </span>{" "}
                    presentada el{" "}
                    {ultimaPresentada.fechaPresentacion
                      ? fechaCorta(ultimaPresentada.fechaPresentacion)
                      : "—"}
                    . Al registrarla como presentada reemplazará a la anterior.
                  </p>
                )}
              </div>
            ) : ultimaPresentada ? (
              <div className="mt-1.5 max-w-2xl text-xs leading-relaxed text-muted-foreground">
                <p>
                  Declaración{" "}
                  <span className="font-mono text-foreground">
                    N.º {ultimaPresentada.numeroDeclaracion ?? "—"}
                  </span>{" "}
                  · Presentada el{" "}
                  <span className="font-medium text-foreground">
                    {ultimaPresentada.fechaPresentacion
                      ? fechaCorta(ultimaPresentada.fechaPresentacion)
                      : "—"}
                  </span>
                  . Los valores mostrados son los congelados al momento de
                  presentar.
                </p>
                {ultimaPresentada.observacion && (
                  <p className="mt-1">
                    Observación:{" "}
                    <span className="text-foreground">
                      {ultimaPresentada.observacion}
                    </span>
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-muted-foreground">
                Aún no hay borrador ni declaración presentada para este período.
                Puedes guardar un borrador o registrar directamente la
                declaración como presentada cuando la hayas presentado en el
                SRI.
              </p>
            )}
          </div>

          <AccionesDeclaracion
            empresaId={emp.id}
            periodo={periodo}
            borrador={
              borrador
                ? {
                    id: borrador.id,
                    tipo: borrador.tipo as "ORIGINAL" | "SUSTITUTIVA",
                  }
                : null
            }
            tienePresentada={Boolean(ultimaPresentada)}
            fechaHoy={fechaHoy}
          />
        </CardContent>
      </Card>

      <Declaracion104Resumen
        casilleros={casillerosVista}
        resumen={resumenVista}
        congelado={congelado}
      />

      {!congelado && (
        <div className="mt-4">
          <DocumentosDeclaracion104 documentos={calculo.documentos} />
        </div>
      )}

      <Card className="mt-5 overflow-hidden">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <History className="size-4 text-muted-foreground" />
              Historial de declaraciones 104
            </CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Borradores y declaraciones presentadas de todos los períodos.
              {historial.length > 0 &&
                " Los borradores muestran los valores guardados por última vez."}
            </p>
          </div>
          <Badge variant="outline">
            {historial.length} registro{historial.length === 1 ? "" : "s"}
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          {historial.length === 0 ? (
            <p className="px-5 pb-5 text-xs text-muted-foreground">
              Aún no hay declaraciones guardadas para esta empresa. Guarda un
              borrador del período para verlo aquí.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Período</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>N.º declaración</TableHead>
                  <TableHead>Fecha presentación</TableHead>
                  <TableHead className="text-right">Resultado</TableHead>
                  <TableHead className="text-right">Archivos</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {historial.map((d) => {
                  const res = resultadoDeclaracion({
                    valorAPagar: Number(d.valorAPagar),
                    creditoTributario: Number(d.creditoTributario),
                  });
                  const esBorrador = d.estado === "BORRADOR";
                  return (
                    <TableRow key={d.id}>
                      <TableCell>
                        <Link
                          href={`${base}?periodo=${d.periodo}`}
                          className="font-mono text-xs font-medium text-primary hover:underline"
                        >
                          {d.periodo}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            d.tipo === "SUSTITUTIVA" ? "secondary" : "outline"
                          }
                        >
                          {TIPO_DECLARACION_LABEL[
                            d.tipo as TipoDeclaracionValor
                          ] ?? d.tipo}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={esBorrador ? "warning" : "success"}>
                          {ESTADO_DECLARACION_LABEL[
                            d.estado as EstadoDeclaracionValor
                          ] ?? d.estado}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {d.numeroDeclaracion ?? (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                        {d.fechaPresentacion
                          ? fechaCorta(d.fechaPresentacion)
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <span className="font-mono text-xs font-medium tabular-nums">
                          {money(res.valor)}
                        </span>
                        <span className="block text-[10px] text-muted-foreground">
                          {res.esCredito ? "Crédito a favor" : "A pagar"}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-3">
                          <a
                            href={`${base}/${d.id}/pdf`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                          >
                            <FileDown className="size-3.5" />
                            PDF
                          </a>
                          <a
                            href={`${base}/${d.id}/csv`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                          >
                            <FileSpreadsheet className="size-3.5" />
                            CSV
                          </a>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
