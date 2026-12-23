"use client";

import { useActionState, useState } from "react";
import { CircleCheck, Loader2, Save, TriangleAlert } from "lucide-react";
import {
  actualizarParametrosEmpresaAction,
  type EstadoParametrosEmpresa,
} from "@/app/actions/empresa";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

export type EmpresaParametrosVista = {
  id: number;
  identificacion: string;
  razonSocial: string;
  nombreComercial: string;
  regimen: string;
  direccion: string;
  telefono: string;
  correo: string;
  logoUrl: string;
  obligadoContabilidad: boolean;
  contribuyenteEspecial: boolean;
  agenteRetencion: boolean;
};

/**
 * Formulario de parámetros de la empresa (Fase 1.1): datos generales,
 * contacto/logo y datos tributarios. Solo contador (la página valida rol).
 */
export function FormParametrosEmpresa({
  empresa,
}: {
  empresa: EmpresaParametrosVista;
}) {
  const accion = actualizarParametrosEmpresaAction.bind(null, empresa.id);
  const [estado, formAction, pendiente] = useActionState<
    EstadoParametrosEmpresa,
    FormData
  >(accion, {});

  const [razonSocial, setRazonSocial] = useState(empresa.razonSocial);
  const [nombreComercial, setNombreComercial] = useState(
    empresa.nombreComercial,
  );
  const [regimen, setRegimen] = useState(empresa.regimen || "GENERAL");
  const [correo, setCorreo] = useState(empresa.correo);
  const [telefono, setTelefono] = useState(empresa.telefono);
  const [direccion, setDireccion] = useState(empresa.direccion);
  const [logoUrl, setLogoUrl] = useState(empresa.logoUrl);
  const [obligadoContabilidad, setObligadoContabilidad] = useState(
    empresa.obligadoContabilidad,
  );
  const [contribuyenteEspecial, setContribuyenteEspecial] = useState(
    empresa.contribuyenteEspecial,
  );
  const [agenteRetencion, setAgenteRetencion] = useState(
    empresa.agenteRetencion,
  );

  return (
    <form action={formAction} className="grid gap-4">
      {estado.error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
        >
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
          <span>{estado.error}</span>
        </div>
      )}

      {estado.ok && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-[color-mix(in_oklch,var(--success)_35%,transparent)] bg-[color-mix(in_oklch,var(--success)_10%,transparent)] px-3 py-2.5 text-xs text-foreground"
        >
          <CircleCheck className="mt-0.5 size-3.5 shrink-0 text-[var(--success)]" />
          <span>{estado.mensaje ?? "Cambios guardados correctamente."}</span>
        </div>
      )}

      <Card>
        <CardContent className="p-5">
          <h2 className="text-sm font-semibold tracking-tight">
            Datos generales
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Identificación tributaria y nombre de la empresa.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="emp-ruc">RUC</Label>
              <Input
                id="emp-ruc"
                value={empresa.identificacion}
                disabled
                className="font-mono"
              />
              <p className="text-[11px] text-muted-foreground">
                El RUC no se puede modificar desde aquí (identifica a la empresa
                en el SRI y en los comprobantes).
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="emp-regimen">Régimen</Label>
              <Select
                id="emp-regimen"
                name="regimen"
                value={regimen}
                onChange={(e) => setRegimen(e.target.value)}
              >
                <option value="GENERAL">Régimen general</option>
                <option value="RIMPE">RIMPE</option>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="emp-razon">Razón social</Label>
              <Input
                id="emp-razon"
                name="razonSocial"
                value={razonSocial}
                onChange={(e) => setRazonSocial(e.target.value)}
                maxLength={200}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="emp-nombre">Nombre comercial</Label>
              <Input
                id="emp-nombre"
                name="nombreComercial"
                value={nombreComercial}
                onChange={(e) => setNombreComercial(e.target.value)}
                maxLength={200}
                placeholder="Opcional"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <h2 className="text-sm font-semibold tracking-tight">
            Contacto y logo
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Datos de contacto de la empresa y URL de su logo (opcional).
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="emp-correo">Correo</Label>
              <Input
                id="emp-correo"
                name="correo"
                type="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                maxLength={150}
                placeholder="contacto@empresa.ec"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="emp-telefono">Teléfono</Label>
              <Input
                id="emp-telefono"
                name="telefono"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                maxLength={30}
                placeholder="04 000 0000"
              />
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="emp-direccion">Dirección</Label>
              <Input
                id="emp-direccion"
                name="direccion"
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
                maxLength={250}
                placeholder="Calle, número, ciudad"
              />
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="emp-logo">URL del logo</Label>
              <Input
                id="emp-logo"
                name="logoUrl"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                maxLength={500}
                placeholder="https://… (opcional)"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <h2 className="text-sm font-semibold tracking-tight">
            Datos tributarios
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Condición de la empresa frente al SRI y obligaciones contables.
          </p>
          <div className="mt-4 flex flex-col gap-3.5">
            <label className="flex items-start gap-2.5 text-sm">
              <input
                type="checkbox"
                name="obligadoContabilidad"
                checked={obligadoContabilidad}
                onChange={(e) => setObligadoContabilidad(e.target.checked)}
                className="mt-0.5 size-4 rounded border-input accent-[var(--primary)]"
              />
              <span>
                <span className="font-medium">Obligado a llevar contabilidad</span>
                <span className="block text-xs text-muted-foreground">
                  La empresa lleva contabilidad formal (libros, estados
                  financieros y declaraciones).
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2.5 text-sm">
              <input
                type="checkbox"
                name="contribuyenteEspecial"
                checked={contribuyenteEspecial}
                onChange={(e) => setContribuyenteEspecial(e.target.checked)}
                className="mt-0.5 size-4 rounded border-input accent-[var(--primary)]"
              />
              <span>
                <span className="font-medium">Contribuyente especial</span>
                <span className="block text-xs text-muted-foreground">
                  Calificado como contribuyente especial por el SRI (resolución).
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2.5 text-sm">
              <input
                type="checkbox"
                name="agenteRetencion"
                checked={agenteRetencion}
                onChange={(e) => setAgenteRetencion(e.target.checked)}
                className="mt-0.5 size-4 rounded border-input accent-[var(--primary)]"
              />
              <span>
                <span className="font-medium">Agente de retención</span>
                <span className="block text-xs text-muted-foreground">
                  La empresa practica retenciones de renta e IVA a sus
                  proveedores.
                </span>
              </span>
            </label>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-2">
        <Button type="submit" disabled={pendiente}>
          {pendiente ? <Loader2 className="animate-spin" /> : <Save />}
          {pendiente ? "Guardando…" : "Guardar cambios"}
        </Button>
      </div>
    </form>
  );
}
