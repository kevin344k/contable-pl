"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const RUTAS_SIEMPRE_CLARAS = ["/", "/facturador"];

/**
 * Mantiene sincronizado el tema oscuro/claro en el cliente al navegar:
 * la web pública siempre queda en claro; la app y el login respetan la cookie.
 */
export function ThemeRouteSync() {
  const pathname = usePathname();

  useEffect(() => {
    const siempreClara = RUTAS_SIEMPRE_CLARAS.includes(pathname);
    const raiz = document.documentElement;
    if (siempreClara) {
      raiz.classList.remove("dark");
      return;
    }
    const cookie = document.cookie
      .split("; ")
      .find((c) => c.startsWith("tema="));
    const tema = cookie ? decodeURIComponent(cookie.split("=")[1] ?? "") : "";
    raiz.classList.toggle("dark", tema === "dark");
  }, [pathname]);

  return null;
}
