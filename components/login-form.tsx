"use client";

import { useActionState } from "react";
import { Loader2, LogIn, Sparkles, TriangleAlert } from "lucide-react";
import { loginAction, demoAction, type EstadoLogin } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const inicial: EstadoLogin = {};

export function LoginForm() {
  const [estado, accion, pendiente] = useActionState(loginAction, inicial);
  const [estadoDemo, accionDemo, pendienteDemo] = useActionState(
    demoAction,
    inicial,
  );

  return (
    <div className="flex w-full flex-col gap-5">
      <form action={accion} className="flex flex-col gap-4">
        {estado.error && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
            <span>{estado.error}</span>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="correo">Correo electrónico</Label>
          <Input
            id="correo"
            name="correo"
            type="email"
            autoComplete="email"
            placeholder="contadora@demo.ec"
            defaultValue="contadora@demo.ec"
            required
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="clave">Contraseña</Label>
            <span className="text-[11px] text-muted-foreground">
              ¿Olvidaste tu clave? · Próximamente
            </span>
          </div>
          <Input
            id="clave"
            name="clave"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            defaultValue="demo1234"
            required
          />
        </div>

        <Button type="submit" size="lg" disabled={pendiente} className="mt-1">
          {pendiente ? (
            <Loader2 className="animate-spin" />
          ) : (
            <LogIn />
          )}
          {pendiente ? "Ingresando…" : "Ingresar"}
        </Button>
      </form>

      <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        o explora sin cuenta
        <span className="h-px flex-1 bg-border" />
      </div>

      <form action={accionDemo}>
        {estadoDemo.error && (
          <p className="mb-2 text-xs text-destructive">{estadoDemo.error}</p>
        )}
        <Button
          type="submit"
          variant="outline"
          size="lg"
          disabled={pendienteDemo}
          className="w-full"
        >
          {pendienteDemo ? (
            <Loader2 className="animate-spin" />
          ) : (
            <Sparkles />
          )}
          {pendienteDemo ? "Preparando demo…" : "Entrar al modo demo"}
        </Button>
      </form>

      <div className="rounded-xl border border-border bg-muted/40 p-3.5 text-[11px] leading-relaxed text-muted-foreground">
        <p className="mb-1 font-medium text-foreground">Cuentas de demostración</p>
        <p>
          <span className="font-medium text-foreground">Contadora:</span>{" "}
          contadora@demo.ec · demo1234
        </p>
        <p>
          <span className="font-medium text-foreground">Cliente:</span>{" "}
          cliente@demo.ec · demo1234
        </p>
      </div>
    </div>
  );
}
