import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RefreshCw, BarChart3, BookOpen, ArrowLeft } from "lucide-react";
import { getUsuarioActual } from "@/lib/auth";
import { PoweredBy } from "@/components/powered-by";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = {
  title: "Iniciar sesión",
};

const BENEFICIOS = [
  {
    icon: BarChart3,
    titulo: "Tus empresas en un solo lugar",
    texto:
      "Ventas, compras, IVA y retenciones de todos tus clientes, con dashboard por empresa.",
  },
  {
    icon: BookOpen,
    titulo: "Pensado para contadores del Ecuador",
    texto:
      "Formularios 103 y 104, ATS, retenciones y vencimientos del SRI según el RUC.",
  },
  {
    icon: RefreshCw,
    titulo: "Integración automática con el SRI",
    texto:
      "Importa comprobantes, retenciones y vencimientos directamente desde el SRI, sin trabajo manual.",
  },
];

export default async function LoginPage() {
  const usuario = await getUsuarioActual();
  if (usuario) {
    redirect("/empresas");
  }

  return (
    <div className="grid min-h-svh lg:grid-cols-[1.05fr_1fr]">
      {/* Panel de marca */}
      <div className="relative hidden overflow-hidden border-r border-white/10 bg-[#061c3d] text-white lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(60rem_35rem_at_15%_-10%,#005ace99,transparent_60%),radial-gradient(45rem_30rem_at_105%_110%,#02a7b866,transparent_62%)]"
        />
        <div className="relative flex flex-col items-start gap-3">
          <Image
            src="/short-logo-2.png"
            width={1395}
            height={310}
            alt="EasyContab"
            className="h-10 w-auto brightness-0 invert drop-shadow-sm"
            priority
          />
          <p className="text-[11px] text-white/65 uppercase tracking-wider">
            Facturación electrónica y contabilidad · Ecuador
          </p>
        </div>

        <div className="relative max-w-lg">
          <h1 className="text-3xl font-semibold tracking-tight text-balance xl:text-4xl">
            La contabilidad de todos tus clientes, ordenada y bajo control.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-white/70">
            Administra ventas, compras, retenciones y vencimientos del SRI.
            Tus clientes entran con su propio usuario y ven solo sus finanzas.
          </p>

          <ul className="mt-6 flex flex-col gap-3">
            {BENEFICIOS.map((b) => (
              <li key={b.titulo} className="flex items-start gap-3">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-white/10 ring-1 ring-white/10">
                  <b.icon className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-medium">{b.titulo}</p>
                  <p className="text-xs leading-relaxed text-white/60">
                    {b.texto}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] text-white/45">
            © {new Date().getFullYear()} EasyContab · Facturación electrónica y
            contabilidad
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="size-3.5" />
            Volver al sitio web
          </Link>
        </div>
      </div>

      {/* Formulario */}
      <div className="relative flex flex-col items-center justify-center gap-2 px-5 py-4 sm:gap-0 sm:px-10">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-card/90 px-3 py-1.5 text-[11px] font-medium text-muted-foreground shadow-xs transition-colors hover:bg-accent hover:text-foreground lg:hidden"
        >
          <ArrowLeft className="size-3.5" />
          Volver al sitio web
        </Link>
        <div className="glass-strong w-full max-w-sm rounded-3xl p-5 sm:p-6">
          <div className="mb-3 flex justify-center">
            <Link href="/" aria-label="Volver al sitio web">
              <Image
                src="/logo-easycontab.png"
                width={640}
                height={355}
                alt="EasyContab"
                className="h-auto w-40 dark:brightness-0 dark:invert"
                priority
              />
            </Link>
          </div>

          <h2 className="text-xl font-semibold tracking-tight">
            Bienvenido
          </h2>

          <div className="mt-5">
            <LoginForm />
          </div>

          <p className="mt-4 text-center text-xs text-muted-foreground">
            ¿No tienes cuenta?{" "}
            <Link
              href="/registro"
              className="font-medium text-primary hover:underline"
            >
              Crear cuenta
            </Link>
          </p>

          <div className="mt-2 flex justify-center">
            <PoweredBy />
          </div>
        </div>
      </div>
    </div>
  );
}
