import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireUsuario } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { PoweredBy } from "@/components/powered-by";
import { VincularExtension } from "@/components/vincular-extension";

export const metadata: Metadata = { title: "Vincular extensión" };

export default async function VincularExtensionPage() {
  const usuario = await requireUsuario();
  const empresas = usuario.membresias
    .filter(
      (m) => m.rol === "CONTADOR" && m.empresa.plan === "CONTABILIDAD",
    )
    .map((m) => ({
      id: m.empresa.id,
      razonSocial: m.empresa.razonSocial,
      identificacion: m.empresa.identificacion,
    }));

  return (
    <div className="flex min-h-svh flex-col">
      <header className="glass-subtle sticky top-0 z-30 border-b border-border/60">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-2.5 px-4">
          <Link href="/empresas" className="flex items-center gap-2.5">
            <Image
              src="/short-logo-2.png"
              width={1395}
              height={310}
              alt="EasyContab"
              className="h-8 w-auto dark:brightness-0 dark:invert"
              priority
            />
          </Link>
          <Link
            href="/empresas"
            className={`${buttonVariants({ variant: "outline", size: "sm" })} ml-auto`}
          >
            <ArrowLeft />
            Mis empresas
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 py-10">
        {empresas.length === 0 ? (
          <Card className="w-full max-w-lg">
            <CardContent className="p-6 text-center">
              <h2 className="text-base font-semibold tracking-tight">
                No hay empresas disponibles para vincular
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Necesitas ser contador de una empresa con plan Contabilidad para
                conectar la extensión.
              </p>
              <Link
                href="/empresas"
                className={`${buttonVariants({ size: "sm" })} mt-4`}
              >
                Ir a mis empresas
              </Link>
            </CardContent>
          </Card>
        ) : (
          <VincularExtension empresas={empresas} />
        )}
      </main>

      <footer className="mt-auto flex justify-center border-t border-border/60 px-4 py-5">
        <PoweredBy />
      </footer>
    </div>
  );
}
