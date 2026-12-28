"use client";

import { useEffect } from "react";

const BANNER = `
  ███████╗ █████╗ ███████╗██╗   ██╗  ██████╗ ██████╗ ███╗   ██╗████████╗ █████╗ ██████╗
  ██╔════╝██╔══██╗██╔════╝╚██╗ ██╔╝ ██╔════╝██╔═══██╗████╗  ██║╚══██╔══╝██╔══██╗██╔══██╗
  █████╗  ███████║███████╗ ╚████╔╝  ██║     ██║   ██║██╔██╗ ██║   ██║   ███████║██████╔╝
  ██╔══╝  ██╔══██║╚════██║  ╚██╔╝   ██║     ██║   ██║██║╚██╗██║   ██║   ██╔══██║██╔══██╗
  ███████╗██║  ██║███████║   ██║    ╚██████╗╚██████╔╝██║ ╚████║   ██║   ██║  ██║██████╔╝
  ╚══════╝╚═╝  ╚═╝╚══════╝   ╚═╝     ╚═════╝ ╚═════╝ ╚═╝  ╚═══╝   ╚═╝   ╚═╝  ╚═╝╚═════╝
`;

declare global {
  interface Window {
    __easycontabBanner?: boolean;
  }
}

/**
 * Mensaje de bienvenida en la consola del navegador (modo desarrollador).
 * No es una medida de seguridad: es branding/contacto de Labs Productivity.
 */
export function ConsoleBanner() {
  useEffect(() => {
    if (typeof window === "undefined" || window.__easycontabBanner) return;
    window.__easycontabBanner = true;

    console.log(
      `%c${BANNER}`,
      "color:#005ace;font-family:monospace;font-size:10px;line-height:1.15;font-weight:700;",
    );
    console.log(
      "%cEasyContab — Facturador Electrónico y Contabilidad",
      "color:#005ace;font-size:16px;font-weight:800;font-family:Montserrat,system-ui,sans-serif;",
    );
    console.log(
      "%cBienvenido a EasyContab.\n\nDesarrollado por: Labs Productivity · https://labsproductivity.com\nContacto: contacto@labsproductivity.com\n© Labs Productivity",
      "color:#0b2350;font-size:12px;line-height:1.6;font-family:monospace;",
    );
  }, []);

  return null;
}
