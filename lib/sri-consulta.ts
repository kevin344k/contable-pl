import "server-only";

import {
  tipoContribuyenteDesdeSri,
  type DatosSri,
} from "./datos-tributarios";

const SRI_BASE =
  "https://srienlinea.sri.gob.ec/sri-catastro-sujeto-servicio-internet/rest";
const TIMEOUT_MS = 9000;

const SRI_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "application/json, */*",
  Referer: "https://srienlinea.sri.gob.ec/",
  Origin: "https://srienlinea.sri.gob.ec",
};

export type ResultadoConsultaSri =
  | { ok: true; datos: DatosSri }
  | { ok: false; motivo: "no_encontrado" | "error"; mensaje: string };

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function texto(valor: unknown): string {
  if (typeof valor === "string") return valor.trim();
  if (typeof valor === "number") return String(valor);
  return "";
}

function esSi(valor: unknown): boolean {
  return texto(valor).toUpperCase() === "SI" || valor === true;
}

function mensajeDeError(error: unknown): string {
  const mensaje = error instanceof Error ? error.message : "";
  if (mensaje === "SRI_JSON_INVALIDO") {
    return "El SRI devolvió una respuesta inesperada. Intenta nuevamente o completa los datos manualmente.";
  }
  if (mensaje.startsWith("SRI_HTTP_")) {
    return "El SRI no está disponible en este momento. Intenta nuevamente o completa los datos manualmente.";
  }
  if (error instanceof Error && error.name === "TimeoutError") {
    return "El SRI tardó demasiado en responder. Intenta nuevamente o completa los datos manualmente.";
  }
  return "No se pudo conectar con el SRI. Revisa la conexión e intenta nuevamente o completa los datos manualmente.";
}

async function pedirJson(url: string): Promise<unknown | null> {
  const respuesta = await fetch(url, {
    cache: "no-store",
    headers: SRI_HEADERS,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (respuesta.status === 204) return null;
  if (!respuesta.ok) {
    throw new Error(`SRI_HTTP_${respuesta.status}`);
  }
  const contenido = await respuesta.text();
  if (!contenido.trim()) return null;
  try {
    return JSON.parse(contenido) as unknown;
  } catch {
    throw new Error("SRI_JSON_INVALIDO");
  }
}

/**
 * Consulta la ficha pública del contribuyente en el servicio de catastro del
 * SRI. Para cédulas se usa el RUC de persona natural (cédula + 001). La
 * dirección se toma del establecimiento matriz.
 */
export async function consultarContribuyenteSri(
  tipoIdentificacion: string,
  identificacion: string,
): Promise<ResultadoConsultaSri> {
  const limpio = identificacion.trim();

  let ruc: string;
  let esCedula = false;
  if (tipoIdentificacion === "RUC") {
    ruc = limpio.replace(/\D/g, "");
    if (!/^\d{13}$/.test(ruc)) {
      return {
        ok: false,
        motivo: "error",
        mensaje: "El RUC debe tener 13 dígitos para consultar el SRI.",
      };
    }
  } else if (tipoIdentificacion === "CEDULA") {
    const cedula = limpio.replace(/\D/g, "");
    if (!/^\d{10}$/.test(cedula)) {
      return {
        ok: false,
        motivo: "error",
        mensaje: "La cédula debe tener 10 dígitos para consultar el SRI.",
      };
    }
    ruc = `${cedula}001`;
    esCedula = true;
  } else {
    return {
      ok: false,
      motivo: "error",
      mensaje: "La consulta al SRI solo está disponible para RUC y cédula.",
    };
  }

  const [consolidadoRes, establecimientosRes] = await Promise.allSettled([
    pedirJson(
      `${SRI_BASE}/ConsolidadoContribuyente/obtenerPorNumerosRuc?ruc=${ruc}`,
    ),
    pedirJson(
      `${SRI_BASE}/Establecimiento/consultarPorNumeroRuc?numeroRuc=${ruc}`,
    ),
  ]);

  if (consolidadoRes.status === "rejected") {
    return {
      ok: false,
      motivo: "error",
      mensaje: mensajeDeError(consolidadoRes.reason),
    };
  }

  const crudo = consolidadoRes.value;
  const contribuyente = Array.isArray(crudo)
    ? crudo.find(esObjeto)
    : esObjeto(crudo)
      ? crudo
      : null;
  const razonSocial = contribuyente ? texto(contribuyente.razonSocial) : "";
  if (!contribuyente || !razonSocial) {
    return {
      ok: false,
      motivo: "no_encontrado",
      mensaje: esCedula
        ? "No se encontraron datos en el SRI para esa cédula. Verifica el número o completa los datos manualmente."
        : "No se encontraron datos en el SRI para ese RUC. Verifica el número o completa los datos manualmente.",
    };
  }

  const establecimientos =
    establecimientosRes.status === "fulfilled" &&
    Array.isArray(establecimientosRes.value)
      ? establecimientosRes.value.filter(esObjeto)
      : [];
  const establecimiento =
    establecimientos.find((e) => texto(e.matriz).toUpperCase() === "SI") ??
    establecimientos.find((e) => texto(e.numeroEstablecimiento) === "001") ??
    establecimientos[0] ??
    null;

  const nombreComercialCrudo = establecimiento
    ? texto(establecimiento.nombreFantasiaComercial)
    : "";
  const regimen = texto(contribuyente.regimen);
  const tipoContribuyenteSri = texto(contribuyente.tipoContribuyente);
  const fechas = esObjeto(contribuyente.informacionFechasContribuyente)
    ? contribuyente.informacionFechasContribuyente
    : {};
  const fechaInicio = texto(fechas.fechaInicioActividades).slice(0, 10);
  const especial = texto(contribuyente.contribuyenteEspecial);

  return {
    ok: true,
    datos: {
      ruc,
      razonSocial,
      nombreComercial:
        nombreComercialCrudo &&
        nombreComercialCrudo.toUpperCase() !== razonSocial.toUpperCase()
          ? nombreComercialCrudo
          : null,
      estado:
        texto(contribuyente.estadoContribuyenteRuc).toUpperCase() ||
        "DESCONOCIDO",
      tipoContribuyenteSri,
      tipoContribuyente: tipoContribuyenteDesdeSri(
        tipoContribuyenteSri,
        regimen,
      ),
      regimen,
      actividadEconomica:
        texto(contribuyente.actividadEconomicaPrincipal) || null,
      direccion: establecimiento
        ? texto(establecimiento.direccionCompleta) || null
        : null,
      obligadoLlevarContabilidad: esSi(
        contribuyente.obligadoLlevarContabilidad,
      ),
      agenteRetencion: esSi(contribuyente.agenteRetencion),
      contribuyenteEspecial:
        especial !== "" && especial.toUpperCase() !== "NO",
      fechaInicioActividades: fechaInicio || null,
    },
  };
}
