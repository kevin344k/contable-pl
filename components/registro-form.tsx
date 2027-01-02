"use client";

import { useActionState, useState } from "react";
import { Loader2, TriangleAlert, UserPlus } from "lucide-react";
import { registroAction, type EstadoRegistro } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";

export function RegistroForm({
  plan = "CONTABILIDAD",
}: {
  plan?: "FACTURADOR" | "CONTABILIDAD";
} = {}) {
  const [estado, accion, pendiente] = useActionState<
    EstadoRegistro,
    FormData
  >(registroAction, {});
  const [nombres, setNombres] = useState("");
  const [identificacion, setIdentificacion] = useState("");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [confirmarClave, setConfirmarClave] = useState("");

  return (
    <form action={accion} className="flex flex-col gap-3.5">
      <input type="hidden" name="plan" value={plan} />
      {estado.error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
        >
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
          <span>{estado.error}</span>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="reg-nombres">Nombres y apellidos</Label>
        <Input
          id="reg-nombres"
          name="nombres"
          autoComplete="name"
          placeholder="Ej. Kevin Ponce"
          maxLength={150}
          value={nombres}
          onChange={(e) => setNombres(e.target.value)}
          required
        />
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="reg-ident">Cédula / RUC</Label>
          <Input
            id="reg-ident"
            name="identificacion"
            autoComplete="off"
            placeholder="0990000002"
            maxLength={20}
            className="font-mono"
            value={identificacion}
            onChange={(e) => setIdentificacion(e.target.value)}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="reg-correo">Correo electrónico</Label>
          <Input
            id="reg-correo"
            name="correo"
            type="email"
            autoComplete="email"
            placeholder="tucorreo@ejemplo.ec"
            maxLength={150}
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="reg-clave">Contraseña</Label>
          <PasswordInput
            id="reg-clave"
            name="clave"
            autoComplete="new-password"
            placeholder="Mínimo 8 caracteres"
            minLength={8}
            maxLength={100}
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="reg-clave2">Repite la contraseña</Label>
          <PasswordInput
            id="reg-clave2"
            name="confirmarClave"
            autoComplete="new-password"
            placeholder="Escríbela de nuevo"
            minLength={8}
            maxLength={100}
            value={confirmarClave}
            onChange={(e) => setConfirmarClave(e.target.value)}
            required
          />
        </div>
      </div>

      <p className="rounded-lg bg-muted/60 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
        Tu cuenta empieza{" "}
        <span className="font-medium text-foreground">vacía</span> y separada de
        los datos demo. Al entrar podrás crear tu primera empresa
        {plan === "FACTURADOR"
          ? " con el Facturador Electrónico by EasyContab y emitir facturas autorizadas por el SRI."
          : " (con su plan de cuentas, cuentas por defecto y tipos de retención base)"}{" "}
        y agregar más empresas cuando quieras desde{" "}
        <span className="font-medium text-foreground">Empresas</span>.
      </p>

      <Button type="submit" size="lg" disabled={pendiente} className="mt-1">
        {pendiente ? <Loader2 className="animate-spin" /> : <UserPlus />}
        {pendiente ? "Creando cuenta…" : "Crear cuenta"}
      </Button>
    </form>
  );
}
