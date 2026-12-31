import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Building2,
  Calculator,
  Check,
  CheckCircle2,
  DownloadCloud,
  ExternalLink,
  FileCheck2,
  FileSignature,
  Globe,
  Layers,
  LockKeyhole,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Receipt,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { getUsuarioActual } from "@/lib/auth";
import { cn } from "@/lib/format";
import { PoweredBy } from "@/components/powered-by";
import { SiteHeader } from "@/components/site-header";
import { SiteMotion } from "@/components/site-motion";

export const metadata: Metadata = {
  title: {
    absolute:
      "EasyContab — Facturación electrónica, contabilidad y firma electrónica",
  },
  description:
    "EasyContab: facturador electrónico autorizado por el SRI, contabilidad integral y firma electrónica con validez legal en Ecuador. Planes para emprendedores, empresas y contadores.",
};

const WHATSAPP =
  "https://wa.me/593992229115?text=" +
  encodeURIComponent(
    "Hola, quiero información sobre firma electrónica y servicios contables.",
  );

const SERVICIOS = [
  {
    icon: Receipt,
    tag: "by EasyContab",
    title: "Facturador Electrónico",
    text: "Emite facturas electrónicas autorizadas por el SRI desde el celular o la computadora, con tu firma .p12 y sin salir del navegador.",
    items: [
      "Facturas electrónicas SRI",
      "Firma XAdES-BES con tu certificado .p12",
      "RIDE PDF y XML autorizado",
      "Clientes, multiempresa y credenciales cifradas",
    ],
    cta: "Empezar a facturar",
    href: "/registro?plan=FACTURADOR",
    iconClass: "bg-[#005ace]/25 text-[#8ec5ff]",
  },
  {
    icon: BookOpen,
    tag: "Plan superior",
    title: "Contabilidad integral",
    text: "Todo el proceso contable de tu empresa o de todos tus clientes en una sola plataforma ordenada y bajo control.",
    items: [
      "Ventas, compras y gastos",
      "Retenciones y asientos automáticos",
      "Plan de cuentas y libro diario",
      "Comprobantes SRI y declaraciones",
    ],
    cta: "Ver plan Contabilidad",
    href: "#planes",
    iconClass: "bg-[#02a7b8]/20 text-[#72e0ea]",
  },
  {
    icon: FileSignature,
    tag: "Desde $9",
    title: "Firma electrónica",
    text: "Firma electrónica rápida, segura y 100% digital, con validez legal para trámites, contratos y facturación electrónica.",
    items: [
      "Validez legal",
      "Sin filas ni trámites largos",
      "Facturación electrónica",
      "Entrega digital",
    ],
    cta: "Ver precios",
    href: "#firma-electronica",
    iconClass: "bg-[#f5b400]/20 text-[#f8d47a]",
  },
];

const FIRMA_PRECIOS = [
  { duracion: "30 días", precio: 14 },
  { duracion: "1 año", precio: 21 },
  { duracion: "2 años", precio: 32 },
  { duracion: "3 años", precio: 46 },
  { duracion: "4 años", precio: 55 },
  { duracion: "5 años", precio: 65, etiqueta: "Más ahorro", ahorro: true },
];

