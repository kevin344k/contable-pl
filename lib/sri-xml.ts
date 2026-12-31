// Lectura de comprobantes electrónicos del SRI (R4): XML y CSV.
// No usa dependencias externas: extrae los datos con expresiones regulares
// tolerantes a namespaces y a las variantes de cada tipo de comprobante.
// Archivo seguro para cliente y servidor (no importa Prisma).

import {
  TIPOS_COMPROBANTE_SRI,
  type DireccionComprobanteValor,
  type EstadoSriValor,
  type TipoComprobanteSriValor,
} from "./comprobantes-sri";

export type ComprobanteSriImportado = {
  /** Solo viene informada en CSV; en XML se infiere por RUC en el servidor. */
  direccion?: DireccionComprobanteValor;
  tipo: TipoComprobanteSriValor;
  claveAcceso: string;
  numero: string;
  fechaEmision: Date;
  rucEmisor: string;
  razonSocialEmisor: string;
  rucReceptor: string;
  razonSocialReceptor: string;
  baseImponible: number;
  iva: number;
  total: number;
  estadoSri: EstadoSriValor;
  documentoRelacionado: string | null;
  xml: string | null;
};

export type ResultadoComprobanteSri =
  | { ok: true; data: ComprobanteSriImportado }
  | { ok: false; error: string };

const redondear2 = (n: number) => Math.round(n * 100) / 100;

