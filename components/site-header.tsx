"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";

const ENLACES = [
  { href: "#servicios", label: "Servicios" },
  { href: "#firma-electronica", label: "Firma electrónica" },
  { href: "#planes", label: "Planes" },
  { href: "#asesoria", label: "Asesoría" },
  { href: "#contacto", label: "Contacto" },
];

/** Cabecera glass fija de la web pública de EasyContab. */
export function SiteHeader({ logueado }: { logueado: boolean }) {
  const [abierto, setAbierto] = useState(false);

  const cerrar = () => setAbierto(false);

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-[#d9e7f5]/80 bg-[#f5faff]/80 backdrop-blur-2xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-5 sm:px-6">
        <Link
          href="/"
          onClick={cerrar}
          className="flex shrink-0 items-center gap-2.5"
          aria-label="EasyContab — Inicio"
        >
          <Image
            src="/short-logo-2.png"
            width={1395}
            height={310}
            alt="EasyContab"
            className="h-7 w-auto sm:h-8"
            priority
          />
        </Link>

        <nav className="ml-6 hidden items-center gap-7 text-[13px] font-medium text-[#526a8f] lg:flex">
          {ENLACES.map((enlace) => (
            <a
              key={enlace.href}
              href={enlace.href}
              className="transition-colors hover:text-[#005ace]"
            >
              {enlace.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {logueado ? (
            <Link href="/empresas" className="site-btn-primary h-9 px-4 text-xs">
              Ir a mi panel
              <ArrowRight className="size-3.5" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden h-9 items-center rounded-full px-4 text-xs font-semibold text-[#012257] transition-colors hover:bg-[#e4f7f9] hover:text-[#005ace] sm:inline-flex"
              >
                Iniciar sesión
              </Link>
              <Link
                href="/registro"
                className="site-btn-primary h-9 px-4 text-xs"
              >
                Crear cuenta
                <ArrowRight className="size-3.5" />
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setAbierto((v) => !v)}
            aria-label={abierto ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={abierto}
            className="grid size-9 place-items-center rounded-full border border-[#d9e7f5] bg-white/70 text-[#012257] transition-colors hover:bg-[#e4f7f9] lg:hidden"
          >
            {abierto ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      {abierto && (
        <div className="px-4 pb-4 lg:hidden">
          <nav className="site-glass flex flex-col gap-1 rounded-2xl p-3 text-sm text-[#0b2350]">
            {ENLACES.map((enlace) => (
              <a
                key={enlace.href}
                href={enlace.href}
                onClick={cerrar}
                className="rounded-xl px-3 py-2.5 transition-colors hover:bg-[#e4f7f9] hover:text-[#005ace]"
              >
                {enlace.label}
              </a>
            ))}
            {!logueado && (
              <Link
                href="/login"
                onClick={cerrar}
                className="mt-1 rounded-xl border border-[#d9e7f5] px-3 py-2.5 text-center text-sm font-semibold text-[#012257] transition-colors hover:bg-white"
              >
                Iniciar sesión
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
