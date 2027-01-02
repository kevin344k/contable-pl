import { NextResponse, type NextRequest } from "next/server";

/**
 * Chequeo optimista de sesión (Next 16 llama a esto "Proxy", antes Middleware).
 * La autorización real se hace en layouts/páginas contra la base de datos.
 */
const FACTURADOR_HOST =
  process.env.FACTURADOR_HOST?.toLowerCase() ??
  "facturador.labsproductivity.com";

function headersEnModoClaro(request: NextRequest): Headers {
  const headers = new Headers(request.headers);
  const cookie = headers.get("cookie");
  if (cookie) {
    headers.set(
      "cookie",
      cookie.replace(/(^|;\s*)tema=dark(?=;|$)/, "$1tema=light"),
    );
  }
  return headers;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hostRaw =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  const host = hostRaw.split(",")[0].trim().toLowerCase().split(":")[0];
  const esHostFacturador =
    host === FACTURADOR_HOST || host.startsWith("facturador.");

  // La web pública siempre se muestra en modo claro, aunque la app esté en oscuro.
  const esPaginaPublica = pathname === "/" || pathname === "/facturador";
  const initClaro = esPaginaPublica
    ? { request: { headers: headersEnModoClaro(request) } }
    : undefined;

  if (esHostFacturador && pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/facturador";
    return NextResponse.rewrite(url, initClaro);
  }

  if (
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/registro" ||
    pathname === "/facturador" ||
    pathname.startsWith("/facturador/") ||
    pathname === "/api/version"
  ) {
    return NextResponse.next(initClaro);
  }

  const token = request.cookies.get("sesion")?.value;
  if (!token) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api/extension/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?|txt|xml|json|webmanifest|zip)$).*)",
  ],
};