function sinAcentos(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function normalizarClave(s: string) {
  return sinAcentos(s).replace(/[^A-Za-z0-9]/g, "").toLowerCase();
}

function limpiarXml(xml: string) {
  return xml
    .replace(/^\uFEFF/, "")
    .replace(/<\?xml[\s\S]*?\?>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<(\/?)[A-Za-z0-9_.-]+:/g, "<$1");
}

function decodificar(valor: string) {
  return valor
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function tag(xml: string, nombres: string | string[]): string | null {
  const lista = Array.isArray(nombres) ? nombres : [nombres];
  for (const nombre of lista) {
    const re = new RegExp(
      `<${nombre}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${nombre}>`,
      "i",
    );
    const m = re.exec(xml);
    if (m) return decodificar(m[1].trim()).trim();
  }
  return null;
}

function bloque(xml: string, nombre: string): string | null {
  const re = new RegExp(
    `<${nombre}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${nombre}>`,
    "i",
  );
  return re.exec(xml)?.[1] ?? null;
}

function aNumero(raw: string | null | undefined): number {
  if (!raw) return 0;
  const limpio = raw.replace(/\s/g, "").replace(/,/g, ".");
  const n = Number(limpio);
  return Number.isFinite(n) ? redondear2(n) : 0;
}

function parsearFecha(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const s = raw.trim();

  let m = /^(\d{1,2})[/\-](\d{1,2})[/\-](\d{4})$/.exec(s);
  if (m) {
    const dia = Number(m[1]);
    const mes = Number(m[2]);
    const anio = Number(m[3]);
    const d = new Date(anio, mes - 1, dia, 12, 0, 0);
    if (
      Number.isNaN(d.getTime()) ||
      d.getFullYear() !== anio ||
      d.getMonth() !== mes - 1 ||
      d.getDate() !== dia
    ) {
      return null;
    }
    return d;
  }

  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) {
    const anio = Number(m[1]);
    const mes = Number(m[2]);
    const dia = Number(m[3]);
    const d = new Date(anio, mes - 1, dia, 12, 0, 0);
    if (
      Number.isNaN(d.getTime()) ||
      d.getFullYear() !== anio ||
      d.getMonth() !== mes - 1 ||
      d.getDate() !== dia
    ) {
      return null;
    }
    return d;
  }

  return null;
}

function parsearEstado(raw: string | null | undefined): EstadoSriValor {
  if (!raw) return "AUTORIZADO";
  const s = sinAcentos(raw).toUpperCase();
  if (s.includes("ANULAD")) return "ANULADO";
  if (
    s.includes("NO AUTORIZ") ||
    s.includes("NO_AUTORIZ") ||
    s.includes("RECHAZ")
  ) {
    return "NO_AUTORIZADO";
  }
  return "AUTORIZADO";
}

const TIPO_POR_RAIZ: Record<string, TipoComprobanteSriValor> = {
  factura: "FACTURA",
  notacredito: "NOTA_CREDITO",
  notadebito: "NOTA_DEBITO",
  comprobantretencion: "COMPROBANTE_RETENCION",
  comprobantedretencion: "COMPROBANTE_RETENCION",
  guiaremision: "GUIA_REMISION",
  liquidacioncompra: "LIQUIDACION_COMPRA",
  notaventa: "NOTA_VENTA",
  notadeventa: "NOTA_VENTA",
};

const TIPO_POR_COD_DOC: Record<string, TipoComprobanteSriValor> = {
  "01": "FACTURA",
  "02": "NOTA_VENTA",
  "03": "LIQUIDACION_COMPRA",
  "04": "NOTA_CREDITO",
  "05": "NOTA_DEBITO",
  "06": "GUIA_REMISION",
  "07": "COMPROBANTE_RETENCION",
};

/**
 * El SRI entrega los XML del portal dentro de `<autorizacion><comprobante>`.
 * El documento interno puede venir en CDATA o escapado (`&lt;factura…`).
 * Devuelve el documento firmado para poder leerlo, conservando el original
 * aparte en el comprobante.
 */
function desenvolverAutorizacion(limpio: string): string {
  const m =
    /<comprobante(?:\s[^>]*)?>([\s\S]*?)<\/comprobante>/i.exec(limpio);
  if (!m) return limpio;
  const crudo = m[1].trim();
  const cdata = /^<!\[CDATA\[([\s\S]*?)\]\]>$/.exec(crudo);
  const interno = cdata ? cdata[1] : decodificar(crudo);
  return /<(factura|notaCredito|notaDebito|comprobanteRetencion|guiaRemision|liquidacionCompra|notaVenta)\b/i.test(
    interno,
  )
    ? interno
    : limpio;
}

function tipoDesdeRaiz(limpio: string): TipoComprobanteSriValor | null {
  const m = /<([A-Za-z][A-Za-z0-9_.-]*)[\s>/]/.exec(limpio);
  if (m) {
    const raiz = normalizarClave(m[1]);
    const tipo = TIPO_POR_RAIZ[raiz];
    if (tipo) return tipo;
  }
  const cod = tag(limpio, "codDoc");
  return cod ? (TIPO_POR_COD_DOC[cod.trim()] ?? null) : null;
}

/**
 * Parsea un XML de comprobante electrónico del SRI. Acepta factura, nota de
 * crédito, nota de débito, comprobante de retención, guía de remisión,
 * liquidación de compra y nota de venta (con o sin prefijo de namespace).
 */
export function parsearXmlSri(xml: string): ResultadoComprobanteSri {
  if (!xml || !xml.trim()) {
    return { ok: false, error: "El XML está vacío." };
  }
  const limpioOriginal = limpiarXml(xml);
  const estadoAutorizacion = tag(limpioOriginal, "estado");
  const limpio = desenvolverAutorizacion(limpioOriginal);
  const tipo = tipoDesdeRaiz(limpio);
  if (!tipo) {
    const raiz =
      /<([A-Za-z][A-Za-z0-9_.-]*)[\s>/]/.exec(limpio)?.[1] ?? "desconocida";
    return {
      ok: false,
      error: `No se reconoce el tipo de comprobante del XML (raíz «${raiz}» o codDoc desconocidos).`,
    };
  }

  const infoTrib = bloque(limpio, "infoTributaria") ?? limpio;
  const rucEmisor = (tag(infoTrib, "ruc") ?? "").replace(/\D/g, "");
  const razonSocialEmisor = tag(infoTrib, "razonSocial") ?? "";
  const claveRaw = (tag(infoTrib, "claveAcceso") ?? "").replace(/\s+/g, "");

  const estab = (tag(infoTrib, "estab") ?? "").trim();
  const ptoEmi = (tag(infoTrib, "ptoEmi") ?? "").trim();
  const secuencial = (tag(infoTrib, "secuencial") ?? "").trim();
  let numero =
    estab && ptoEmi && secuencial
      ? `${estab}-${ptoEmi}-${secuencial}`
      : [estab, ptoEmi, secuencial].filter(Boolean).join("-");
  if (!numero) {
    numero =
      tag(limpio, ["numeroComprobante", "numeroAutorizacion", "numero"]) ?? "";
  }

  const rucReceptor = (
    tag(limpio, [
      "identificacionComprador",
      "identificacionSujetoRetenido",
      "identificacionDestinatario",
      "identificacionProveedor",
      "identificacionCliente",
    ]) ?? ""
  ).replace(/\D/g, "");

  const razonSocialReceptor = tag(limpio, [
    "razonSocialComprador",
    "razonSocialSujetoRetenido",
    "razonSocialDestinatario",
    "razonSocialProveedor",
    "razonSocialCliente",
  ]) ?? "";

  const fechaRaw = tag(limpio, ["fechaEmision", "fechaInicioTransporte"]);
  const fechaEmision = parsearFecha(fechaRaw);

  let baseImponible = aNumero(
    tag(limpio, ["totalSinImpuestos", "totalBaseImponible"]),
  );

  let iva = 0;
  let encontradoIva = false;
  for (const m of limpio.matchAll(
    /<totalImpuesto(?:\s[^>]*)?>([\s\S]*?)<\/totalImpuesto>/gi,
  )) {
    const codigo = (tag(m[1], "codigo") ?? "").trim();
    if (codigo === "2") {
      iva += aNumero(tag(m[1], "valor"));
      encontradoIva = true;
    }
  }
  if (!encontradoIva) {
    const alt = tag(limpio, ["totalIva", "valorIva"]);
    if (alt) iva = aNumero(alt);
  }

  let total = aNumero(
    tag(limpio, ["importeTotal", "totalRetenido", "valorTotal"]),
  );

  if (tipo === "COMPROBANTE_RETENCION") {
    if (baseImponible === 0) {
      let sumaBase = 0;
      for (const m of limpio.matchAll(
        /<baseImponible(?:\s[^>]*)?>([\s\S]*?)<\/baseImponible>/gi,
      )) {
        sumaBase += aNumero(decodificar(m[1]));
      }
      baseImponible = redondear2(sumaBase);
    }
    if (total === 0) {
      let sumaRet = 0;
      for (const m of limpio.matchAll(
        /<valorRetenido(?:\s[^>]*)?>([\s\S]*?)<\/valorRetenido>/gi,
      )) {
        sumaRet += aNumero(decodificar(m[1]));
      }
      total = redondear2(sumaRet);
    }
    iva = 0;
  }

  baseImponible = redondear2(baseImponible);
  iva = redondear2(iva);
  if (total === 0 && baseImponible + iva > 0) {
    total = redondear2(baseImponible + iva);
  } else {
    total = redondear2(total);
  }

  if (!rucEmisor || !rucReceptor) {
    return {
      ok: false,
      error: "El XML no contiene el RUC del emisor y del receptor.",
    };
  }
  if (!numero) {
    return {
      ok: false,
      error:
        "El XML no contiene el número del comprobante (establecimiento-punto de emisión-secuencial).",
    };
  }
  if (!fechaEmision) {
    return {
      ok: false,
      error: "El XML no contiene una fecha de emisión válida.",
    };
  }

  const claveAcceso =
    claveRaw || `SIN-CLAVE-${tipo}-${rucEmisor}-${numero}`;
  const estadoRaw =
    tag(limpio, ["estadoSri", "estadoComprobante", "estado"]) ??
    estadoAutorizacion;
  const documentoRelacionado =
    tag(limpio, ["numDocModificado", "numDocSustento"]) || null;

  const nombreEmisor = razonSocialEmisor.trim() || rucEmisor;
  const nombreReceptor =
    razonSocialReceptor.trim() ||
    (rucReceptor === "9999999999999" ? "Consumidor final" : rucReceptor);

  return {
    ok: true,
    data: {
      tipo,
      claveAcceso,
      numero,
      fechaEmision,
      rucEmisor,
      razonSocialEmisor: nombreEmisor,
      rucReceptor,
      razonSocialReceptor: nombreReceptor,
      baseImponible,
      iva,
      total,
      estadoSri: parsearEstado(estadoRaw),
      documentoRelacionado,
      xml,
    },
  };
}

function parsearLineaCsv(linea: string, delim: string): string[] {
  const out: string[] = [];
  let actual = "";
  let enComillas = false;
  for (let i = 0; i < linea.length; i++) {
    const ch = linea[i];
    if (enComillas) {
      if (ch === '"') {
        if (linea[i + 1] === '"') {
          actual += '"';
          i++;
        } else {
          enComillas = false;
        }
      } else {
        actual += ch;
      }
    } else if (ch === '"') {
      enComillas = true;
    } else if (ch === delim) {
      out.push(actual.trim());
      actual = "";
    } else {
      actual += ch;
    }
  }
  out.push(actual.trim());
  return out;
}

function normalizarTipoCsv(raw: string): TipoComprobanteSriValor | null {
  const clave = normalizarClave(raw).toUpperCase();
  const codigos: Record<string, TipoComprobanteSriValor> = {
    "01": "FACTURA",
    "02": "NOTA_VENTA",
    "03": "LIQUIDACION_COMPRA",
    "04": "NOTA_CREDITO",
    "05": "NOTA_DEBITO",
    "06": "GUIA_REMISION",
    "07": "COMPROBANTE_RETENCION",
  };
  if (codigos[clave]) return codigos[clave];
  const alias: Record<string, TipoComprobanteSriValor> = {
    FACTURA: "FACTURA",
    NOTACREDITO: "NOTA_CREDITO",
    NOTADECREDITO: "NOTA_CREDITO",
    NC: "NOTA_CREDITO",
    NOTADEBITO: "NOTA_DEBITO",
    NOTADEDEBITO: "NOTA_DEBITO",
    ND: "NOTA_DEBITO",
    COMPROBANTEDERETENCION: "COMPROBANTE_RETENCION",
    COMPROBANTERETENCION: "COMPROBANTE_RETENCION",
    RETENCION: "COMPROBANTE_RETENCION",
    GUIAREMISION: "GUIA_REMISION",
    GUIADEREMISION: "GUIA_REMISION",
    GUIA: "GUIA_REMISION",
    LIQUIDACIONCOMPRA: "LIQUIDACION_COMPRA",
    LIQUIDACIONDECOMPRA: "LIQUIDACION_COMPRA",
    NOTAVENTA: "NOTA_VENTA",
    NOTADEVENTA: "NOTA_VENTA",
  };
  if (alias[clave]) return alias[clave];
  return (TIPOS_COMPROBANTE_SRI as readonly string[]).includes(clave)
    ? (clave as TipoComprobanteSriValor)
    : null;
}

const COLUMNAS_CSV: Record<string, string> = {
  direccion: "direccion",
  tipo: "tipo",
  tipocomprobante: "tipo",
  claveacceso: "claveacceso",
  numero: "numero",
  numerocomprobante: "numero",
  seriecomprobante: "numero",
  numeroserie: "numero",
  fechaemision: "fechaemision",
  fecha: "fechaemision",
  rucemisor: "rucemisor",
  razonsocialemisor: "razonsocialemisor",
  emisor: "razonsocialemisor",
  rucreceptor: "rucreceptor",
  identificacionreceptor: "rucreceptor",
  razonsocialreceptor: "razonsocialreceptor",
  receptor: "razonsocialreceptor",
  baseimponible: "baseimponible",
  valorsinimpuestos: "baseimponible",
  subtotal: "baseimponible",
  base: "baseimponible",
  iva: "iva",
  total: "total",
  importetotal: "total",
  estadosri: "estadosri",
  estado: "estadosri",
  documentorelacionado: "documentorelacionado",
  numerorelacionado: "documentorelacionado",
  numerodocumentomodificado: "documentorelacionado",
};

/**
 * Normaliza el RUC contra la empresa: si el SRI reporta solo la cédula (10
 * dígitos) de una persona natural cuyo RUC es cédula + "001", lo devuelve como
 * el RUC de 13 dígitos registrado en la empresa.
 */
export function normalizarRucContraEmpresa(ruc: string, rucEmpresa: string): string {
  const limpio = ruc.replace(/\D/g, "");
  const empresa = rucEmpresa.replace(/\D/g, "");
  if (
    limpio.length === 10 &&
    empresa.length === 13 &&
    `${limpio}001` === empresa
  ) {
    return empresa;
  }
  return limpio;
}

/**
 * Parsea un CSV/TSV de comprobantes con encabezados (separado por coma, punto y
 * coma o tabulador; este último es el formato TXT de recibidos del SRI).
 * Columnas reconocidas: tipo, claveAcceso, numero/serieComprobante,
 * fechaEmision, rucEmisor, razonSocialEmisor, rucReceptor/identificacionReceptor,
 * razonSocialReceptor, baseImponible/valorSinImpuestos, iva, total, estadoSri,
 * documentoRelacionado (y direccion opcional). Devuelve un resultado por fila
 * de datos para reportar errores sin descartar las filas válidas.
 */
export function parsearCsvSri(texto: string): ResultadoComprobanteSri[] {
  const lineas = texto
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lineas.length < 2) {
    return [
      {
        ok: false,
        error: "El archivo debe tener una fila de encabezados y al menos una fila de datos.",
      },
    ];
  }
  const delim = lineas[0].includes("\t")
    ? "\t"
    : lineas[0].includes(";")
      ? ";"
      : ",";
  const encabezados = parsearLineaCsv(lineas[0], delim).map((h) => {
    const clave = normalizarClave(h);
    return COLUMNAS_CSV[clave] ?? clave;
  });
  const idx = (nombre: string) => encabezados.indexOf(nombre);

  if (idx("tipo") === -1) {
    return [
      {
        ok: false,
        error: "Al CSV le falta la columna obligatoria «tipo».",
      },
    ];
  }

  const resultados: ResultadoComprobanteSri[] = [];

  for (let i = 1; i < lineas.length; i++) {
    const celdas = parsearLineaCsv(lineas[i], delim);
    const val = (nombre: string) => {
      const j = idx(nombre);
      return j === -1 ? "" : (celdas[j] ?? "").trim();
    };
    const ref = `Fila ${i + 1}`;
    const error = (msg: string): ResultadoComprobanteSri => ({
      ok: false,
      error: `${ref}: ${msg}`,
    });

    const tipo = normalizarTipoCsv(val("tipo"));
    if (!tipo) {
      resultados.push(error(`tipo de comprobante desconocido «${val("tipo")}».`));
      continue;
    }
    const fechaEmision = parsearFecha(val("fechaemision"));
    if (!fechaEmision) {
      resultados.push(
        error(`fecha de emisión inválida «${val("fechaemision")}».`),
      );
      continue;
    }
    const rucEmisor = val("rucemisor").replace(/\D/g, "");
    const rucReceptor = val("rucreceptor").replace(/\D/g, "");
    if (!rucEmisor || !rucReceptor) {
      resultados.push(error("faltan RUC del emisor o del receptor."));
      continue;
    }
    const estab = val("estab");
    const ptoEmi = val("ptoemi");
    const secuencial = val("secuencial");
    const numero =
      val("numero") ||
      (estab && ptoEmi && secuencial ? `${estab}-${ptoEmi}-${secuencial}` : "");
    if (!numero) {
      resultados.push(error("falta el número de comprobante."));
      continue;
    }
    const baseImponible = aNumero(val("baseimponible"));
    const iva = aNumero(val("iva"));
    const totalRaw = aNumero(val("total"));
    const total = totalRaw || redondear2(baseImponible + iva);
    const claveAcceso =
      val("claveacceso").replace(/\s+/g, "") ||
      `SIN-CLAVE-${tipo}-${rucEmisor}-${numero}`;
    const dirRaw = normalizarClave(val("direccion")).toUpperCase();
    const direccion: DireccionComprobanteValor | undefined =
      dirRaw === "RECIBIDO" || dirRaw === "EMITIDO"
        ? (dirRaw as DireccionComprobanteValor)
        : undefined;

    resultados.push({
      ok: true,
      data: {
        direccion,
        tipo,
        claveAcceso,
        numero,
        fechaEmision,
        rucEmisor,
        razonSocialEmisor: val("razonsocialemisor") || rucEmisor,
        rucReceptor,
        razonSocialReceptor:
          val("razonsocialreceptor") ||
          (rucReceptor === "9999999999999" ? "Consumidor final" : rucReceptor),
        baseImponible,
        iva,
        total,
        estadoSri: parsearEstado(val("estadosri")),
        documentoRelacionado: val("documentorelacionado") || null,
        xml: null,
      },
    });
  }

  return resultados;
}
