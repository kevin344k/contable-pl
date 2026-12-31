import { NextResponse } from "next/server";
import {
  autenticarTokenExtension,
  corsExtension,
  respuestaOptionsExtension,
} from "@/lib/extension/token";

export const runtime = "nodejs";

export function OPTIONS(request: Request) {
  return respuestaOptionsExtension(request);
}

export async function GET(request: Request) {
  const cors = corsExtension(request);
  const auth = await autenticarTokenExtension(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.error },
      { status: auth.status, headers: { ...cors, "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      mensaje: "Conexión con EasyContab correcta.",
      empresa: {
        id: auth.empresa.id,
        razonSocial: auth.empresa.razonSocial,
        identificacion: auth.empresa.identificacion,
      },
    },
    { headers: { ...cors, "Cache-Control": "no-store" } },
  );
}