const PLANES = [
  {
    icon: Receipt,
    nombre: "Facturador Electrónico",
    subtitulo: "by EasyContab · Para emprender y facturar electrónicamente",
    badge: "Para empezar",
    descripcion:
      "Lo esencial para emitir comprobantes electrónicos autorizados por el SRI desde cualquier lugar.",
    items: [
      "Facturas electrónicas SRI",
      "Firma XAdES-BES con tu .p12",
      "RIDE PDF y XML autorizado",
      "Clientes y catálogo de facturación",
      "Certificado y credenciales SRI cifradas",
      "Multiempresa",
    ],
    cta: "Crear cuenta y facturar",
    href: "/registro?plan=FACTURADOR",
    destacado: false,
  },
  {
    icon: Calculator,
    nombre: "Contabilidad",
    subtitulo: "Para contadores y empresas que llevan contabilidad completa",
    badge: "Plan completo",
    descripcion:
      "Integra tus facturas a la contabilidad y administra toda la operación de tus empresas.",
    items: [
      "Todo lo del Facturador Electrónico",
      "Ventas, compras y gastos",
      "Plan de cuentas y libro diario",
      "Retenciones y asientos automáticos",
      "Comprobantes SRI, reportes y balances",
      "Declaraciones SRI y usuarios por rol",
    ],
    cta: "Crear cuenta con Contabilidad",
    href: "/registro?plan=CONTABILIDAD",
    destacado: true,
  },
];

const CONFIANZA = [
  { icon: ShieldCheck, titulo: "SRI Ecuador", texto: "Facturación electrónica" },
  { icon: LockKeyhole, titulo: "XAdES-BES", texto: "Firma con certificado .p12" },
  { icon: Building2, titulo: "Multiempresa", texto: "Tus empresas y clientes" },
  { icon: Layers, titulo: "Datos cifrados", texto: "Aislados por empresa" },
];

const ASESORIA_SERVICIOS = [
  "Declaraciones mensuales y anuales",
  "Devolución de impuestos",
  "Asesoría en obligaciones tributarias y contables",
  "Gestión de nómina y procesos de RRHH",
  "Cumplimiento legal y planificación fiscal",
  "Afiliación del IESS",
  "Creación de empresas SAS",
  "Generación de firmas electrónicas",
];

