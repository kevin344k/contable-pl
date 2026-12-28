import { requireEmpresa } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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
  const factura = await prisma.facturaElectronica.findFirst({
    where: { id: facturaId, empresaId: ctx.empresa.id },
    select: {
      numeroComprobante: true,
      xmlAutorizado: true,
      xmlFirmado: true,
    },
  });
  if (!factura) {
    return new Response("Factura no encontrada", { status: 404 });
  }
  const xml = factura.xmlAutorizado || factura.xmlFirmado;
  if (!xml) {
    return new Response("La factura aún no tiene XML del SRI.", {
      status: 404,
    });
  }
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Content-Disposition": `attachment; filename="${factura.numeroComprobante}.xml"`,
      "Cache-Control": "no-store",
    },
  });
}
