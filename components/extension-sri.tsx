"use client";

import {
  useActionState,
  useEffect,
  useState,
  useTransition,
} from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  KeyRound,
  Loader2,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import {
  generarTokenExtensionAction,
  revocarTokenExtensionAction,
  type EstadoTokenExtension,
} from "@/app/actions/extension";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type TokenExtensionVista = {
  id: number;
  nombre: string;
  activo: boolean;
  createdAt: string;
  ultimoUso: string | null;
};

function fechaHora(valor: string) {
  return new Intl.DateTimeFormat("es-EC", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Guayaquil",
  }).format(new Date(valor));
}

/**
 * Configuración de la extensión de navegador para comprobantes recibidos.
 * La vinculación principal se hace desde el popup con «Vincular con
 * EasyContab»; aquí quedan los tokens manuales como respaldo.
 */
export function ExtensionSri({
  empresaId,
  tokens,
}: {
  empresaId: number;
  tokens: TokenExtensionVista[];
}) {
  const [estado, formAction, generando] = useActionState<
    EstadoTokenExtension,
    FormData
  >(generarTokenExtensionAction.bind(null, empresaId), {});
  const [copiado, setCopiado] = useState<string | null>(null);
  const [revocandoId, setRevocandoId] = useState<number | null>(null);
  const [tokenRevocadoId, setTokenRevocadoId] = useState<number | null>(null);
  const [errorRevocar, setErrorRevocar] = useState<string | null>(null);
  const [okRevocar, setOkRevocar] = useState<string | null>(null);
  const [revocando, startTransition] = useTransition();

  useEffect(() => {
    if (!copiado) return;
    const t = setTimeout(() => setCopiado(null), 2000);
    return () => clearTimeout(t);
  }, [copiado]);

  async function copiar(texto: string, clave: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(clave);
    } catch {
      setCopiado(null);
    }
  }

  function revocar(tokenId: number) {
    const ok = window.confirm(
      "¿Revocar este token? La extensión dejará de conectarse con él de inmediato.",
    );
    if (!ok) return;
    setErrorRevocar(null);
    setOkRevocar(null);
    setRevocandoId(tokenId);
    startTransition(async () => {
      const r = await revocarTokenExtensionAction(empresaId, tokenId);
      setRevocandoId(null);
      if (r?.error) {
        setErrorRevocar(r.error);
      } else {
        setTokenRevocadoId(tokenId);
        setOkRevocar("Token revocado correctamente.");
      }
    });
  }

  const tokenVisible =
    estado.ok && estado.token && estado.id !== tokenRevocadoId
      ? estado.token
      : null;

  return (
    <Card className="mb-3 w-fit max-w-[calc(100vw-3rem)] rounded-xl">
      <CardContent className="p-0">
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 transition-colors hover:text-primary [&::-webkit-details-marker]:hidden">
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <KeyRound className="size-3.5" />
            </span>
            <span className="text-xs font-semibold tracking-tight">
              Extensión de navegador
            </span>
            <ChevronDown className="ml-auto size-3.5 text-muted-foreground transition-transform group-open:rotate-180" />
          </summary>

          <div className="w-[min(22rem,calc(100vw-4rem))] max-w-full border-t border-border/60 p-3 pt-2.5">
            <p className="mb-3 text-xs text-muted-foreground">
              En el popup pulsa{" "}
              <strong className="font-medium text-foreground">
                Vincular con EasyContab
              </strong>{" "}
              o genera un token manual.
            </p>

            <form
              action={formAction}
              className="flex flex-col gap-2 sm:flex-row sm:items-end"
            >
              <div className="flex flex-1 flex-col gap-1.5">
                <Label htmlFor="token-nombre">Dispositivo (opcional)</Label>
                <Input
                  id="token-nombre"
                  name="nombre"
                  placeholder="Ej. Chrome oficina"
                  maxLength={80}
                  disabled={generando}
                />
              </div>
              <Button type="submit" size="sm" disabled={generando}>
                {generando ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <ShieldCheck />
                )}
                {generando ? "Generando…" : "Generar token"}
              </Button>
            </form>

            {estado.error && (
              <p
                role="alert"
                className="mt-3 flex items-start gap-1.5 text-xs text-destructive"
              >
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                {estado.error}
              </p>
            )}

            {tokenVisible && (
              <div
                role="status"
                className="mt-3 rounded-xl border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] p-3"
              >
                <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--success)]">
                  <CheckCircle2 className="size-4" />
                  Token generado{estado.nombre ? ` para ${estado.nombre}` : ""}
                </p>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    readOnly
                    value={estado.token}
                    aria-label="Token de extensión"
                    onFocus={(e) => e.currentTarget.select()}
                    className="font-mono text-[11px]"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      estado.token && copiar(estado.token, "token")
                    }
                  >
                    {copiado === "token" ? <Check /> : <Copy />}
                    {copiado === "token" ? "Copiado" : "Copiar"}
                  </Button>
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Cópialo ahora; no se volverá a mostrar.
                </p>
              </div>
            )}

            {okRevocar && (
              <p
                role="status"
                className="mt-3 flex items-center gap-1.5 text-xs text-[var(--success)]"
              >
                <CheckCircle2 className="size-3.5" />
                {okRevocar}
              </p>
            )}
            {errorRevocar && (
              <p
                role="alert"
                className="mt-3 flex items-center gap-1.5 text-xs text-destructive"
              >
                <TriangleAlert className="size-3.5" />
                {errorRevocar}
              </p>
            )}

            {tokens.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Tokens
                </p>
                <ul className="divide-y divide-border/60 rounded-xl border border-border/70">
                  {tokens.map((t) => (
                    <li
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-xs font-medium">
                            {t.nombre}
                          </span>
                          <Badge variant={t.activo ? "success" : "muted"}>
                            {t.activo ? "Activo" : "Revocado"}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Creado {fechaHora(t.createdAt)}
                          {t.ultimoUso
                            ? ` · Último uso ${fechaHora(t.ultimoUso)}`
                            : ""}
                        </p>
                      </div>
                      {t.activo && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => revocar(t.id)}
                          disabled={revocando && revocandoId === t.id}
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          {revocando && revocandoId === t.id ? (
                            <Loader2 className="animate-spin" />
                          ) : (
                            <Trash2 />
                          )}
                          Revocar
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </details>
      </CardContent>
    </Card>
  );
}