export default async function HomePage() {
  const usuario = await getUsuarioActual();
  const logueado = Boolean(usuario);

  return (
    <div className="site-page relative min-h-svh overflow-x-hidden text-slate-100">
      <SiteMotion />
      <SiteHeader logueado={logueado} />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden pt-32 pb-20 sm:pt-40 sm:pb-28">
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute inset-0 bg-[radial-gradient(56rem_34rem_at_12%_-10%,rgba(0,90,206,0.42),transparent_62%),radial-gradient(42rem_28rem_at_95%_8%,rgba(2,167,184,0.28),transparent_64%),radial-gradient(42rem_26rem_at_55%_115%,rgba(245,180,0,0.18),transparent_68%)]" />
            <div className="site-grid absolute inset-0" />
            <div className="site-orb top-24 -left-24 size-72 bg-[#005ace]/60" />
            <div
              className="site-orb top-1/3 -right-20 size-80 bg-[#02a7b8]/45"
              style={{ animationDelay: "-5s" }}
            />
            <div
              className="site-orb -bottom-24 left-1/3 size-72 bg-[#f5b400]/25"
              style={{ animationDelay: "-9s" }}
            />
          </div>

          <div className="relative mx-auto grid max-w-6xl gap-14 px-5 sm:px-6 lg:grid-cols-[1.08fr_0.92fr] lg:items-center">
            <div>
              <p className="site-rise inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.055] px-4 py-1.5 text-[11px] font-medium tracking-wide text-slate-200 backdrop-blur-xl">
                <Sparkles className="size-3.5 text-[#f5b400]" />
                Facturación electrónica · Contabilidad · Firma digital
              </p>

              <h1 className="site-rise site-delay-1 mt-6 text-4xl leading-[1.06] font-semibold tracking-tight text-balance text-white sm:text-6xl">
                Tu contabilidad,{" "}
                <span className="site-gold">más fácil</span> y en orden.
              </h1>

              <p className="site-rise site-delay-2 mt-6 max-w-xl text-[15px] leading-relaxed text-slate-300 sm:text-lg">
                Factura electrónica autorizada por el SRI, contabilidad completa
                y firma electrónica con validez legal. Todo en una plataforma
                multiempresa pensada para contadores y empresas del Ecuador.
              </p>

              <div className="site-rise site-delay-3 mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href={logueado ? "/empresas" : "/registro"}
                  className="site-btn-gold h-12 px-6 text-sm"
                >
                  {logueado ? "Ir a mi panel" : "Empezar ahora"}
                  <ArrowRight className="size-4" />
                </Link>
                <Link
                  href="#planes"
                  className="site-btn-glass h-12 px-6 text-sm"
                >
                  Conocer los planes
                </Link>
              </div>

              <div className="site-rise site-delay-4 mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-300">
                {[
                  "Facturas autorizadas por el SRI",
                  "RIDE PDF con QR",
                  "Firma electrónica desde $9",
                ].map((item) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="size-3.5 text-[#f5b400]" />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="site-rise site-delay-2 relative mx-auto w-full max-w-[480px]">
              <div className="site-glow" />
              <div className="site-glass relative rounded-[2rem] p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-9 place-items-center rounded-xl bg-[#005ace]/30 text-[#9dccff]">
                      <Receipt className="size-4" />
                    </span>
                    <div>
                      <p className="text-[10px] tracking-wide text-slate-400 uppercase">
                        Factura electrónica
                      </p>
                      <p className="font-mono text-xs font-semibold text-white">
                        001-001-000000123
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/25 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap text-emerald-300">
                    <BadgeCheck className="size-3" />
                    Autorizada SRI
                  </span>
                </div>

                <div className="mt-4 flex items-start justify-between gap-3 text-xs">
                  <div>
                    <p className="text-slate-400">Cliente</p>
                    <p className="mt-0.5 font-medium text-white">
                      DISTRIBUIDORA EL SOL S.A.
                    </p>
                    <p className="font-mono text-[10px] text-slate-400">
                      RUC 0990000000001
                    </p>
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-slate-300">
                    15 %
                  </span>
                </div>

                <div className="mt-4 flex flex-col gap-2.5 border-t border-white/10 pt-4 text-xs text-slate-300">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-mono text-slate-100">1,000.00 USD</span>
                  </div>
                  <div className="flex justify-between">
                    <span>IVA 15 %</span>
                    <span className="font-mono text-slate-100">150.00 USD</span>
                  </div>
                  <div className="flex justify-between border-t border-white/10 pt-2.5 text-sm font-semibold text-white">
                    <span>Total</span>
                    <span className="font-mono">1,150.00 USD</span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.035] px-3 py-2.5">
                  <span className="flex items-center gap-2 text-xs text-slate-200">
                    <FileCheck2 className="size-4 text-[#72e0ea]" />
                    XML firmado y RIDE listo
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#f5b400]">
                    <DownloadCloud className="size-3.5" />
                    Descargar
                  </span>
                </div>
              </div>

              <div className="site-float site-glass absolute -left-3 top-16 hidden items-center gap-2 rounded-2xl px-3.5 py-2.5 text-[11px] text-slate-100 sm:flex">
                <span className="size-2 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.8)]" />
                Firma electrónica activa
              </div>
              <div
                className="site-float site-glass absolute -right-3 -bottom-5 hidden items-center gap-2 rounded-2xl px-3.5 py-2.5 text-[11px] text-slate-100 sm:flex"
                style={{ animationDelay: "-6s" }}
              >
                <BookOpen className="size-3.5 text-[#f5b400]" />
                Contabilidad al día
              </div>
            </div>
          </div>
        </section>

        {/* Franja de confianza */}
        <section className="border-y border-white/10 bg-white/[0.025]">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-5 py-7 sm:grid-cols-4 sm:px-6">
            {CONFIANZA.map((item) => {
              const Icono = item.icon;
              return (
                <div
                  key={item.titulo}
                  className="flex items-center gap-3"
                  data-reveal
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-[#f5b400]">
                    <Icono className="size-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-white">
                      {item.titulo}
                    </p>
                    <p className="text-[10.5px] text-slate-400">
                      {item.texto}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Servicios */}
        <section
          id="servicios"
          className="relative scroll-mt-24 py-20 sm:py-28"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <div className="max-w-2xl" data-reveal>
              <p className="text-[11px] font-semibold tracking-[0.22em] text-[#f5b400] uppercase">
                Servicios
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance text-white sm:text-4xl">
                Una plataforma, tres soluciones
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                Facturación electrónica, contabilidad integral y firma digital
                para tu empresa o para todos tus clientes.
              </p>
            </div>

            <div className="mt-10 grid gap-5 lg:grid-cols-3">
              {SERVICIOS.map((servicio, index) => {
                const Icono = servicio.icon;
                return (
                  <article
                    key={servicio.title}
                    data-reveal
                    style={{ transitionDelay: `${index * 90}ms` }}
                    className="site-glass group relative flex flex-col rounded-[1.75rem] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-[#f5b400]/35"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className={cn(
                          "grid size-11 place-items-center rounded-2xl",
                          servicio.iconClass,
                        )}
                      >
                        <Icono className="size-5" />
                      </span>
                      <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-medium text-slate-300">
                        {servicio.tag}
                      </span>
                    </div>
                    <h3 className="mt-5 text-lg font-semibold tracking-tight text-white">
                      {servicio.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">
                      {servicio.text}
                    </p>
                    <ul className="mt-5 flex flex-1 flex-col gap-2.5 border-t border-white/10 pt-5">
                      {servicio.items.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 text-[13px] text-slate-200"
                        >
                          <Check className="mt-0.5 size-3.5 shrink-0 text-[#f5b400]" />
                          {item}
                        </li>
                      ))}
                    </ul>
                    <Link
                      href={servicio.href}
                      className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#f8d47a] transition-colors hover:text-[#ffe4a3]"
                    >
                      {servicio.cta}
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Firma electrónica */}
        <section
          id="firma-electronica"
          className="relative scroll-mt-24 overflow-hidden border-y border-white/10 bg-[#061a38] py-20 sm:py-28"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(40rem_24rem_at_85%_10%,rgba(245,180,0,0.14),transparent_65%),radial-gradient(46rem_28rem_at_5%_90%,rgba(2,167,184,0.14),transparent_65%)]"
          />
          <div className="relative mx-auto max-w-6xl px-5 sm:px-6">
            <div className="max-w-2xl" data-reveal>
              <p className="text-[11px] font-semibold tracking-[0.22em] text-[#f5b400] uppercase">
                Firma electrónica
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance text-white sm:text-4xl">
                Firma electrónica rápida, segura y{" "}
                <span className="site-gold">100% digital</span>.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                Compra tu firma electrónica con validez legal y úsala en tus
                trámites y en tu facturación electrónica.
              </p>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-[0.88fr_1.12fr] lg:items-stretch">
              <div
                className="site-glass relative overflow-hidden rounded-[2rem] p-6 sm:p-8"
                data-reveal
              >
                <div className="pointer-events-none absolute -top-20 -right-20 size-64 rounded-full bg-[#f5b400]/20 blur-3xl" />
                <span className="relative inline-flex items-center gap-1.5 rounded-full border border-[#f5b400]/35 bg-[#f5b400]/10 px-3 py-1 text-[10px] font-semibold tracking-wide text-[#f8d47a] uppercase">
                  <Sparkles className="size-3" />
                  Promoción especial
                </span>
                <p className="relative mt-6 text-sm text-slate-300">
                  Desde solo
                </p>
                <div className="relative mt-1 flex items-end gap-3">
                  <span className="site-gold font-mono text-6xl leading-none font-semibold sm:text-7xl">
                    $9
                  </span>
                  <span className="pb-2 text-sm text-slate-300">
                    por 7 días de vigencia
                  </span>
                </div>

                <ul className="relative mt-7 grid gap-2.5 sm:grid-cols-2">
                  {[
                    "Validez legal",
                    "Sin filas ni trámites largos",
                    "Facturación electrónica",
                    "Rápida y 100% digital",
                  ].map((item) => (
                    <li
                      key={item}
                      className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.035] px-3 py-2 text-xs text-slate-200"
                    >
                      <CheckCircle2 className="size-3.5 shrink-0 text-[#f5b400]" />
                      {item}
                    </li>
                  ))}
                </ul>

                <div className="relative mt-7 flex flex-wrap gap-3">
                  <a
                    href={WHATSAPP}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="site-btn-gold h-11 px-5 text-sm"
                  >
                    <MessageCircle className="size-4" />
                    Solicitar firma
                  </a>
                  <a
                    href="tel:+593992229115"
                    className="site-btn-glass h-11 px-5 text-sm"
                  >
                    <Phone className="size-4" />
                    099 222 9115
                  </a>
                </div>
                <p className="relative mt-4 text-[11px] text-slate-400">
                  Estos precios incluyen IVA.
                </p>
              </div>

              <div
                className="grid grid-cols-2 content-center gap-3 sm:grid-cols-3"
                data-reveal
              >
                {FIRMA_PRECIOS.map((plan) => (
                  <div
                    key={plan.duracion}
                    className={cn(
                      "site-glass-soft relative flex flex-col items-center justify-center rounded-2xl px-3 py-5 text-center transition-all duration-300 hover:-translate-y-1",
                      plan.ahorro &&
                        "border-[#f5b400]/45 bg-[#f5b400]/10 shadow-[0_18px_50px_-24px_rgba(245,180,0,0.6)]",
                    )}
                  >
                    {plan.etiqueta && (
                      <span className="mb-2 rounded-full bg-[#f5b400] px-2 py-0.5 text-[9px] font-bold tracking-wide text-[#061a38] uppercase">
                        {plan.etiqueta}
                      </span>
                    )}
                    <p className="text-[11px] font-medium tracking-wide text-slate-300 uppercase">
                      {plan.duracion}
                    </p>
                    <p
                      className={cn(
                        "mt-2 font-mono text-3xl font-semibold",
                        plan.ahorro ? "site-gold" : "text-white",
                      )}
                    >
                      ${plan.precio}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Planes de la plataforma */}
        <section id="planes" className="relative scroll-mt-24 py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <div className="max-w-2xl" data-reveal>
              <p className="text-[11px] font-semibold tracking-[0.22em] text-[#f5b400] uppercase">
                Planes de la plataforma
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance text-white sm:text-4xl">
                Elige cómo quieres trabajar
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                Empieza con el Facturador Electrónico y amplía a Contabilidad
                cuando tu negocio o tus clientes lo necesiten.
              </p>
            </div>

            <div className="mt-10 grid gap-5 lg:grid-cols-2">
              {PLANES.map((plan) => {
                const Icono = plan.icon;
                return (
                  <article
                    key={plan.nombre}
                    data-reveal
                    className={cn(
                      "site-glass relative flex flex-col rounded-[2rem] p-6 sm:p-8",
                      plan.destacado &&
                        "border-[#f5b400]/35 bg-gradient-to-br from-[#0a2a53]/80 to-[#061a38]/70",
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={cn(
                            "grid size-11 place-items-center rounded-2xl",
                            plan.destacado
                              ? "bg-[#f5b400]/20 text-[#f8d47a]"
                              : "bg-[#005ace]/25 text-[#9dccff]",
                          )}
                        >
                          <Icono className="size-5" />
                        </span>
                        <div>
                          <h3 className="text-lg font-semibold tracking-tight text-white">
                            {plan.nombre}
                          </h3>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {plan.subtitulo}
                          </p>
                        </div>
                      </div>
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-[10px] font-semibold",
                          plan.destacado
                            ? "border-[#f5b400]/40 bg-[#f5b400]/10 text-[#f8d47a]"
                            : "border-white/10 bg-white/[0.04] text-slate-300",
                        )}
                      >
                        {plan.badge}
                      </span>
                    </div>

                    <p className="mt-4 text-sm leading-relaxed text-slate-300">
                      {plan.descripcion}
                    </p>

                    <ul className="mt-6 flex flex-1 flex-col gap-2.5 border-t border-white/10 pt-5">
                      {plan.items.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 text-[13px] text-slate-200"
                        >
                          <CheckCircle2
                            className={cn(
                              "mt-0.5 size-3.5 shrink-0",
                              plan.destacado
                                ? "text-[#f5b400]"
                                : "text-[#72e0ea]",
                            )}
                          />
                          {item}
                        </li>
                      ))}
                    </ul>

                    <Link
                      href={plan.href}
                      className={cn(
                        "mt-7 h-11 w-full text-sm",
                        plan.destacado ? "site-btn-gold" : "site-btn-glass",
                      )}
                    >
                      {plan.cta}
                      <ArrowRight className="size-4" />
                    </Link>
                  </article>
                );
              })}
            </div>

            <p className="mt-6 text-center text-xs text-slate-400" data-reveal>
              ¿Ya tienes una cuenta?{" "}
              <Link
                href="/login"
                className="font-medium text-[#f8d47a] hover:underline"
              >
                Inicia sesión aquí
              </Link>
              .
            </p>
          </div>
        </section>

        {/* Asesoría y contacto */}
        <section
          id="asesoria"
          className="relative scroll-mt-24 overflow-hidden border-y border-white/10 bg-[#061a38] py-20 sm:py-28"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(38rem_26rem_at_15%_20%,rgba(0,90,206,0.22),transparent_65%),radial-gradient(36rem_24rem_at_90%_80%,rgba(245,180,0,0.12),transparent_65%)]"
          />
          <div className="relative mx-auto grid max-w-6xl gap-10 px-5 sm:px-6 lg:grid-cols-[0.82fr_1.18fr] lg:items-center">
            <div className="relative mx-auto w-full max-w-[340px]" data-reveal>
              <div className="site-glow opacity-40" />
              <div className="site-glass relative overflow-hidden rounded-[2.2rem] p-2">
                <Image
                  src="/asesora-leidy-almeida.jpg"
                  width={1227}
                  height={1600}
                  alt="Leidy Alexandra Almeida Bravo, Contadora Pública Autorizada · MBA"
                  className="h-auto w-full rounded-[1.8rem] object-cover mix-blend-screen"
                />
                <div className="pointer-events-none absolute inset-x-5 bottom-5 rounded-2xl border border-white/15 bg-[#04142e]/80 px-4 py-3 backdrop-blur-xl">
                  <p className="text-[10px] tracking-wide text-slate-400 uppercase">
                    Especialista
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-white">
                    Leidy Alexandra Almeida Bravo
                  </p>
                  <p className="site-gold mt-1 text-[11px] font-semibold">
                    Contadora Pública Autorizada · MBA
                  </p>
                </div>
              </div>
            </div>

            <div id="contacto" className="scroll-mt-28" data-reveal>
              <p className="text-[11px] font-semibold tracking-[0.22em] text-[#f5b400] uppercase">
                Asesoría y contacto
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance text-white sm:text-4xl">
                Leidy Alexandra Almeida Bravo
              </h2>
              <p className="site-gold mt-2 text-sm font-semibold tracking-wide">
                Contadora Pública Autorizada · MBA
              </p>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300">
                Contabilidad, tributación y asesoría empresarial. Soluciones
                contables y tributarias para tu negocio.
              </p>

              <div className="mt-6 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                {ASESORIA_SERVICIOS.map((servicio) => (
                  <p
                    key={servicio}
                    className="flex items-start gap-2 text-[13px] text-slate-200"
                  >
                    <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-[#f5b400]" />
                    {servicio}
                  </p>
                ))}
              </div>

              <div className="mt-7 grid gap-2.5 sm:grid-cols-2">
                <a
                  href={WHATSAPP}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="site-btn-gold h-11 px-4 text-sm"
                >
                  <MessageCircle className="size-4" />
                  WhatsApp
                </a>
                <a
                  href="tel:+593992229115"
                  className="site-btn-glass h-11 px-4 text-sm"
                >
                  <Phone className="size-4" />
                  099 222 9115
                </a>
                <a
                  href="mailto:leidy.almeida04@outlook.es"
                  className="site-glass-soft flex min-w-0 items-center gap-2 rounded-2xl px-4 py-3 text-xs text-slate-200 transition-colors hover:border-white/25 hover:text-white"
                >
                  <Mail className="size-4 shrink-0 text-[#72e0ea]" />
                  <span className="truncate">
                    leidy.almeida04@outlook.es
                  </span>
                </a>
                <div className="site-glass-soft flex items-center gap-2 rounded-2xl px-4 py-3 text-xs text-slate-200">
                  <MapPin className="size-4 shrink-0 text-[#f5b400]" />
                  Guayaquil, Ecuador
                </div>
                <a
                  href="https://www.linkedin.com/in/leidy-almeida-bravo-1560b884"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="site-glass-soft flex items-center gap-2 rounded-2xl px-4 py-3 text-xs text-slate-200 transition-colors hover:border-white/25 hover:text-white sm:col-span-2"
                >
                  <Globe className="size-4 shrink-0 text-[#72e0ea]" />
                  <span className="truncate">
                    LinkedIn: /in/leidy-almeida-bravo-1560b884
                  </span>
                  <ExternalLink className="ml-auto size-3.5 shrink-0 text-slate-400" />
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#030f24]">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Image
              src="/short-logo-2.png"
              width={1395}
              height={310}
              alt="EasyContab"
              className="h-8 w-auto brightness-0 invert"
            />
            <p className="mt-4 max-w-sm text-xs leading-relaxed text-slate-400">
              Facturación electrónica, contabilidad y firma electrónica para
              empresas y contadores del Ecuador.
            </p>
            <div className="mt-4">
              <PoweredBy className="text-slate-400 hover:text-white" />
            </div>
          </div>

          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-slate-300 uppercase">
              Plataforma
            </p>
            <ul className="mt-3 flex flex-col gap-2 text-xs text-slate-400">
              <li>
                <a href="#servicios" className="hover:text-white">
                  Servicios
                </a>
              </li>
              <li>
                <a href="#firma-electronica" className="hover:text-white">
                  Firma electrónica
                </a>
              </li>
              <li>
                <a href="#planes" className="hover:text-white">
                  Planes
                </a>
              </li>
              <li>
                <Link href="/login" className="hover:text-white">
                  Iniciar sesión
                </Link>
              </li>
              <li>
                <Link href="/registro" className="hover:text-white">
                  Crear cuenta
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-slate-300 uppercase">
              Contacto
            </p>
            <ul className="mt-3 flex flex-col gap-2 text-xs text-slate-400">
              <li>
                <a href="tel:+593992229115" className="hover:text-white">
                  099 222 9115
                </a>
              </li>
              <li>
                <a
                  href="mailto:leidy.almeida04@outlook.es"
                  className="hover:text-white"
                >
                  leidy.almeida04@outlook.es
                </a>
              </li>
              <li>Guayaquil, Ecuador</li>
              <li>
                <a
                  href="https://labsproductivity.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white"
                >
                  labsproductivity.com
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 px-5 py-5 text-center text-[11px] text-slate-500">
          © {new Date().getFullYear()} EasyContab · Facturación electrónica,
          contabilidad y firma electrónica · Ecuador
        </div>
      </footer>
    </div>
  );
}
