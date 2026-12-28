import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Check,
  Calculator,
  FileText,
  Receipt,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { getUsuarioActual } from "@/lib/auth";
import { PoweredBy } from "@/components/powered-by";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: { absolute: "Facturador Electrónico by EasyContab" },
  description:
    "Facturador Electrónico by EasyContab: emite facturas electrónicas autorizadas por el SRI desde el celular o la computadora. Plan Facturador Electrónico y plan Contabilidad.",
};

const BENEFICIOS = [
  {
    icon: Zap,
    titulo: "Emite en segundos",
    texto:
      "Crea la factura, fírmala con tu certificado .p12 y envíala al SRI sin salir del navegador.",
  },
  {
    icon: ShieldCheck,
    titulo: "Certificado y SRI seguros",
    texto:
      "Tu certificado y credenciales se guardan cifrados por empresa, listos para emitir y consultar.",
  },
  {
    icon: FileText,
    titulo: "RIDE y XML listos",
    texto:
      "Descarga el XML autorizado y el RIDE en PDF con QR para enviarlo a tu cliente.",
  },
  {
    icon: BarChart3,
    titulo: "Crece a Contabilidad",
    texto:
      "Cuando lo necesites, activa el plan superior y tus facturas se integran a ventas y asientos contables.",
  },
];

const PLANES = [
  {
    nombre: "Facturador Electrónico",
    ideal: "by EasyContab · Para emprender y facturar electrónicamente",
    destacado: true,
    items: [
      "Facturas electrónicas SRI",
      "Firma XAdES-BES con tu .p12",
      "RIDE PDF y XML autorizado",
      "Clientes y catálogo de facturación",
      "Certificado y credenciales SRI cifradas",
    ],
  },
  {
    nombre: "Contabilidad",
    ideal: "Para llevar contabilidad completa",
    destacado: false,
    items: [
      "Todo lo del Facturador Electrónico",
      "Ventas, compras y gastos",
      "Plan de cuentas y libro diario",
      "Retenciones y asientos automáticos",
      "Comprobantes SRI, reportes y balances",
    ],
  },
];

