import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Landmark,
  ShieldCheck,
  BarChart3,
  BookOpen,
  Check,
} from "lucide-react";
import { getUsuarioActual } from "@/lib/auth";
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
    icon: ShieldCheck,
    titulo: "Cada cliente ve solo lo suyo",
    texto:
      "Tu cliente entra con su propio usuario y consulta sus finanzas en modo solo lectura.",
  },
];

export default async function LoginPage() {
  const usuario = await getUsuarioActual();
  if (usuario) {
    const primera = usuario.membresias[0];
    redirect(
      primera
        ? primera.empresa.plan === "FACTURADOR"
          ? `/empresa/${primera.empresa.id}/facturacion`
          : `/empresa/${primera.empresa.id}/dashboard`
        : "/empresas",
    );
  }

  return (
    <div className="grid min-h-svh lg:grid-cols-[1.05fr_1fr]">
      {/* Panel de marca */}
      <div className="relative hidden overflow-hidden border-r border-white/10 bg-[oklch(0.22_0.04_260)] text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(60rem_35rem_at_15%_-10%,oklch(0.42_0.075_255/0.6),transparent_60%),radial-gradient(45rem_30rem_at_105%_110%,oklch(0.64_0.155_52/0.38),transparent_62%)]"
        />
        <div className="relative flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-secondary text-secondary-foreground shadow-sm">
            <Landmark className="size-5" />
          </span>
          <div>
            <p className="font-serif text-lg font-semibold tracking-tight">
              EasyContab
            </p>
            <p className="text-[11px] text-white/65 uppercase tracking-wider">
              Facturación electrónica y contabilidad · Ecuador
            </p>
          </div>
        </div>

        <div className="relative max-w-lg">
          <h1 className="text-4xl font-semibold tracking-tight text-balance">
            La contabilidad de todos tus clientes, ordenada y bajo control.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-white/70">
            Administra ventas, compras, retenciones y vencimientos del SRI.
            Tus clientes entran con su propio usuario y ven solo sus finanzas.
          </p>

          <ul className="mt-8 flex flex-col gap-4">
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

        <p className="relative text-[11px] text-white/45">
          © {new Date().getFullYear()} EasyContab · Facturación electrónica y
          contabilidad
        </p>
      </div>

      {/* Formulario */}
      <div className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="glass-strong w-full max-w-md rounded-3xl p-6 sm:p-9">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground">
              <Landmark className="size-5" />
            </span>
            <div>
              <p className="font-serif text-lg font-semibold tracking-tight">
                EasyContab
              </p>
              <p className="text-[11px] text-muted-foreground">
                Facturador Electrónico by EasyContab
              </p>
            </div>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight">
            Bienvenida de nuevo
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Ingresa para administrar las empresas de tus clientes.
          </p>

          <div className="mt-7">
            <LoginForm />
          </div>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            ¿No tienes cuenta?{" "}
            <Link
              href="/registro"
              className="font-medium text-primary hover:underline"
            >
              Crear cuenta
            </Link>
          </p>

          <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            <Check className="size-3 text-[var(--success)]" />
            Conexión cifrada · datos aislados por empresa
          </p>
        </div>
      </div>
    </div>
  );
}
