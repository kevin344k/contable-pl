import { requireEmpresa } from "@/lib/auth";
import { generarPdfComprobanteSri } from "@/lib/comprobantes-sri-pdf";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ empresa: string; id: string }> },
) {
  const { empresa, id } = await params;
  const ctx = await requireEmpresa(empresa);
  const comprobanteId = Number(id);
  if (!Number.isFinite(comprobanteId)) {
    return new Response("Comprobante inválido", { status: 400 });
  }
  try {
    const { pdf, numero } = await generarPdfComprobanteSri(
      ctx.empresa.id,
      comprobanteId,
    );
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="Comprobante-${numero}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("generarPdfComprobanteSri", error);
    return new Response(
      error instanceof Error ? error.message : "No se pudo generar el PDF.",
      { status: 404 },
    );
  }
}
