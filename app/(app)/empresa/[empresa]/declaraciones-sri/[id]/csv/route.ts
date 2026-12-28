import { requireEmpresaContabilidad } from "@/lib/auth";
import { obtenerDeclaracionGuardada } from "@/lib/declaraciones/registro";
import {
  ESTADO_DECLARACION_LABEL,
  SECCION_CASILLERO_LABEL,
  TIPO_DECLARACION_LABEL,
  type EstadoDeclaracionValor,
  type TipoDeclaracionValor,
} from "@/lib/declaraciones-sri";
import { fechaCorta } from "@/lib/format";

function csvCell(valor: string | number | null | undefined) {
  const texto = valor === null || valor === undefined ? "" : String(valor);
  return `"${texto.replace(/"/g, '""')}"`;
}

function fila(valores: (string | number | null | undefined)[]) {
  return valores.map(csvCell).join(",");
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ empresa: string; id: string }> },
) {
  const { empresa, id } = await params;
  const ctx = await requireEmpresaContabilidad(empresa);
  if (!ctx.esContador) {
    return new Response("No encontrado", { status: 404 });
  }

  const declaracionId = Number(id);
  if (!Number.isInteger(declaracionId) || declaracionId <= 0) {
    return new Response("Declaración inválida", { status: 400 });
  }

  const declaracion = await obtenerDeclaracionGuardada(
    ctx.empresa.id,
    declaracionId,
  );
  if (!declaracion) {
    return new Response("Declaración no encontrada", { status: 404 });
  }

  const tipoLabel =
    TIPO_DECLARACION_LABEL[declaracion.tipo as TipoDeclaracionValor] ??
    declaracion.tipo;
  const estadoLabel =
    ESTADO_DECLARACION_LABEL[declaracion.estado as EstadoDeclaracionValor] ??
    declaracion.estado;
  const resumen = declaracion.resumenSnapshot;

  const lineas: string[] = [];
  lineas.push(
    fila([
      "Empresa",
      "RUC",
      "Formulario",
      "Periodo",
      "Tipo",
      "Estado",
      "Numero declaracion",
      "Fecha presentacion",
      "Vencimiento SRI",
      "Valor a pagar",
      "Credito tributario",
    ]),
  );
  lineas.push(
    fila([
      declaracion.empresa.razonSocial,
      declaracion.empresa.identificacion,
      declaracion.formulario,
      declaracion.periodo,
      tipoLabel,
      estadoLabel,
      declaracion.numeroDeclaracion ?? "",
      declaracion.fechaPresentacion
        ? fechaCorta(declaracion.fechaPresentacion)
        : "",
      resumen.vencimiento,
      Number(declaracion.valorAPagar),
      Number(declaracion.creditoTributario),
    ]),
  );
  lineas.push("");
  lineas.push(
    fila([
      "Seccion",
      "Concepto",
      "Base imponible",
      "Valor",
      "Operacion",
    ]),
  );
  for (const c of declaracion.casillerosSnapshot) {
    lineas.push(
      fila([
        SECCION_CASILLERO_LABEL[c.seccion],
        c.etiqueta,
        c.base,
        c.valor,
        c.operacion ?? "",
      ]),
    );
  }
  lineas.push("");
  lineas.push(fila(["Documentos considerados", "Ventas", "Compras", "Gastos"]));
  lineas.push(
    fila([
      "Cantidad",
      resumen.ventas.documentos,
      resumen.compras.documentos,
      resumen.gastos.documentos,
    ]),
  );

  const contenido = `\uFEFF${lineas.join("\r\n")}\r\n`;
  const nombre = `Formulario-104-${declaracion.periodo}-${declaracion.tipo.toLowerCase()}.csv`;
  return new Response(contenido, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nombre}"`,
      "Cache-Control": "no-store",
    },
  });
}
