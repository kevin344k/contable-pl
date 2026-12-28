import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getUsuarioActual } from "@/lib/auth";
import { PoweredBy } from "@/components/powered-by";
import { RegistroForm } from "@/components/registro-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = { title: "Crear cuenta" };

export default async function RegistroPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const sp = await searchParams;
  const plan =
    sp.plan === "FACTURADOR" ? ("FACTURADOR" as const) : ("CONTABILIDAD" as const);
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
    <div className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="mb-6 flex flex-col items-start gap-2">
          <Image
            src="/short-logo-2.png"
            width={1395}
            height={310}
            alt="EasyContab"
            className="h-9 w-auto dark:brightness-0 dark:invert"
            priority
          />
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {plan === "FACTURADOR"
              ? "Facturador Electrónico by EasyContab"
              : "Facturación electrónica y contabilidad · Ecuador"}
          </p>
        </div>

        <Card className="glass-strong rounded-3xl">
          <CardHeader>
            <CardTitle className="text-xl">Crea tu cuenta</CardTitle>
            <CardDescription>
              {plan === "FACTURADOR"
                ? "Empieza con el Facturador Electrónico by EasyContab y emite facturas autorizadas por el SRI. Puedes pasar al plan Contabilidad cuando quieras."
                : "Empieza desde cero con tus propias empresas en EasyContab. Los datos de demostración quedan aparte, en las cuentas demo."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <RegistroForm plan={plan} />
          </CardContent>
        </Card>

        <p className="mt-5 text-center text-xs text-muted-foreground">
          ¿Ya tienes cuenta?{" "}
          <Link
            href="/login"
            className="font-medium text-primary hover:underline"
          >
            Inicia sesión
          </Link>
        </p>
        <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
          <ShieldCheck className="size-3 text-[var(--success)]" />
          EasyContab · Tus empresas y movimientos quedan aislados de la demo
        </p>
        <div className="mt-4 flex justify-center">
          <PoweredBy />
        </div>
      </div>
    </div>
  );
}
