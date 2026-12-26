"use client";

import { useActionState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import {
  eliminarCredencialSriAction,
  guardarCredencialSriAction,
  probarCredencialSriAction,
  type EstadoCredencialSri,
} from "@/app/actions/sri-credenciales";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fechaCorta } from "@/lib/format";

export type CredencialSriVista = {
  usuario: string;
  ciAdicional: string | null;
  activo: boolean;
  ultimaConexion: string | null;
  ultimoError: string | null;
  createdAt: string;
  updatedAt: string;
  subidoPor: string | null;
};

const SRI_PORTAL_URL = "https://srienlinea.sri.gob.ec/sri-en-linea/";

function MensajeEstado({ estado }: { estado: EstadoCredencialSri }) {
  if (estado.error) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
      >
        <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
        <span className="flex-1">{estado.error}</span>
      </div>
    );
  }
  if (estado.ok) {
    return (
      <div
        role="status"
        className="flex items-start gap-2 rounded-lg border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] px-3 py-2.5 text-xs text-foreground"
      >
        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-[var(--success)]" />
        <span className="flex-1">{estado.mensaje}</span>
      </div>
    );
  }
  return null;
}

export function CredencialesSri({
  empresaId,
  credencial,
}: {
  empresaId: number;
  credencial: CredencialSriVista | null;
}) {
  const [estadoGuardar, accionGuardar, pendienteGuardar] = useActionState<
    EstadoCredencialSri,
    FormData
  >(guardarCredencialSriAction.bind(null, empresaId), {});

  const [estadoProbar, accionProbar, pendienteProbar] = useActionState<
    EstadoCredencialSri,
    FormData
  >(probarCredencialSriAction.bind(null, empresaId), {});

  const [estadoEliminar, accionEliminar, pendienteEliminar] = useActionState<
    EstadoCredencialSri,
    FormData
  >(eliminarCredencialSriAction.bind(null, empresaId), {});

  return (
    <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <Globe className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold tracking-tight">
                  Credenciales de SRI en Línea
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Usuario y clave del contribuyente para verificar el acceso y
                  preparar la consulta de comprobantes en el portal del SRI.
                </p>
              </div>
            </div>
            {credencial && (
              <Badge variant={credencial.ultimaConexion ? "success" : "muted"}>
                {credencial.ultimaConexion
                  ? "Acceso verificado"
                  : "Sin verificar"}
              </Badge>
            )}
          </div>

          {credencial ? (
            <dl className="mt-4 grid gap-x-6 gap-y-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Usuario SRI</dt>
                <dd className="mt-0.5 flex items-center gap-1.5 font-mono font-medium">
                  <UserRound className="size-3.5 shrink-0 text-muted-foreground" />
                  {credencial.usuario}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">C.I. adicional</dt>
                <dd className="mt-0.5 font-medium">
                  {credencial.ciAdicional || "No aplica"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Última verificación</dt>
                <dd className="mt-0.5 font-medium">
                  {credencial.ultimaConexion
                    ? fechaCorta(credencial.ultimaConexion)
                    : "Aún no verificada"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Actualizado</dt>
                <dd className="mt-0.5 font-medium">
                  {fechaCorta(credencial.updatedAt)}
                  {credencial.subidoPor ? ` · ${credencial.subidoPor}` : ""}
                </dd>
              </div>
              {credencial.ultimoError && (
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">Último error</dt>
                  <dd className="mt-1 rounded-lg border border-destructive/25 bg-destructive/8 px-3 py-2 text-[11px] leading-relaxed text-destructive">
                    {credencial.ultimoError}
                  </dd>
                </div>
              )}
            </dl>
          ) : (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
              <span>
                Aún no hay credenciales de SRI en Línea guardadas para esta
                empresa. Ingrésalas abajo; la clave queda cifrada y no se vuelve
                a mostrar.
              </span>
            </div>
          )}

          {credencial && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
              <form action={accionProbar}>
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  disabled={pendienteProbar}
                >
                  {pendienteProbar ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <RefreshCw />
                  )}
                  {pendienteProbar ? "Probando conexión…" : "Probar conexión"}
                </Button>
              </form>
              <a
                href={SRI_PORTAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <ExternalLink className="size-3.5" />
                Abrir SRI en Línea
              </a>
              <form
                action={accionEliminar}
                onSubmit={(event) => {
                  if (
                    !window.confirm(
                      "¿Eliminar las credenciales de SRI en Línea de esta empresa? Podrás volver a guardarlas después.",
                    )
                  ) {
                    event.preventDefault();
                  }
                }}
                className="ml-auto"
              >
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  disabled={pendienteEliminar}
                  className="text-destructive hover:bg-destructive/10"
                >
                  {pendienteEliminar ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <TriangleAlert />
                  )}
                  {pendienteEliminar ? "Eliminando…" : "Eliminar"}
                </Button>
              </form>
            </div>
          )}

          {(estadoProbar.error ||
            estadoProbar.ok ||
            estadoEliminar.error ||
            estadoEliminar.ok) && (
            <div className="mt-3 flex flex-col gap-2">
              <MensajeEstado estado={estadoProbar} />
              <MensajeEstado estado={estadoEliminar} />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <div className="mb-3 flex items-start gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <KeyRound className="size-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold tracking-tight">
                {credencial
                  ? "Actualizar credenciales SRI"
                  : "Agregar credenciales SRI"}
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                Usa el RUC o cédula del titular de la cuenta de SRI en Línea.
                Si tienes un usuario adicional, agrega su C.I. adicional.
              </p>
            </div>
          </div>

          {(estadoGuardar.error || estadoGuardar.ok) && (
            <div className="mb-3">
              <MensajeEstado estado={estadoGuardar} />
            </div>
          )}

          <form
            key={credencial?.updatedAt ?? "sin-credencial-sri"}
            action={accionGuardar}
            className="flex flex-col gap-3"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sri-usuario">RUC, cédula o pasaporte</Label>
                <Input
                  id="sri-usuario"
                  name="usuario"
                  defaultValue={credencial?.usuario ?? ""}
                  placeholder="1700000000001"
                  maxLength={20}
                  autoComplete="off"
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sri-ci-adicional">C.I. adicional (opcional)</Label>
                <Input
                  id="sri-ci-adicional"
                  name="ciAdicional"
                  defaultValue={credencial?.ciAdicional ?? ""}
                  placeholder="Solo usuario adicional"
                  inputMode="numeric"
                  maxLength={10}
                  autoComplete="off"
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sri-clave">Clave de SRI en Línea</Label>
              <Input
                id="sri-clave"
                name="clave"
                type="password"
                placeholder={
                  credencial
                    ? "Escribe la clave para guardar/actualizar"
                    : "Clave de SRI en Línea"
                }
                autoComplete="new-password"
                maxLength={200}
                required
              />
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                La clave se cifra con AES-256-GCM antes de guardarse y nunca se
                muestra ni se devuelve al navegador.
              </p>
            </div>
            <div className="flex justify-end">
              <Button type="submit" disabled={pendienteGuardar}>
                {pendienteGuardar ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <KeyRound />
                )}
                {pendienteGuardar
                  ? "Guardando…"
                  : credencial
                    ? "Actualizar credenciales"
                    : "Guardar credenciales"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
