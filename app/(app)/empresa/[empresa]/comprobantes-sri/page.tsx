import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { FileText, Lock, Search, X } from "lucide-react";
import { requireEmpresaContabilidad } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ImportarComprobantesSri } from "@/components/importar-comprobantes-sri";
import { ExtensionSri } from "@/components/extension-sri";
import { SincronizarSriButton } from "@/components/sincronizar-sri";
import {
  AccionesComprobanteSri,
  type ComprobanteSriAccionInput,
} from "@/components/acciones-comprobante-sri";
import {
  IndicadorPlazoRetencion,
  ResumenPlazoRetencion,
} from "@/components/indicador-plazo-retencion";
import { VerDocumento } from "@/components/ver-documento";
import {
  calcularPlazoRetencion,
  esPendienteRetencion,
} from "@/lib/plazo-retencion";
import { ahoraEcuador } from "@/lib/tiempo";
import { vistaAsiento, vistaComprobanteSri } from "@/lib/documentos";
import {
  SUSTENTO_TRIBUTARIO_DEFECTO,
  normalizarSustento,
} from "@/lib/datos-tributarios";
import {
  ESTADOS_SRI,
  FASES_COMPROBANTE,
  TIPOS_COMPROBANTE_SRI,
  direccionComprobanteLabel,
  estadoSriLabel,
  faseComprobanteLabel,
  tipoComprobanteSriLabel,
  type DireccionComprobanteValor,
  type EstadoSriValor,
  type FaseComprobanteValor,
  type TipoComprobanteSriValor,
} from "@/lib/comprobantes-sri";
import { cn, fechaCorta, money } from "@/lib/format";

export const metadata: Metadata = { title: "Comprobantes SRI" };

const VISTAS = ["recibidos", "emitidos", "todos"] as const;
type Vista = (typeof VISTAS)[number];

const FASE_BADGE: Record<
  FaseComprobanteValor,
  "warning" | "default" | "success"
> = {
  RECIBIDO: "warning",
  PROCESADO: "default",
  CONTABILIZADO: "success",
};

const ESTADO_BADGE: Record<
  EstadoSriValor,
  "success" | "destructive" | "warning"
> = {
  AUTORIZADO: "success",
  ANULADO: "destructive",
  NO_AUTORIZADO: "warning",
};

const ESTADO_DOC_LABEL: Record<string, string> = {
  PENDIENTE: "Pendiente",
  CONTABILIZADA: "Contabilizada",
  ANULADA: "Anulada",
};

