import "server-only";

import {
  Ambiente,
  TipoEmision,
  TipoIdentificacion,
  type ConfiguracionEmisor,
} from "@betalyx/facturacion-ec";

export type EmpresaParaFacturar = {
  identificacion: string;
  razonSocial: string;
  nombreComercial: string | null;
  regimen: string;
  direccion: string | null;
  direccionEstablecimiento: string | null;
  establecimientoSri: string;
  puntoEmisionSri: string;
  ambienteSri: string;
  obligadoContabilidad: boolean;
  contribuyenteEspecial: boolean;
  agenteRetencion: boolean;
};

export function configuracionEmisor(
  empresa: EmpresaParaFacturar,
): ConfiguracionEmisor {
  const esRimpe = empresa.regimen === "RIMPE";
  return {
    ruc: empresa.identificacion,
    razonSocial: empresa.razonSocial,
    nombreComercial: empresa.nombreComercial ?? undefined,
    direccionMatriz: empresa.direccion || "S/N",
    direccionEstablecimiento:
      empresa.direccionEstablecimiento || empresa.direccion || "S/N",
    codigoEstablecimiento: empresa.establecimientoSri || "001",
    puntoEmision: empresa.puntoEmisionSri || "001",
    obligadoContabilidad: empresa.obligadoContabilidad,
    contribuyenteEspecial: empresa.contribuyenteEspecial ? "SI" : undefined,
    agenteRetencion: empresa.agenteRetencion ? "SI" : undefined,
    contribuyenteRimpe: esRimpe ? "CONTRIBUYENTE RÉGIMEN RIMPE" : undefined,
    rucProveedorSistema:
      process.env.SRI_RUC_PROVEEDOR_SISTEMA?.trim() || undefined,
    ambiente:
      empresa.ambienteSri === "2" ? Ambiente.PRODUCCION : Ambiente.PRUEBAS,
    tipoEmision: TipoEmision.NORMAL,
  };
}

export function tipoIdentificacionSri(
  tipo: string | null | undefined,
): TipoIdentificacion {
  const valor = (tipo ?? "").trim().toUpperCase();
  if (valor === "CEDULA" || valor === "CÉDULA" || valor === "05") {
    return TipoIdentificacion.CEDULA;
  }
  if (valor === "PASAPORTE" || valor === "06") {
    return TipoIdentificacion.PASAPORTE;
  }
  if (
    valor === "CONSUMIDOR_FINAL" ||
    valor === "CONSUMIDOR FINAL" ||
    valor === "07"
  ) {
    return TipoIdentificacion.VENTA_CONSUMIDOR_FINAL;
  }
  if (valor === "EXTERIOR" || valor === "08") {
    return TipoIdentificacion.IDENTIFICACION_EXTERIOR;
  }
  return TipoIdentificacion.RUC;
}

export function tipoIdentificacionDesdeCodigo(
  codigo: string,
): TipoIdentificacion {
  if (codigo === "05") return TipoIdentificacion.CEDULA;
  if (codigo === "06") return TipoIdentificacion.PASAPORTE;
  if (codigo === "07") return TipoIdentificacion.VENTA_CONSUMIDOR_FINAL;
  if (codigo === "08") return TipoIdentificacion.IDENTIFICACION_EXTERIOR;
  if (codigo === "09") return TipoIdentificacion.PLACA;
  return TipoIdentificacion.RUC;
}
