"use client";

import {
  useActionState,
  useEffect,
  useId,
  useState,
  useTransition,
} from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import {
  generarTokenExtensionAction,
  revocarTokenExtensionAction,
  type EstadoTokenExtension,
} from "@/app/actions/extension";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

/** Botón + modal de configuración de la extensión de navegador. */
export function ExtensionSri({
  empresaId,
  tokens,
}: {
  empresaId: number;
  tokens: TokenExtensionVista[];
}) {
  const [abierto, setAbierto] = useState(false);

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => setAbierto(true)}
      >
        <KeyRound />
        Extensión de navegador
      </Button>
      {abierto && (
        <ModalExtension
          empresaId={empresaId}
          tokens={tokens}
          onCerrar={() => setAbierto(false)}
        />
      )}
    </>
  );
}

function ModalExtension({
  empresaId,
  tokens,
  onCerrar,
}: {
  empresaId: number;
  tokens: TokenExtensionVista[];
  onCerrar: () => void;
}) {
  const tituloId = useId();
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

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCerrar();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCerrar]);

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
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={tituloId}
    >
      <button
        type="button"
        aria-label="Cerrar"
        onClick={onCerrar}
        className="absolute inset-0 bg-black/45 backdrop-blur-[1px]"
      />
      <div className="glass-strong relative my-4 w-full max-w-lg overflow-hidden rounded-3xl text-left shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <KeyRound className="size-4" />
            </span>
            <h2 id={tituloId} className="text-base font-semibold tracking-tight">
              Extensión de navegador
            </h2>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex flex-col gap-3 px-5 py-4">
          <p className="text-xs text-muted-foreground">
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
              className="flex items-start gap-1.5 text-xs text-destructive"
            >
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              {estado.error}
            </p>
          )}

          {tokenVisible && (
            <div
              role="status"
              className="rounded-xl border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] p-3"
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
              className="flex items-center gap-1.5 text-xs text-[var(--success)]"
            >
              <CheckCircle2 className="size-3.5" />
              {okRevocar}
            </p>
          )}
          {errorRevocar && (
            <p
              role="alert"
              className="flex items-center gap-1.5 text-xs text-destructive"
            >
              <TriangleAlert className="size-3.5" />
              {errorRevocar}
            </p>
          )}

          {tokens.length > 0 && (
            <div>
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
      </div>
    </div>
  );
}