export default async function ComprobantesSriPage({
  params,
  searchParams,
}: {
  params: Promise<{ empresa: string }>;
  searchParams: Promise<{
    vista?: string;
    q?: string;
    tipo?: string;
    estado?: string;
    fase?: string;
  }>;
}) {
  const { empresa } = await params;
  const sp = await searchParams;
  const { empresa: emp, esContador } = await requireEmpresaContabilidad(empresa);

  const vista: Vista = VISTAS.includes(sp.vista as Vista)
    ? (sp.vista as Vista)
    : "recibidos";
  const direccionFiltro: DireccionComprobanteValor | undefined =
    vista === "recibidos"
      ? "RECIBIDO"
      : vista === "emitidos"
        ? "EMITIDO"
        : undefined;
  const q = (sp.q ?? "").trim();
  const tipoFiltro = TIPOS_COMPROBANTE_SRI.includes(
    sp.tipo as TipoComprobanteSriValor,
  )
    ? (sp.tipo as TipoComprobanteSriValor)
    : undefined;
  const estadoFiltro = ESTADOS_SRI.includes(sp.estado as EstadoSriValor)
    ? (sp.estado as EstadoSriValor)
    : undefined;
  const faseFiltro = FASES_COMPROBANTE.includes(sp.fase as FaseComprobanteValor)
    ? (sp.fase as FaseComprobanteValor)
    : undefined;

  const where: Prisma.ComprobanteSriWhereInput = { empresaId: emp.id };
  if (direccionFiltro) where.direccion = direccionFiltro;
  if (tipoFiltro) where.tipo = tipoFiltro;
  if (estadoFiltro) where.estadoSri = estadoFiltro;
  if (faseFiltro) where.fase = faseFiltro;
  if (q) {
    where.OR = [
      { numero: { contains: q, mode: "insensitive" } },
      { claveAcceso: { contains: q, mode: "insensitive" } },
      { rucEmisor: { contains: q } },
      { razonSocialEmisor: { contains: q, mode: "insensitive" } },
      { rucReceptor: { contains: q } },
      { razonSocialReceptor: { contains: q, mode: "insensitive" } },
      { documentoRelacionado: { contains: q, mode: "insensitive" } },
    ];
  }

  const [
    comprobantes,
    total,
    nRecibidos,
    nEmitidos,
    nAnulados,
    nFaseRecibido,
    nFaseProcesado,
    nFaseContabilizado,
    tiposRetencion,
    proveedores,
    clientes,
    comprobantesPendientesRetencion,
  ] = await Promise.all([
    prisma.comprobanteSri.findMany({
      where,
      orderBy: [{ fechaEmision: "desc" }, { id: "desc" }],
      take: 200,
      include: {
        compra: {
          select: {
            id: true,
            numeroComprobante: true,
            estado: true,
            proveedorId: true,
            formaPago: true,
            sustento: true,
            deducible: true,
            subtotal: true,
            iva: true,
            total: true,
            retRenta: true,
            retIva: true,
            retRentaTipoId: true,
            retIvaTipoId: true,
          },
        },
        venta: {
          select: {
            id: true,
            numeroComprobante: true,
            estado: true,
            clienteId: true,
            formaPago: true,
            tipoIngreso: true,
            subtotal: true,
            iva: true,
            total: true,
            retRenta: true,
            retIva: true,
            retRentaTipoId: true,
            retIvaTipoId: true,
          },
        },
      },
    }),
    prisma.comprobanteSri.count({ where: { empresaId: emp.id } }),
    prisma.comprobanteSri.count({
      where: { empresaId: emp.id, direccion: "RECIBIDO" },
    }),
    prisma.comprobanteSri.count({
      where: { empresaId: emp.id, direccion: "EMITIDO" },
    }),
    prisma.comprobanteSri.count({
      where: { empresaId: emp.id, estadoSri: "ANULADO" },
    }),
    prisma.comprobanteSri.count({
      where: { empresaId: emp.id, fase: "RECIBIDO" },
    }),
    prisma.comprobanteSri.count({
      where: { empresaId: emp.id, fase: "PROCESADO" },
    }),
    prisma.comprobanteSri.count({
      where: { empresaId: emp.id, fase: "CONTABILIZADO" },
    }),
    prisma.tipoRetencion.findMany({
      where: {
        empresaId: emp.id,
        activo: true,
        impuesto: { not: null },
        porcentaje: { not: null },
      },
      orderBy: [{ impuesto: "asc" }, { codigo: "asc" }],
      select: {
        id: true,
        codigo: true,
        descripcion: true,
        impuesto: true,
        porcentaje: true,
      },
    }),
    esContador
      ? prisma.proveedor.findMany({
          where: { empresaId: emp.id },
          orderBy: { razonSocial: "asc" },
          select: { id: true, razonSocial: true, identificacion: true },
        })
      : Promise.resolve([]),
    esContador
      ? prisma.cliente.findMany({
          where: { empresaId: emp.id },
          orderBy: { razonSocial: "asc" },
          select: { id: true, razonSocial: true, identificacion: true },
        })
      : Promise.resolve([]),
    prisma.comprobanteSri.findMany({
      where: {
        empresaId: emp.id,
        direccion: "RECIBIDO",
        estadoSri: "AUTORIZADO",
        fase: "RECIBIDO",
      },
      select: {
        id: true,
        direccion: true,
        tipo: true,
        estadoSri: true,
        fase: true,
        fechaEmision: true,
      },
    }),
  ]);

  const credencialSri = await prisma.credencialSri.findUnique({
    where: { empresaId: emp.id },
    select: { id: true },
  });

  const hoy = ahoraEcuador();
  const plazosPendientesRetencion = comprobantesPendientesRetencion
    .filter((c) => esPendienteRetencion(c))
    .map((c) => calcularPlazoRetencion(c.fechaEmision, hoy));
  const mostrarPlazoRetencion = vista !== "emitidos";

  const compraIds = comprobantes
    .map((c) => c.compraId)
    .filter((v): v is number => v !== null);
  const ventaIds = comprobantes
    .map((c) => c.ventaId)
    .filter((v): v is number => v !== null);

  const condicionesAsiento: Prisma.AsientoWhereInput[] = [];
  if (compraIds.length > 0) {
    condicionesAsiento.push({ origen: "COMPRA", origenId: { in: compraIds } });
  }
  if (ventaIds.length > 0) {
    condicionesAsiento.push({ origen: "VENTA", origenId: { in: ventaIds } });
  }
  const asientos =
    condicionesAsiento.length > 0
      ? await prisma.asiento.findMany({
          where: {
            empresaId: emp.id,
            estado: "CONTABILIZADO",
            OR: condicionesAsiento,
          },
          include: {
            detalles: {
              orderBy: { id: "asc" },
              include: { cuenta: { select: { codigo: true, nombre: true } } },
            },
          },
        })
      : [];
  const asientoPorClave = new Map(
    asientos.map((a) => [`${a.origen}:${a.origenId}`, vistaAsiento(a)]),
  );

  const tiposOpciones = tiposRetencion.flatMap((t) =>
    t.impuesto && t.porcentaje !== null
      ? [
          {
            id: t.id,
            codigo: t.codigo,
            descripcion: t.descripcion,
            impuesto: t.impuesto,
            porcentaje: Number(t.porcentaje),
          },
        ]
      : [],
  );

  const filas = comprobantes.map((c) => {
    const vinculado = c.compra
      ? {
          tipo: "Compra",
          id: c.compra.id,
          numero: c.compra.numeroComprobante,
          estado: c.compra.estado,
        }
      : c.venta
        ? {
            tipo: "Venta",
            id: c.venta.id,
            numero: c.venta.numeroComprobante,
            estado: c.venta.estado,
          }
        : null;
    const asiento = vinculado
      ? (asientoPorClave.get(
          `${vinculado.tipo === "Compra" ? "COMPRA" : "VENTA"}:${vinculado.id}`,
        ) ?? null)
      : null;
    const documentoVinculado = vinculado
      ? `${vinculado.tipo} ${vinculado.numero} (${ESTADO_DOC_LABEL[vinculado.estado] ?? vinculado.estado})`
      : null;
    const documento = vistaComprobanteSri(c, {
      documentoVinculado,
      asiento,
      pdfUrl: `/empresa/${emp.id}/comprobantes-sri/${c.id}/pdf`,
    });
    const plazoRetencion = esPendienteRetencion(c)
      ? calcularPlazoRetencion(c.fechaEmision, hoy)
      : null;
    const puedeAjustar = Boolean(
      c.fase === "PROCESADO" &&
        c.estadoSri === "AUTORIZADO" &&
        ((c.compra && c.compra.estado === "PENDIENTE") ||
          (c.venta && c.venta.estado === "PENDIENTE")),
    );
    const borrador =
      puedeAjustar && (c.compra || c.venta)
        ? {
            destino: c.compra ? ("COMPRA" as const) : ("VENTA" as const),
            terceroId: c.compra?.proveedorId ?? c.venta?.clienteId ?? null,
            formaPago:
              c.compra?.formaPago ?? c.venta?.formaPago ?? "CREDITO",
            tipoIngreso: c.venta?.tipoIngreso ?? "BIENES",
            sustento:
              normalizarSustento(c.compra?.sustento) ||
              SUSTENTO_TRIBUTARIO_DEFECTO,
            deducible: c.compra?.deducible ?? true,
            subtotal: Number(c.compra?.subtotal ?? c.venta?.subtotal ?? 0),
            iva: Number(c.compra?.iva ?? c.venta?.iva ?? 0),
            total: Number(c.compra?.total ?? c.venta?.total ?? 0),
            retRenta: Number(c.compra?.retRenta ?? c.venta?.retRenta ?? 0),
            retRentaTipoId:
              c.compra?.retRentaTipoId ?? c.venta?.retRentaTipoId ?? null,
            retIva: Number(c.compra?.retIva ?? c.venta?.retIva ?? 0),
            retIvaTipoId:
              c.compra?.retIvaTipoId ?? c.venta?.retIvaTipoId ?? null,
          }
        : null;
    const accion: ComprobanteSriAccionInput = {
      id: c.id,
      numero: c.numero,
      direccion: c.direccion,
      tipo: c.tipo,
      estadoSri: c.estadoSri,
      fase: c.fase,
      fechaTexto: fechaCorta(c.fechaEmision),
      baseImponible: Number(c.baseImponible),
      iva: Number(c.iva),
      total: Number(c.total),
      razonSocialEmisor: c.razonSocialEmisor,
      rucEmisor: c.rucEmisor,
      razonSocialReceptor: c.razonSocialReceptor,
      rucReceptor: c.rucReceptor,
      documentoRelacionado: c.documentoRelacionado,
      puedeContabilizar:
        c.fase === "PROCESADO" &&
        c.estadoSri === "AUTORIZADO" &&
        Boolean(c.compraId || c.ventaId),
      borrador,
    };
    return { c, vinculado, documento, accion, plazoRetencion };
  });

  const hayFiltros = Boolean(q || tipoFiltro || estadoFiltro || faseFiltro);
  const tabs: { id: Vista; label: string; n: number }[] = [
    { id: "recibidos", label: "Recibidos", n: nRecibidos },
    { id: "emitidos", label: "Emitidos", n: nEmitidos },
    { id: "todos", label: "Todos", n: total },
  ];

  const tokensExtension = esContador
    ? await prisma.tokenExtension.findMany({
        where: { empresaId: emp.id },
        orderBy: [{ activo: "desc" }, { createdAt: "desc" }],
        take: 10,
        select: {
          id: true,
          nombre: true,
          activo: true,
          createdAt: true,
          ultimoUso: true,
        },
      })
    : [];

  const h = await headers();
  const hostRaw = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const host = hostRaw.split(",")[0].trim();
  const proto =
    (h.get("x-forwarded-proto") ?? "").split(",")[0].trim() ||
    (host.startsWith("localhost") || host.startsWith("127.")
      ? "http"
      : "https");
  const origenApp = host
    ? `${proto}://${host}`
    : "https://contable.labsproductivity.com";

  return (
    <div>
      <PageHeader
        titulo="Comprobantes SRI"
        descripcion="Bandeja de comprobantes electrónicos recibidos y emitidos: estado del SRI, flujo Recibido → Procesado → Contabilizado y revisión del asiento contable."
      >
        {esContador && (
          <SincronizarSriButton
            empresaId={emp.id}
            tieneCredenciales={Boolean(credencialSri)}
          />
        )}
      </PageHeader>

      {esContador ? (
        <>
          <ImportarComprobantesSri empresaId={emp.id} />
          <ExtensionSri
            empresaId={emp.id}
            origen={origenApp}
            tokens={tokensExtension.map((t) => ({
              id: t.id,
              nombre: t.nombre,
              activo: t.activo,
              createdAt: t.createdAt.toISOString(),
              ultimoUso: t.ultimoUso?.toISOString() ?? null,
            }))}
          />
        </>
      ) : (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground">
          <Lock className="mt-0.5 size-3.5 shrink-0" />
          Solo lectura: puedes consultar la bandeja, filtrar y abrir el detalle
          de los comprobantes. El contador carga, procesa y contabiliza.
        </div>
      )}

      {/* Resumen */}
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">En bandeja</p>
            <p className="mt-1 font-mono text-lg font-semibold">{total}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {nRecibidos} recibidos · {nEmitidos} emitidos · {nAnulados}{" "}
              anulados
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">
              Fase Recibido (por procesar)
            </p>
            <p className="mt-1 font-mono text-lg font-semibold">
              {nFaseRecibido}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">Fase Procesado</p>
            <p className="mt-1 font-mono text-lg font-semibold">
              {nFaseProcesado}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-muted-foreground">
              Fase Contabilizado
            </p>
            <p className="mt-1 font-mono text-lg font-semibold">
              {nFaseContabilizado}
            </p>
          </CardContent>
        </Card>
      </div>

      {mostrarPlazoRetencion && (
        <ResumenPlazoRetencion plazos={plazosPendientesRetencion} />
      )}

      {/* Pestañas Recibidos / Emitidos / Todos */}
      <nav
        aria-label="Vistas de comprobantes SRI"
        className="mb-4 inline-flex flex-wrap gap-1 rounded-lg border border-border bg-card p-1"
      >
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={`/empresa/${emp.id}/comprobantes-sri?vista=${t.id}`}
            aria-current={vista === t.id ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              vista === t.id
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            {t.label} ({t.n})
          </Link>
        ))}
      </nav>

      {/* Filtros */}
      <form className="mb-4 flex flex-wrap items-center gap-2" method="get">
        <input type="hidden" name="vista" value={vista} />
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Número, RUC, razón social o clave…"
            aria-label="Buscar comprobantes"
            className="h-9 w-64 rounded-lg border border-input bg-card pr-3 pl-8 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
          />
        </div>
        <select
          name="tipo"
          defaultValue={tipoFiltro ?? ""}
          aria-label="Filtrar por tipo de comprobante"
          className="h-9 rounded-lg border border-input bg-card px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
        >
          <option value="">Todos los tipos</option>
          {TIPOS_COMPROBANTE_SRI.map((t) => (
            <option key={t} value={t}>
              {tipoComprobanteSriLabel(t)}
            </option>
          ))}
        </select>
        <select
          name="estado"
          defaultValue={estadoFiltro ?? ""}
          aria-label="Filtrar por estado SRI"
          className="h-9 rounded-lg border border-input bg-card px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
        >
          <option value="">Todos los estados SRI</option>
          {ESTADOS_SRI.map((e) => (
            <option key={e} value={e}>
              {estadoSriLabel(e)}
            </option>
          ))}
        </select>
        <select
          name="fase"
          defaultValue={faseFiltro ?? ""}
          aria-label="Filtrar por fase"
          className="h-9 rounded-lg border border-input bg-card px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
        >
          <option value="">Todas las fases</option>
          {FASES_COMPROBANTE.map((f) => (
            <option key={f} value={f}>
              {faseComprobanteLabel(f)}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Filtrar
        </button>
        {hayFiltros && (
          <Link
            href={`/empresa/${emp.id}/comprobantes-sri?vista=${vista}`}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
            Limpiar
          </Link>
        )}
      </form>

      <Card>
        <CardContent className="px-0 pb-0">
          {filas.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
              <div className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
                <FileText className="size-5" />
              </div>
              <p className="text-sm font-medium">
                {hayFiltros
                  ? "No hay comprobantes con esos filtros"
                  : `Aún no hay comprobantes ${
                      direccionFiltro === "RECIBIDO"
                        ? "recibidos"
                        : direccionFiltro === "EMITIDO"
                          ? "emitidos"
                          : ""
                    } en la bandeja`}
              </p>
              <p className="text-xs text-muted-foreground">
                {hayFiltros
                  ? "Prueba con otro número, RUC, tipo, estado o fase."
                  : esContador
                    ? "Carga archivos XML/CSV del SRI con el formulario de arriba."
                    : "Cuando tu contador importe comprobantes, aparecerán aquí."}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Fecha</TableHead>
                  <TableHead>Comprobante</TableHead>
                  <TableHead>Tercero</TableHead>
                  <TableHead className="text-right">Montos</TableHead>
                  <TableHead>Estado SRI</TableHead>
                  <TableHead>Fase</TableHead>
                  {mostrarPlazoRetencion && (
                    <TableHead>Plazo retención</TableHead>
                  )}
                  <TableHead className="pr-5 text-right">
                    {esContador ? "Acciones" : "Ver"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filas.map(({ c, vinculado, documento, accion, plazoRetencion }) => (
                  <TableRow key={c.id}>
                    <TableCell className="pl-5 whitespace-nowrap text-muted-foreground tabular-nums">
                      {fechaCorta(c.fechaEmision)}
                    </TableCell>
                    <TableCell className="max-w-[260px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={
                            c.tipo === "NOTA_CREDITO" ? "warning" : "outline"
                          }
                        >
                          {tipoComprobanteSriLabel(c.tipo)}
                        </Badge>
                        <span className="font-mono text-xs font-medium">
                          {c.numero}
                        </span>
                      </div>
                      <p
                        className="mt-1 truncate font-mono text-[10px] text-muted-foreground"
                        title={c.claveAcceso}
                      >
                        {c.claveAcceso}
                      </p>
                      {c.documentoRelacionado && (
                        <p className="mt-0.5 text-[10px] text-muted-foreground">
                          Modifica:{" "}
                          <span className="font-mono">
                            {c.documentoRelacionado}
                          </span>
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="max-w-[220px]">
                      <p className="text-[10px] text-muted-foreground">
                        {c.direccion === "RECIBIDO" ? "Proveedor" : "Cliente"} ·{" "}
                        {direccionComprobanteLabel(c.direccion)}
                      </p>
                      <p className="truncate text-[13px]">
                        {c.direccion === "RECIBIDO"
                          ? c.razonSocialEmisor
                          : c.razonSocialReceptor}
                      </p>
                      <p className="font-mono text-[10px] text-muted-foreground">
                        {c.direccion === "RECIBIDO" ? c.rucEmisor : c.rucReceptor}
                      </p>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      <div className="font-medium">{money(Number(c.total))}</div>
                      <div className="text-[10px] text-muted-foreground">
                        Base {money(Number(c.baseImponible))} · IVA{" "}
                        {money(Number(c.iva))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge variant={ESTADO_BADGE[c.estadoSri]}>
                          {estadoSriLabel(c.estadoSri)}
                        </Badge>
                        {c.tipo === "NOTA_CREDITO" && (
                          <Badge variant="warning">Nota de crédito</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={FASE_BADGE[c.fase]}>
                        {faseComprobanteLabel(c.fase)}
                      </Badge>
                      {vinculado ? (
                        <p className="mt-1 text-[10px] text-muted-foreground">
                          {vinculado.tipo}{" "}
                          <span className="font-mono">{vinculado.numero}</span> (
                          {ESTADO_DOC_LABEL[vinculado.estado] ?? vinculado.estado}
                          )
                        </p>
                      ) : c.fase === "PROCESADO" ? (
                        <p className="mt-1 text-[10px] text-muted-foreground">
                          Archivado (sin asiento)
                        </p>
                      ) : null}
                    </TableCell>
                    {mostrarPlazoRetencion && (
                      <TableCell>
                        {plazoRetencion ? (
                          <IndicadorPlazoRetencion plazo={plazoRetencion} />
                        ) : (
                          <span className="text-[11px] text-muted-foreground">
                            —
                          </span>
                        )}
                      </TableCell>
                    )}
                    <TableCell className="pr-5">
                      <div className="flex items-center justify-end gap-1">
                        <VerDocumento documento={documento} />
                        {esContador && (
                          <AccionesComprobanteSri
                            empresaId={emp.id}
                            comprobante={accion}
                            tiposRetencion={tiposOpciones}
                            proveedores={proveedores}
                            clientes={clientes}
                          />
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {filas.length === 200 && (
        <p className="mt-3 text-center text-[11px] text-muted-foreground">
          Mostrando los últimos 200 comprobantes. Usa los filtros para acotar.
        </p>
      )}
    </div>
  );
}
