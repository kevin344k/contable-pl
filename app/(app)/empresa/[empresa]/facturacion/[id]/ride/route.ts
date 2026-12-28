import { requireEmpresa } from "@/lib/auth";
import { generarRideDeFactura } from "@/lib/facturacion/ride";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ empresa: string; id: string }> },
) {
  const { empresa, id } = await params;
  const ctx = await requireEmpresa(empresa);
  const facturaId = Number(id);
  if (!Number.isFinite(facturaId)) {
    return new Response("Factura inválida", { status: 400 });
  }
  try {
    const { pdf, numeroComprobante } = await generarRideDeFactura(
      ctx.empresa.id,
      facturaId,
    );
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="RIDE-${numeroComprobante}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("generarRideDeFactura", error);
    return new Response(
      error instanceof Error ? error.message : "No se pudo generar el RIDE.",
      { status: 400 },
    );
  }
}
