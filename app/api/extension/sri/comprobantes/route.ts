import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { parsearXmlSri } from "@/lib/sri-xml";
import {
  guardarComprobantesSri,
  type PendienteComprobanteSri,
} from "@/lib/comprobantes-sri-importar";
import {
  autenticarTokenExtension,
  corsExtension,
  respuestaOptionsExtension,
} from "@/lib/extension/token";

export const runtime = "nodejs";

const MAX_COMPROBANTES = 100;
const MAX_XML_BYTES = 2_000_000;
const MAX_BODY_BYTES = 20_000_000;

export function OPTIONS(request: Request) {
  return respuestaOptionsExtension(request);
}

type ItemEntrada = { nombre?: unknown; xml?: unknown };

export async function POST(request: Request) {
  const cors = corsExtension(request);
  const headers = { ...cors, "Cache-Control": "no-store" };

  const auth = await autenticarTokenExtension(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers },
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json(
      { ok: false, error: "La solicitud es demasiado grande." },
      { status: 413, headers },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "El cuerpo debe ser JSON válido." },
      { status: 400, headers },
    );
  }

  const comprobantes = (body as { comprobantes?: unknown } | null)?.comprobantes;
  if (!Array.isArray(comprobantes) || comprobantes.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error: "Envía al menos un comprobante en el arreglo «comprobantes».",
      },
      { status: 400, headers },
    );
  }
  if (comprobantes.length > MAX_COMPROBANTES) {
    return NextResponse.json(
      {
        ok: false,
        error: `Máximo ${MAX_COMPROBANTES} comprobantes por solicitud.`,
      },
      { status: 413, headers },
    );
  }

  const pendientes: PendienteComprobanteSri[] = [];
  const errores: string[] = [];

  comprobantes.forEach((item: unknown, i: number) => {
    const obj: ItemEntrada =
      typeof item === "object" && item !== null ? (item as ItemEntrada) : {};
    const nombre =
      typeof obj.nombre === "string" && obj.nombre.trim()
        ? obj.nombre.trim().slice(0, 120)
        : `comprobante-${i + 1}.xml`;
    const xml =
      typeof obj.xml === "string"
        ? obj.xml
        : typeof item === "string"
          ? item
          : "";

    if (!xml.trim()) {
      errores.push(`${nombre}: XML vacío.`);
      return;
    }
    if (xml.length > MAX_XML_BYTES) {
      errores.push(`${nombre}: el XML supera el tamaño máximo de 2 MB.`);
      return;
    }

    const parsed = parsearXmlSri(xml);
    if (!parsed.ok) {
      errores.push(`${nombre}: ${parsed.error}`);
      return;
    }
    pendientes.push({ data: parsed.data, origen: nombre });
  });

  let resultado = {
    importados: 0,
    omitidos: 0,
    errores: [] as string[],
  };

  if (pendientes.length > 0) {
    try {
      resultado = await guardarComprobantesSri({
        empresaId: auth.empresa.id,
        rucEmpresa: auth.empresa.identificacion,
        razonSocialEmpresa: auth.empresa.razonSocial,
        pendientes,
      });
    } catch (e) {
      console.error("POST /api/extension/sri/comprobantes", e);
      return NextResponse.json(
        { ok: false, error: "No se pudieron guardar los comprobantes." },
        { status: 500, headers },
      );
    }
  }

  if (resultado.importados > 0 || resultado.omitidos > 0) {
    revalidatePath(`/empresa/${auth.empresa.id}/comprobantes-sri`);
    revalidatePath(`/empresa/${auth.empresa.id}/dashboard`);
  }

  return NextResponse.json(
    {
      ok: true,
      importados: resultado.importados,
      omitidos: resultado.omitidos,
      errores: [...errores, ...resultado.errores],
      empresa: {
        id: auth.empresa.id,
        razonSocial: auth.empresa.razonSocial,
        identificacion: auth.empresa.identificacion,
      },
    },
    { headers },
  );
}
