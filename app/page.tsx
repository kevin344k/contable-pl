import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  FileSignature,
  MessageCircle,
  Phone,
  Receipt,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { getUsuarioActual } from "@/lib/auth";
import { getVersionInfo } from "@/lib/version";
import { cn } from "@/lib/format";
import { PoweredBy } from "@/components/powered-by";
import { ContactForm } from "@/components/contact-form";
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
    iconClass: "bg-[#005ace]/10 text-[#005ace]",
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
    iconClass: "bg-[#02a7b8]/12 text-[#028b99]",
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
    iconClass: "bg-[#f5b400]/15 text-[#b57e00]",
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

const ASESORIA_SERVICIOS = [
  "Declaraciones mensuales y anuales",
  "Devolución de impuestos",
  "Asesoría en obligaciones tributarias y contables",
  "Gestión de nómina y procesos de RRHH",
  "Cumplimiento legal y planificación fiscal",
  "Afiliación del IESS",
  "Creación de empresas SAS",
];

export default async function HomePage() {
  const usuario = await getUsuarioActual();
  const logueado = Boolean(usuario);
  const { version } = getVersionInfo();

  return (
    <div className="site-page relative min-h-svh overflow-x-hidden text-[#0b2350]">
      <SiteMotion />
      <SiteHeader logueado={logueado} />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden pt-32 pb-20 sm:pt-40 sm:pb-28">
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute inset-0 bg-[radial-gradient(56rem_34rem_at_12%_-10%,rgba(0,90,206,0.14),transparent_62%),radial-gradient(42rem_28rem_at_95%_8%,rgba(2,167,184,0.11),transparent_64%),radial-gradient(42rem_26rem_at_55%_115%,rgba(245,180,0,0.10),transparent_68%)]" />
            <div className="site-grid absolute inset-0" />
            <div className="site-orb top-24 -left-24 size-72 bg-[#005ace]/25" />
            <div
              className="site-orb top-1/3 -right-20 size-80 bg-[#02a7b8]/20"
              style={{ animationDelay: "-5s" }}
            />
            <div
              className="site-orb -bottom-24 left-1/3 size-72 bg-[#f5b400]/15"
              style={{ animationDelay: "-9s" }}
            />
          </div>

          <div className="relative mx-auto grid max-w-6xl gap-14 px-5 sm:px-6 lg:grid-cols-[1.08fr_0.92fr] lg:items-center">
            <div>
              <h1 className="site-rise site-delay-1 text-4xl leading-[1.06] font-semibold tracking-tight text-balance text-[#012257] sm:text-6xl">
                Tu contabilidad,{" "}
                <span className="site-gold">más fácil</span> y en orden.
              </h1>

              <p className="site-rise site-delay-2 mt-6 max-w-xl text-[15px] leading-relaxed text-[#526a8f] sm:text-lg">
                Factura electrónica autorizada por el SRI, contabilidad completa
                y firma electrónica con validez legal. Todo en una plataforma
                multiempresa pensada para contadores y empresas del Ecuador.
              </p>

              <div className="site-rise site-delay-3 mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href={logueado ? "/empresas" : "/registro"}
                  className="site-btn-primary h-12 px-6 text-sm"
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
            </div>

            <div className="site-rise site-delay-2 relative mx-auto w-full max-w-[400px]">
              <div className="site-glow" />
              <div className="site-glass relative overflow-hidden rounded-[2.2rem] p-2">
                <div className="relative overflow-hidden rounded-[1.8rem] bg-black">
                  <Image
                    src="/asesora-leidy-almeida.jpg"
                    width={1227}
                    height={1600}
                    alt="Leidy Alexandra Almeida Bravo, Contadora Pública Autorizada · MBA"
                    priority
                    className="h-[430px] w-full object-cover object-top sm:h-[500px]"
                  />
                  <div className="pointer-events-none absolute inset-x-3 top-3 flex justify-end">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f5b400]/50 bg-[#012257]/85 px-3 py-1.5 text-[10px] font-semibold tracking-wide text-[#f8d47a] uppercase backdrop-blur-xl">
                      <Sparkles className="size-3" />
                      Asesoría personalizada
                    </span>
                  </div>
                  <div className="pointer-events-none absolute inset-x-3 bottom-3 rounded-2xl border border-white/15 bg-[#012257]/85 px-4 py-3 backdrop-blur-xl">
                    <p className="text-sm font-semibold text-white">
                      Leidy Alexandra Almeida Bravo
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#f8d47a]">
                      Contadora Pública Autorizada · MBA
                    </p>
                    <p className="mt-1 text-[11px] text-slate-300">
                      Contabilidad · Tributación · Firma electrónica
                    </p>
                  </div>
                </div>
              </div>

              <div className="site-float site-glass absolute -left-4 top-20 hidden items-center gap-2 rounded-2xl px-3.5 py-2.5 text-[11px] text-[#012257] sm:flex">
                <MessageCircle className="size-3.5 text-[#02a7b8]" />
                Atención directa
              </div>
              <div
                className="site-float site-glass absolute -right-4 -bottom-5 hidden items-center gap-2 rounded-2xl px-3.5 py-2.5 text-[11px] text-[#012257] sm:flex"
                style={{ animationDelay: "-6s" }}
              >
                <ShieldCheck className="size-3.5 text-[#b57e00]" />
                Respuesta personalizada
              </div>
            </div>
          </div>
        </section>

        {/* Asesoría */}
        <section
          id="asesoria"
          className="relative scroll-mt-24 overflow-hidden border-b border-[#d9e7f5] bg-white/45 py-16 sm:py-20"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(38rem_22rem_at_10%_10%,rgba(0,90,206,0.18),transparent_65%),radial-gradient(34rem_22rem_at_92%_85%,rgba(245,180,0,0.12),transparent_65%)]"
          />
          <div className="relative mx-auto max-w-6xl px-5 sm:px-6">
            <div className="max-w-2xl" data-reveal>
              <p className="text-[11px] font-semibold tracking-[0.22em] text-[#b57e00] uppercase">
                Asesoría
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance text-[#012257] sm:text-4xl">
                Asesoría contable y tributaria
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#526a8f] sm:text-base">
                Soluciones contables y tributarias para tu negocio.
              </p>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ASESORIA_SERVICIOS.map((servicio, index) => (
                <div
                  key={servicio}
                  data-reveal
                  style={{ transitionDelay: `${(index % 3) * 80}ms` }}
                  className="site-glass-soft flex items-start gap-2.5 rounded-2xl px-4 py-3.5 text-[13px] text-[#0b2350] transition-colors hover:border-[#02a7b8]/45"
                >
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-[#b57e00]" />
                  {servicio}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Servicios */}
        <section
          id="servicios"
          className="relative scroll-mt-24 py-20 sm:py-28"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <div className="max-w-2xl" data-reveal>
              <p className="text-[11px] font-semibold tracking-[0.22em] text-[#b57e00] uppercase">
                Servicios
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance text-[#012257] sm:text-4xl">
                Una plataforma, tres soluciones
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#526a8f] sm:text-base">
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
                    className="site-glass group relative flex flex-col rounded-[1.75rem] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-[#02a7b8]/45"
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
                      <span className="rounded-full border border-[#d9e7f5] bg-white/65 px-2.5 py-1 text-[10px] font-medium text-[#526a8f]">
                        {servicio.tag}
                      </span>
                    </div>
                    <h3 className="mt-5 text-lg font-semibold tracking-tight text-[#012257]">
                      {servicio.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#526a8f]">
                      {servicio.text}
                    </p>
                    <ul className="mt-5 flex flex-1 flex-col gap-2.5 border-t border-[#d9e7f5] pt-5">
                      {servicio.items.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 text-[13px] text-[#0b2350]"
                        >
                          <Check className="mt-0.5 size-3.5 shrink-0 text-[#b57e00]" />
                          {item}
                        </li>
                      ))}
                    </ul>
                    <Link
                      href={servicio.href}
                      className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#005ace] transition-colors hover:text-[#003e91]"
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
          className="relative scroll-mt-24 overflow-hidden border-y border-[#d9e7f5] bg-white/55 py-20 sm:py-28"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(40rem_24rem_at_85%_10%,rgba(245,180,0,0.14),transparent_65%),radial-gradient(46rem_28rem_at_5%_90%,rgba(2,167,184,0.14),transparent_65%)]"
          />
          <div className="relative mx-auto max-w-6xl px-5 sm:px-6">
            <div className="max-w-2xl" data-reveal>
              <p className="text-[11px] font-semibold tracking-[0.22em] text-[#b57e00] uppercase">
                Firma electrónica
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance text-[#012257] sm:text-4xl">
                Firma electrónica rápida, segura y{" "}
                <span className="site-gold">100% digital</span>.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#526a8f] sm:text-base">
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
                <span className="relative inline-flex items-center gap-1.5 rounded-full border border-[#f5b400]/35 bg-[#f5b400]/10 px-3 py-1 text-[10px] font-semibold tracking-wide text-[#b57e00] uppercase">
                  <Sparkles className="size-3" />
                  Promoción especial
                </span>
                <p className="relative mt-6 text-sm text-[#526a8f]">
                  Desde solo
                </p>
                <div className="relative mt-1 flex items-end gap-3">
                  <span className="site-gold font-mono text-6xl leading-none font-semibold sm:text-7xl">
                    $9
                  </span>
                  <span className="pb-2 text-sm text-[#526a8f]">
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
                      className="flex items-center gap-2 rounded-xl border border-[#d9e7f5] bg-white/65 px-3 py-2 text-xs text-[#0b2350]"
                    >
                      <CheckCircle2 className="size-3.5 shrink-0 text-[#b57e00]" />
                      {item}
                    </li>
                  ))}
                </ul>

                <div className="relative mt-7 flex flex-wrap gap-3">
                  <a
                    href={WHATSAPP}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="site-btn-primary h-11 px-5 text-sm"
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
                <p className="relative mt-4 text-[11px] text-[#526a8f]">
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
                    <p className="text-[11px] font-medium tracking-wide text-[#526a8f] uppercase">
                      {plan.duracion}
                    </p>
                    <p
                      className={cn(
                        "mt-2 font-mono text-3xl font-semibold",
                        plan.ahorro ? "site-gold" : "text-[#012257]",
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
              <p className="text-[11px] font-semibold tracking-[0.22em] text-[#b57e00] uppercase">
                Planes de la plataforma
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance text-[#012257] sm:text-4xl">
                Elige cómo quieres trabajar
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#526a8f] sm:text-base">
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
                        "border-[#005ace]/30 bg-gradient-to-br from-[#eef6ff] to-white/70",
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={cn(
                            "grid size-11 place-items-center rounded-2xl",
                            plan.destacado
                              ? "bg-[#f5b400]/15 text-[#b57e00]"
                              : "bg-[#005ace]/10 text-[#005ace]",
                          )}
                        >
                          <Icono className="size-5" />
                        </span>
                        <div>
                          <h3 className="text-lg font-semibold tracking-tight text-[#012257]">
                            {plan.nombre}
                          </h3>
                          <p className="mt-0.5 text-[11px] text-[#526a8f]">
                            {plan.subtitulo}
                          </p>
                        </div>
                      </div>
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-[10px] font-semibold",
                          plan.destacado
                            ? "border-[#f5b400]/40 bg-[#f5b400]/10 text-[#b57e00]"
                            : "border-[#d9e7f5] bg-white/65 text-[#526a8f]",
                        )}
                      >
                        {plan.badge}
                      </span>
                    </div>

                    <p className="mt-4 text-sm leading-relaxed text-[#526a8f]">
                      {plan.descripcion}
                    </p>

                    <ul className="mt-6 flex flex-1 flex-col gap-2.5 border-t border-[#d9e7f5] pt-5">
                      {plan.items.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 text-[13px] text-[#0b2350]"
                        >
                          <CheckCircle2
                            className={cn(
                              "mt-0.5 size-3.5 shrink-0",
                              plan.destacado
                                ? "text-[#b57e00]"
                                : "text-[#02a7b8]",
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
                        plan.destacado ? "site-btn-primary" : "site-btn-glass",
                      )}
                    >
                      {plan.cta}
                      <ArrowRight className="size-4" />
                    </Link>
                  </article>
                );
              })}
            </div>

            <p className="mt-6 text-center text-xs text-[#526a8f]" data-reveal>
              ¿Ya tienes una cuenta?{" "}
              <Link
                href="/login"
                className="font-medium text-[#005ace] hover:underline"
              >
                Inicia sesión aquí
              </Link>
              .
            </p>
          </div>
        </section>


        {/* Contacto */}
        <section
          id="contacto"
          className="relative scroll-mt-24 overflow-hidden border-t border-[#d9e7f5] bg-white/45 py-16 sm:py-20"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(40rem_24rem_at_15%_15%,rgba(0,90,206,0.2),transparent_65%),radial-gradient(34rem_22rem_at_90%_85%,rgba(245,180,0,0.12),transparent_65%)]"
          />
          <div className="relative mx-auto grid max-w-6xl gap-8 px-5 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
            <div data-reveal>
              <p className="text-[11px] font-semibold tracking-[0.22em] text-[#b57e00] uppercase">
                Contacto
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-balance text-[#012257] sm:text-4xl">
                Hablemos de tu empresa
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#526a8f]">
                Cuéntanos qué necesitas y te contactamos. También puedes
                escribirnos directamente a{" "}
                <a
                  href="mailto:contacto@easycontab.com"
                  className="font-medium text-[#005ace] hover:underline"
                >
                  contacto@easycontab.com
                </a>
                .
              </p>
              <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#d9e7f5] bg-white/65 px-3.5 py-2 text-xs text-[#0b2350]">
                <span className="size-2 rounded-full bg-[#f5b400] shadow-[0_0_12px_rgba(245,180,0,0.7)]" />
                Atención personalizada para empresas y emprendedores
              </div>
            </div>
            <ContactForm />
          </div>
        </section>
      </main>

      <footer className="border-t border-[#d9e7f5] bg-white/70">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Image
              src="/short-logo-2.png"
              width={1395}
              height={310}
              alt="EasyContab"
              className="h-8 w-auto"
            />
            <p className="mt-4 max-w-sm text-xs leading-relaxed text-[#526a8f]">
              Facturación electrónica, contabilidad y firma electrónica para
              empresas y contadores del Ecuador.
            </p>
            <div className="mt-4">
              <PoweredBy className="text-[#526a8f] hover:text-[#005ace]" />
            </div>
          </div>

          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-[#526a8f] uppercase">
              Plataforma
            </p>
            <ul className="mt-3 flex flex-col gap-2 text-xs text-[#526a8f]">
              <li>
                <a href="#servicios" className="hover:text-[#005ace]">
                  Servicios
                </a>
              </li>
              <li>
                <a href="#firma-electronica" className="hover:text-[#005ace]">
                  Firma electrónica
                </a>
              </li>
              <li>
                <a href="#planes" className="hover:text-[#005ace]">
                  Planes
                </a>
              </li>
              <li>
                <Link href="/login" className="hover:text-[#005ace]">
                  Iniciar sesión
                </Link>
              </li>
              <li>
                <Link href="/registro" className="hover:text-[#005ace]">
                  Crear cuenta
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-[#526a8f] uppercase">
              Contacto
            </p>
            <ul className="mt-3 flex flex-col gap-2 text-xs text-[#526a8f]">
              <li>
                <a
                  href="mailto:contacto@easycontab.com"
                  className="hover:text-[#005ace]"
                >
                  contacto@easycontab.com
                </a>
              </li>
              <li>
                <a
                  href="https://labsproductivity.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#005ace]"
                >
                  labsproductivity.com
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[#d9e7f5] px-5 py-5 text-center text-[11px] text-[#7d92ad]">
          © {new Date().getFullYear()} EasyContab · Facturación electrónica,
          contabilidad y firma electrónica · Ecuador · v{version}
        </div>
      </footer>
    </div>
  );
}
