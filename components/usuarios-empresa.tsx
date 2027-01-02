"use client";

import {
  useActionState,
  useEffect,
  useId,
  useState,
  useTransition,
} from "react";
import {
  CircleCheck,
  Loader2,
  Power,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  cambiarEstadoMiembroAction,
  cambiarRolMiembroAction,
  eliminarMiembroAction,
  invitarUsuarioAction,
  type EstadoUsuario,
} from "@/app/actions/usuarios";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type MiembroVista = {
  usuarioId: number;
  nombres: string;
  correo: string;
  identificacion: string;
  rol: "CONTADOR" | "CLIENTE";
  activo: boolean;
  activoUsuario: boolean;
  esActual: boolean;
  creado: string;
};

function rolLabel(rol: string) {
  return rol === "CONTADOR" ? "Contador" : "Cliente · solo lectura";
}

export function UsuariosEmpresaCliente({
  empresaId,
  miembros,
}: {
  empresaId: number;
  miembros: MiembroVista[];
}) {
  const [modalAbierto, setModalAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [accionId, setAccionId] = useState<number | null>(null);
  const [pendiente, startTransition] = useTransition();

  const contadores = miembros.filter((m) => m.rol === "CONTADOR").length;
  const clientes = miembros.filter((m) => m.rol === "CLIENTE").length;
  const activos = miembros.filter((m) => m.activo).length;

  function correr(
    usuarioId: number,
    fn: () => Promise<{ error?: string }>,
    exito: string,
    confirmar?: string,
  ) {
    if (confirmar && !window.confirm(confirmar)) return;
    setError(null);
    setFlash(null);
    setAccionId(usuarioId);
    startTransition(async () => {
      const r = await fn();
      setAccionId(null);
      if (r?.error) setError(r.error);
      else setFlash(exito);
    });
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {miembros.length} usuario{miembros.length === 1 ? "" : "s"} ·{" "}
          {contadores} contador{contadores === 1 ? "" : "es"} · {clientes}{" "}
          cliente{clientes === 1 ? "" : "s"} · {activos} con acceso activo
        </p>
        <Button
          type="button"
          size="sm"
          onClick={() => {
            setError(null);
            setModalAbierto(true);
          }}
        >
          <UserPlus />
          Invitar usuario
        </Button>
      </div>

      {flash && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2 rounded-lg border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] px-3 py-2.5 text-xs text-foreground"
        >
          <CircleCheck className="mt-0.5 size-3.5 shrink-0 text-[var(--success)]" />
          <span className="flex-1">{flash}</span>
          <button
            type="button"
            onClick={() => setFlash(null)}
            aria-label="Cerrar aviso"
            className="grid size-5 shrink-0 place-items-center rounded hover:bg-accent"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
        >
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Cerrar aviso"
            className="grid size-5 shrink-0 place-items-center rounded hover:bg-destructive/10"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      <Card>
        <CardContent className="px-0 pb-0">
          {miembros.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
              <div className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
                <Users className="size-5" />
              </div>
              <p className="text-sm font-medium">Sin usuarios vinculados</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Nombre</TableHead>
                  <TableHead>Correo</TableHead>
                  <TableHead>Identificación</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead>Acceso</TableHead>
                  <TableHead className="pr-5 text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {miembros.map((m) => {
                  const ocupado = pendiente && accionId === m.usuarioId;
                  return (
                    <TableRow key={m.usuarioId}>
                      <TableCell className="pl-5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[13px] font-medium">
                            {m.nombres}
                          </span>
                          {m.esActual && (
                            <Badge variant="secondary">Tú</Badge>
                          )}
                          {!m.activoUsuario && (
                            <Badge variant="warning">Cuenta desactivada</Badge>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Vinculado el {m.creado}
                        </p>
                      </TableCell>
                      <TableCell className="max-w-[220px] truncate text-xs">
                        {m.correo}
                      </TableCell>
                      <TableCell className="font-mono text-[11px] text-muted-foreground">
                        {m.identificacion}
                      </TableCell>
                      <TableCell>
                        <Select
                          aria-label={`Rol de ${m.correo}`}
                          value={m.rol}
                          disabled={m.esActual || ocupado}
                          title={
                            m.esActual
                              ? "No puedes cambiar tu propio rol"
                              : "Cambiar rol en esta empresa"
                          }
                          onChange={(e) =>
                            correr(
                              m.usuarioId,
                              () =>
                                cambiarRolMiembroAction(
                                  empresaId,
                                  m.usuarioId,
                                  e.target.value as "CONTADOR" | "CLIENTE",
                                ),
                              `Rol de ${m.nombres} actualizado a ${rolLabel(e.target.value)}.`,
                            )
                          }
                          className="h-8 w-[170px] text-xs"
                        >
                          <option value="CONTADOR">Contador</option>
                          <option value="CLIENTE">Cliente · solo lectura</option>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Badge variant={m.activo ? "success" : "muted"}>
                          {m.activo ? "Activo" : "Inactivo"}
                        </Badge>
                      </TableCell>
                      <TableCell className="pr-5">
                        {ocupado ? (
                          <div className="flex justify-end pr-1">
                            <Loader2 className="size-4 animate-spin text-muted-foreground" />
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              disabled={m.esActual}
                              onClick={() =>
                                correr(
                                  m.usuarioId,
                                  () =>
                                    cambiarEstadoMiembroAction(
                                      empresaId,
                                      m.usuarioId,
                                      !m.activo,
                                    ),
                                  m.activo
                                    ? `Acceso de ${m.nombres} desactivado.`
                                    : `Acceso de ${m.nombres} reactivado.`,
                                )
                              }
                              title={
                                m.esActual
                                  ? "No puedes desactivar tu propio acceso"
                                  : m.activo
                                    ? "Desactivar acceso"
                                    : "Activar acceso"
                              }
                              aria-label={
                                m.activo
                                  ? `Desactivar acceso de ${m.correo}`
                                  : `Activar acceso de ${m.correo}`
                              }
                              className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
                            >
                              <Power className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={m.esActual}
                              onClick={() =>
                                correr(
                                  m.usuarioId,
                                  () =>
                                    eliminarMiembroAction(empresaId, m.usuarioId),
                                  `${m.nombres} fue quitado de la empresa.`,
                                  `¿Quitar a ${m.nombres} (${m.correo}) de esta empresa? El usuario no se elimina; solo pierde acceso a esta empresa.`,
                                )
                              }
                              title={
                                m.esActual
                                  ? "No puedes quitarte a ti mismo"
                                  : "Quitar de la empresa"
                              }
                              aria-label={`Quitar ${m.correo} de la empresa`}
                              className="grid size-8 place-items-center rounded-lg text-destructive hover:bg-destructive/10 disabled:pointer-events-none disabled:opacity-40"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        <ShieldCheck className="mr-1 inline size-3.5 align-text-bottom" />
        El rol <strong>Contador</strong> administra y escribe; el rol{" "}
        <strong>Cliente</strong> es solo lectura de esta empresa. Desactivar el
        acceso o quitar a un usuario no elimina su cuenta ni sus accesos a otras
        empresas.
      </p>

      {modalAbierto && (
        <ModalInvitarUsuario
          empresaId={empresaId}
          onCerrar={() => setModalAbierto(false)}
          onExito={(mensaje) => {
            setFlash(mensaje);
            setModalAbierto(false);
          }}
        />
      )}
    </div>
  );
}

function ModalInvitarUsuario({
  empresaId,
  onCerrar,
  onExito,
}: {
  empresaId: number;
  onCerrar: () => void;
  onExito: (mensaje: string) => void;
}) {
  const accion = invitarUsuarioAction.bind(null, empresaId);
  const [estado, formAction, pendiente] = useActionState<
    EstadoUsuario,
    FormData
  >(accion, {});
  const tituloId = useId();

  const [nombres, setNombres] = useState("");
  const [identificacion, setIdentificacion] = useState("");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [rol, setRol] = useState<"CONTADOR" | "CLIENTE">("CLIENTE");

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCerrar();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCerrar]);

  useEffect(() => {
    if (estado.ok) onExito(estado.mensaje ?? "Usuario invitado.");
  }, [estado.ok, estado.mensaje, onExito]);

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
      <div className="relative my-4 w-full max-w-md overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 id={tituloId} className="text-base font-semibold tracking-tight">
              Invitar usuario
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Crea un usuario nuevo o vincula uno existente por su correo.
            </p>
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

        <form action={formAction} className="flex flex-col gap-3.5 px-5 py-4">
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
            <Label htmlFor="usr-nombres">Nombre completo</Label>
            <Input
              id="usr-nombres"
              name="nombres"
              value={nombres}
              onChange={(e) => setNombres(e.target.value)}
              placeholder="Ej. María Fernanda López"
              maxLength={150}
              autoFocus
              autoComplete="off"
              required
            />
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="usr-identificacion">Identificación</Label>
              <Input
                id="usr-identificacion"
                name="identificacion"
                value={identificacion}
                onChange={(e) => setIdentificacion(e.target.value)}
                placeholder="Cédula o RUC"
                maxLength={20}
                autoComplete="off"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="usr-rol">Rol</Label>
              <Select
                id="usr-rol"
                name="rol"
                value={rol}
                onChange={(e) =>
                  setRol(e.target.value === "CONTADOR" ? "CONTADOR" : "CLIENTE")
                }
              >
                <option value="CLIENTE">Cliente · solo lectura</option>
                <option value="CONTADOR">Contador</option>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="usr-correo">Correo</Label>
            <Input
              id="usr-correo"
              name="correo"
              type="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              placeholder="usuario@empresa.ec"
              maxLength={150}
              autoComplete="off"
              required
            />
            <p className="text-[11px] text-muted-foreground">
              Si el correo ya existe en EasyContab, se vincula el usuario
              existente a esta empresa sin modificar su clave ni sus otros
              accesos.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="usr-clave">Clave (usuarios nuevos)</Label>
            <PasswordInput
              id="usr-clave"
              name="clave"
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              placeholder="Mínimo 8 caracteres"
              maxLength={100}
              autoComplete="new-password"
            />
            <p className="text-[11px] text-muted-foreground">
              Obligatoria para un usuario nuevo (mínimo 8 caracteres). Si el
              correo ya existe, se ignora.
            </p>
          </div>

          <div className="mt-1 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onCerrar}
              disabled={pendiente}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={pendiente}>
              {pendiente ? (
                <Loader2 className="animate-spin" />
              ) : (
                <UserPlus />
              )}
              {pendiente ? "Invitando…" : "Invitar usuario"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