export default async function FacturadorLandingPage() {
  const usuario = await getUsuarioActual();
  const primera = usuario?.membresias[0];

  return (
    <div className="relative min-h-svh overflow-x-hidden">
      <header className="glass-subtle sticky top-0 z-30 border-b border-border/60">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2.5 px-4">
          <Link href="/facturador" className="flex items-center gap-2.5">
            <Image
              src="/short-logo-2.png"
              width={1395}
              height={310}
              alt="EasyContab"
              className="h-7 w-auto sm:h-9 dark:brightness-0 dark:invert"
              priority
            />
            <span className="hidden flex-col leading-none border-l border-border/70 pl-2.5 sm:flex">
              <span className="text-[11px] font-semibold tracking-wide">
                Facturador Electrónico
              </span>
              <span className="mt-1 text-[9px] font-medium uppercase tracking-wider text-muted-foreground">
                by EasyContab
              </span>
            </span>
            <Badge variant="secondary" className="hidden md:inline-flex">
              SRI Ecuador
            </Badge>
          </Link>
          <nav className="ml-auto flex items-center gap-1.5">
            {usuario && primera ? (
              <Link
                href={
                  primera.empresa.plan === "FACTURADOR"
                    ? `/empresa/${primera.empresa.id}/facturacion`
                    : `/empresa/${primera.empresa.id}/dashboard`
                }
                className={buttonVariants({ size: "sm" })}
              >
                Ir a mi empresa
                <ArrowRight />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className={buttonVariants({
                    variant: "ghost",
                    size: "sm",
                    className: "hidden sm:inline-flex",
                  })}
                >
                  Iniciar sesión
                </Link>
                <Link
                  href="/registro?plan=FACTURADOR"
                  className={buttonVariants({ size: "sm" })}
                >
                  Crear cuenta
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden border-b border-border">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(45rem_22rem_at_20%_-20%,color-mix(in_oklch,var(--brand-blue)_18%,transparent),transparent_70%),radial-gradient(30rem_18rem_at_95%_5%,color-mix(in_oklch,var(--brand-gold)_18%,transparent),transparent_70%),radial-gradient(30rem_20rem_at_50%_110%,color-mix(in_oklch,var(--brand-teal)_14%,transparent),transparent_70%)]" />
          <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-16 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:py-24">
            <div>
              <Badge variant="secondary" className="mb-4">
                <Sparkles className="size-3" />
                Facturador Electrónico by EasyContab
              </Badge>
              <h1 className="max-w-2xl text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
                Emite facturas electrónicas autorizadas por el SRI, sin
                complicaciones.
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Sube tu certificado, conecta tu empresa y factura desde el
                celular o la computadora. Empieza con el{" "}
                <span className="font-medium text-foreground">
                  Facturador Electrónico by EasyContab
                </span>{" "}
                y pasa a{" "}
                <span className="font-medium text-foreground">Contabilidad</span>{" "}
                cuando tu negocio lo necesite.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/registro?plan=FACTURADOR"
                  className={buttonVariants({ size: "lg" })}
                >
                  Empezar a facturar
                  <ArrowRight />
                </Link>
                <Link
                  href="/login"
                  className={buttonVariants({ variant: "outline", size: "lg" })}
                >
                  Ya tengo cuenta
                </Link>
              </div>
              <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-[var(--success)]" />
                  Facturas, notas de crédito y débito
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-[var(--success)]" />
                  RIDE PDF con QR
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-[var(--success)]" />
                  Multiempresa
                </span>
              </p>
            </div>

            <Card className="glass-strong relative overflow-hidden">
              <div className="border-b border-border/60 bg-primary/5 px-5 py-4">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Nueva factura electrónica
                </p>
                <p className="mt-0.5 font-mono text-sm font-semibold">
                  001-001-000000123
                </p>
              </div>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3 text-xs">
                  <div>
                    <p className="text-muted-foreground">Cliente</p>
                    <p className="mt-0.5 font-medium">DISTRIBUIDORA EL SOL S.A.</p>
                    <p className="font-mono text-[10px] text-muted-foreground">
                      RUC 0990000000001
                    </p>
                  </div>
                  <Badge variant="success">Autorizada</Badge>
                </div>
                <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="font-mono">1,000.00 USD</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">IVA 15%</span>
                    <span className="font-mono">150.00 USD</span>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2 text-sm font-semibold">
                    <span>Total</span>
                    <span className="font-mono">1,150.00 USD</span>
                  </div>
                </div>
                <p className="mt-4 rounded-lg bg-muted/60 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
                  El XML se firma con tu certificado .p12, se envía al SRI y el
                  RIDE queda listo para descargar.
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14">
          <div className="max-w-2xl">
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Todo lo necesario para facturar
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Pensado para contadores y negocios que quieren facturar rápido y
              con respaldo contable cuando crezcan.
            </p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {BENEFICIOS.map((b) => {
              const Icono = b.icon;
              return (
                <Card key={b.titulo} className="h-full">
                  <CardContent className="p-5">
                    <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/10">
                      <Icono className="size-4" />
                    </span>
                    <h3 className="mt-3 text-sm font-semibold">{b.titulo}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {b.texto}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        <section className="border-y border-border/60 bg-card/25 backdrop-blur-md">
          <div className="mx-auto max-w-6xl px-4 py-14">
            <div className="max-w-2xl">
              <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
                Planes simples
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Empieza facturando y activa Contabilidad como plan superior
                cuando quieras.
              </p>
            </div>
            <div className="mt-8 grid gap-4 lg:grid-cols-2">
              {PLANES.map((plan) => (
                <Card
                  key={plan.nombre}
                  className={
                    plan.destacado
                      ? "glass-strong outline outline-1 -outline-offset-1 outline-secondary/50"
                      : ""
                  }
                >
                  <CardContent className="flex h-full flex-col p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="flex items-center gap-2 text-base font-semibold">
                          {plan.nombre === "Contabilidad" ? (
                            <Calculator className="size-4 text-primary" />
                          ) : (
                            <Receipt className="size-4 text-secondary" />
                          )}
                          {plan.nombre}
                        </h3>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {plan.ideal}
                        </p>
                      </div>
                      {plan.destacado && (
                        <Badge variant="secondary">Recomendado para empezar</Badge>
                      )}
                    </div>
                    <ul className="mt-5 flex flex-1 flex-col gap-2.5">
                      {plan.items.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 text-[13px]"
                        >
                          <Check className="mt-0.5 size-3.5 shrink-0 text-[var(--success)]" />
                          {item}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-6">
                      <Link
                        href="/registro?plan=FACTURADOR"
                        className={buttonVariants({
                          variant: plan.destacado ? "default" : "outline",
                          size: "default",
                          className: "w-full",
                        })}
                      >
                        {plan.destacado
                          ? "Crear cuenta y facturar"
                          : "Crear cuenta"}
                        <ArrowRight />
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-border/60 px-4 py-8 text-xs text-muted-foreground">
        <p>EasyContab · Facturador Electrónico · Ecuador</p>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/login" className="hover:text-foreground">
            Acceso a contabilidad y facturación
          </Link>
          <PoweredBy />
        </div>
      </footer>
    </div>
  );
}
