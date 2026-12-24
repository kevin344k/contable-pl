import { NextResponse, type NextRequest } from "next/server";

/**
 * Chequeo optimista de sesión (Next 16 llama a esto "Proxy", antes Middleware).
 * La autorización real se hace en layouts/páginas contra la base de datos.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/login" || pathname === "/registro") {
    return NextResponse.next();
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
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?|txt|xml|json)$).*)",
  ],
};
