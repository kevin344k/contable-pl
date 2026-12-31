"use client";

import { useActionState, useEffect, useState } from "react";
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import {
  vincularExtensionAction,
  type EstadoTokenExtension,
} from "@/app/actions/extension";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

export type EmpresaVinculable = {
  id: number;
  razonSocial: string;
  identificacion: string;
};

type ResultadoExtension =
  | {
      token: string;
      estado: "vinculada";
      empresa?: { razonSocial: string; identificacion: string };
    }
  | { token: string; estado: "sin_extension" }
  | { token: string; estado: "error"; error: string };

/**
 * Página de auto-vinculación: el contador elige una empresa con su sesión
 * abierta y el token se envía por `window.postMessage` al content script de la
 * extensión (`bridge.js`), que lo guarda sin copiar/pegar.
 */
export function VincularExtension({
  empresas,
}: {
  empresas: EmpresaVinculable[];
}) {
  const [empresaId, setEmpresaId] = useState(String(empresas[0]?.id ?? ""));
  const [estado, formAction, pendiente] = useActionState<
    EstadoTokenExtension,
    FormData
  >(vincularExtensionAction, {});
  const [resultado, setResultado] = useState<ResultadoExtension | null>(null);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!estado.ok || !estado.token) return;
    const token = estado.token;
    let activo = true;

    function onMessage(event: MessageEvent) {
      if (!activo || event.source !== window || event.origin !== window.location.origin) {
        return;
      }
      const data = event.data as
        | {
            type?: string;
            ok?: boolean;
            empresa?: { razonSocial?: string; identificacion?: string };
            error?: string;
          }
        | null;
      if (!data || data.type !== "easycontab-extension-paired") return;
      if (data.ok) {
        setResultado({
          token,
          estado: "vinculada",
          empresa: data.empresa
            ? {
                razonSocial: data.empresa.razonSocial ?? "",
                identificacion: data.empresa.identificacion ?? "",
              }
            : undefined,
        });
      } else {
        setResultado({
          token,
          estado: "error",
          error: data.error || "No se pudo guardar el token en la extensión.",
        });
      }
    }

    window.addEventListener("message", onMessage);
    window.postMessage(
      { type: "easycontab-extension-token", token },
      window.location.origin,
    );
    const timer = setTimeout(() => {
      if (!activo) return;
      setResultado((prev) =>
        prev && prev.token === token
          ? prev
          : { token, estado: "sin_extension" },
      );
    }, 2500);

    return () => {
      activo = false;
      window.removeEventListener("message", onMessage);
      clearTimeout(timer);
    };
  }, [estado.ok, estado.token]);

  useEffect(() => {
    if (!copiado) return;
    const t = setTimeout(() => setCopiado(false), 2000);
    return () => clearTimeout(t);
  }, [copiado]);

  const token = estado.ok && estado.token ? estado.token : null;
  const resultadoActual =
    token && resultado?.token === token ? resultado : null;
  const vinculada = resultadoActual?.estado === "vinculada";

  async function copiarToken() {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  const empresaSeleccionada =
    empresas.find((e) => String(e.id) === empresaId) ?? empresas[0];

  return (
    <Card className="w-full max-w-lg">
      <CardContent className="p-6">
        {vinculada ? (
          <div
            role="status"
            className="flex flex-col items-center gap-3 py-4 text-center"
          >
            <span className="grid size-12 place-items-center rounded-2xl bg-[color-mix(in_oklch,var(--success)_15%,transparent)] text-[var(--success)]">
              <CheckCircle2 className="size-6" />
            </span>
            <div>
              <h2 className="text-base font-semibold tracking-tight">
                Extensión vinculada correctamente
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                La extensión quedó conectada a{" "}
                <strong className="text-foreground">
                  {resultadoActual.empresa?.razonSocial ||
                    empresaSeleccionada?.razonSocial ||
                    "la empresa"}
                </strong>
                {resultadoActual.empresa?.identificacion ||
                empresaSeleccionada?.identificacion ? (
                  <>
                    {" "}
                    (RUC{" "}
                    {resultadoActual.empresa?.identificacion ||
                      empresaSeleccionada?.identificacion}
                    )
                  </>
                ) : null}
                .
              </p>
            </div>
            <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
              Ya puedes cerrar esta pestaña. Abre el popup de la extensión y
              verás el nombre de la empresa vinculada.
            </p>
          </div>
        ) : (
          <>
            <div className="mb-4 flex items-start gap-2.5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <Building2 className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-semibold tracking-tight">
                  Vincular extensión EasyContab SRI
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Elige la empresa con la que se conectará la extensión. El
                  token se enviará automáticamente a la extensión instalada en
                  este navegador, sin copiar ni pegar.
                </p>
              </div>
            </div>

            <form action={formAction} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="empresa-vincular">Empresa</Label>
                <Select
                  id="empresa-vincular"
                  name="empresaId"
                  value={empresaId}
                  onChange={(e) => setEmpresaId(e.target.value)}
                  disabled={pendiente}
                >
                  {empresas.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.razonSocial} · RUC {e.identificacion}
                    </option>
                  ))}
                </Select>
              </div>

              <Button type="submit" disabled={pendiente}>
                {pendiente ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <ShieldCheck />
                )}
                {pendiente ? "Vinculando…" : "Vincular esta extensión"}
              </Button>
            </form>

            {estado.error && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
              >
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                <span>{estado.error}</span>
              </div>
            )}

            {token && !resultadoActual && (
              <div
                role="status"
                className="mt-4 flex items-center gap-2 rounded-xl border border-border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground"
              >
                <Loader2 className="size-4 shrink-0 animate-spin text-primary" />
                Conectando con la extensión…
              </div>
            )}

            {token && resultadoActual?.estado === "error" && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
              >
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                <span>{resultadoActual.error}</span>
              </div>
            )}

            {token && resultadoActual?.estado === "sin_extension" && (
              <div className="mt-4 rounded-xl border border-[color-mix(in_oklch,var(--warning)_45%,transparent)] bg-[color-mix(in_oklch,var(--warning)_12%,transparent)] p-3 text-xs">
                <p className="flex items-start gap-1.5 font-medium text-[oklch(0.5_0.13_70)] dark:text-[var(--warning)]">
                  <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                  No se detectó la extensión en este navegador.
                </p>
                <p className="mt-1.5 leading-relaxed text-muted-foreground">
                  Instala o recarga la extensión en{" "}
                  <code className="font-mono">chrome://extensions</code> y pulsa
                  de nuevo «Vincular esta extensión». Si prefieres, copia este
                  token y pégalo manualmente en el popup:
                </p>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    readOnly
                    value={token}
                    aria-label="Token de extensión"
                    onFocus={(e) => e.currentTarget.select()}
                    className="font-mono text-[11px]"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={copiarToken}
                  >
                    {copiado ? <Check /> : <Copy />}
                    {copiado ? "Copiado" : "Copiar"}
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
