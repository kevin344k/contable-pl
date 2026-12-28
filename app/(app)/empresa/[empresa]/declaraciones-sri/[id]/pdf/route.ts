import { requireEmpresaContabilidad } from "@/lib/auth";
import { obtenerDeclaracionGuardada } from "@/lib/declaraciones/registro";
import { generarPdfDeclaracion104 } from "@/lib/declaraciones/pdf";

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

  try {
    const declaracion = await obtenerDeclaracionGuardada(
      ctx.empresa.id,
      declaracionId,
    );
    if (!declaracion) {
      return new Response("Declaración no encontrada", { status: 404 });
    }

    const pdf = await generarPdfDeclaracion104({
      empresa: declaracion.empresa,
      declaracion: {
        periodo: declaracion.periodo,
        tipo: declaracion.tipo,
        estado: declaracion.estado,
        numeroDeclaracion: declaracion.numeroDeclaracion,
        fechaPresentacion: declaracion.fechaPresentacion,
        observacion: declaracion.observacion,
        casilleros: declaracion.casillerosSnapshot,
        resumen: declaracion.resumenSnapshot,
        createdAt: declaracion.createdAt,
      },
    });

    const nombre = `Formulario-104-${declaracion.periodo}-${declaracion.tipo.toLowerCase()}.pdf`;
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${nombre}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("generarPdfDeclaracion104", error);
    return new Response("No se pudo generar el PDF de la declaración.", {
      status: 500,
    });
  }
}
