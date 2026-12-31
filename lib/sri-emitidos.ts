import "server-only";

import { createHash } from "node:crypto";
import {
  SRI_ORIGIN,
  iniciarSesionSriEnLinea,
  solicitarSri,
  type JarCookies,
} from "./sri-en-linea";
import {
  TIPOS_EMITIDOS_SRI,
  type TipoEmitidoSriValor,
} from "./comprobantes-sri";
import { parsearXmlSri } from "./sri-xml";
import {
  guardarComprobantesSri,
  type PendienteComprobanteSri,
} from "./comprobantes-sri-importar";
import { prisma } from "./prisma";

const SRI_EMITIDOS_URL =
  `${SRI_ORIGIN}/comprobantes-electronicos-internet/pages/consultas/recuperarComprobantes.jsf` +
  "?pathMPT=Facturacion";
const SRI_ACCEDER_EMITIDOS_URL =
  `${SRI_ORIGIN}/tuportal-internet/accederAplicacion.jspa?redireccion=60&idGrupo=58`;

const DURACION_SESION_MS = 10 * 60 * 1000;
const MAX_ERRORES = 50;
const DELAY_MS = 150;

export type ResultadoSincronizacionEmitidos = {
  ok: boolean;
  fecha: string;
  importados: number;
  omitidos: number;
  errores: string[];
  error?: string;
};

class ErrorSesionSri extends Error {}
class ErrorLoginSri extends Error {}
class ErrorSyncSri extends Error {}

const dormir = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

function decodificarHtml(valor: string) {
  return valor
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, codigo) => String.fromCharCode(Number(codigo)))
    .replace(/&#x([0-9a-f]+);/gi, (_, codigo) =>
      String.fromCharCode(parseInt(codigo, 16)),
    );
}

function textoPlanoHtml(html: string) {
  return decodificarHtml(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function parsearAtributos(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re =
    /([A-Za-z_:][\w:.-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tag))) {
    const nombre = m[1].toLowerCase();
    attrs[nombre] = decodificarHtml(m[2] ?? m[3] ?? m[4] ?? "");
  }
  return attrs;
}

function parsearCamposHtml(html: string): Map<string, string> {
  const campos = new Map<string, string>();

  const inputRe = /<input\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = inputRe.exec(html))) {
    const attrs = parsearAtributos(m[0]);
    const nombre = attrs.name;
    if (!nombre) continue;
    const tipo = (attrs.type ?? "text").toLowerCase();
    if (["submit", "button", "image", "reset", "file"].includes(tipo)) continue;
    if (
      (tipo === "checkbox" || tipo === "radio") &&
      !("checked" in attrs)
    ) {
      continue;
    }
    campos.set(
      nombre,
      attrs.value ?? (tipo === "checkbox" || tipo === "radio" ? "on" : ""),
    );
  }

  const selectRe = /<select\b([^>]*)>([\s\S]*?)<\/select>/gi;
  while ((m = selectRe.exec(html))) {
    const attrs = parsearAtributos(`<select ${m[1]}>`);
    if (!attrs.name) continue;
    const opciones = [...m[2].matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/gi)];
    let elegida: { valor: string; selected: boolean } | null = null;
    for (const op of opciones) {
      const oa = parsearAtributos(`<option ${op[1]}>`);
      const valor = oa.value ?? textoPlanoHtml(op[2]);
      const selected = "selected" in oa;
      if (!elegida) elegida = { valor, selected };
      if (selected) {
        elegida = { valor, selected: true };
        break;
      }
    }
    if (elegida) campos.set(attrs.name, elegida.valor);
  }

  const areaRe = /<textarea\b([^>]*)>([\s\S]*?)<\/textarea>/gi;
  while ((m = areaRe.exec(html))) {
    const attrs = parsearAtributos(`<textarea ${m[1]}>`);
    if (attrs.name) campos.set(attrs.name, decodificarHtml(m[2]));
  }

  return campos;
}

type FormularioHtml = {
  action: string;
  campos: Map<string, string>;
  html: string;
};

function extraerFormularioPorId(
  html: string,
  idBuscado: string,
): FormularioHtml | null {
  const re = /<form\b[^>]*>[\s\S]*?<\/form>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const apertura = /<form\b[^>]*>/i.exec(m[0])?.[0] ?? "";
    const attrs = parsearAtributos(apertura);
    if (attrs.id !== idBuscado) continue;
    return {
      action: attrs.action ?? "",
      campos: parsearCamposHtml(m[0]),
      html: m[0],
    };
  }
  return null;
}

function extraerFormularioPorHtml(bloqueHtml: string): FormularioHtml | null {
  const apertura = /<form\b[^>]*>/i.exec(bloqueHtml)?.[0];
  if (!apertura) return null;
  const attrs = parsearAtributos(apertura);
  return {
    action: attrs.action ?? "",
    campos: parsearCamposHtml(bloqueHtml),
    html: bloqueHtml,
  };
}

type BotonHtml = {
  id: string;
  name: string;
  value: string;
  onclick: string;
};

function extraerBoton(html: string, idParcial: string): BotonHtml | null {
  const candidatos: { attrs: Record<string, string>; texto: string }[] = [];
  const inputRe = /<input\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = inputRe.exec(html))) {
    const attrs = parsearAtributos(m[0]);
    const tipo = (attrs.type ?? "").toLowerCase();
    if (!["submit", "button", "image"].includes(tipo)) continue;
    candidatos.push({ attrs, texto: attrs.value ?? "" });
  }
  const buttonRe = /<button\b([^>]*)>([\s\S]*?)<\/button>/gi;
  while ((m = buttonRe.exec(html))) {
    candidatos.push({
      attrs: parsearAtributos(`<button ${m[1]}>`),
      texto: textoPlanoHtml(m[2]),
    });
  }
  const elegido = candidatos.find(
    (c) =>
      (c.attrs.id ?? "").includes(idParcial) ||
      (c.attrs.name ?? "").includes(idParcial),
  );
  if (!elegido) return null;
  return {
    id: elegido.attrs.id ?? "",
    name: elegido.attrs.name ?? "",
    value: elegido.attrs.value ?? elegido.texto,
    onclick: elegido.attrs.onclick ?? "",
  };
}

type ConfigAjax = {
  source?: string;
  update?: string;
  process?: string;
  form?: string;
  event?: string;
};

function parsearConfigOnclick(onclick: string): ConfigAjax | null {
  if (!onclick) return null;
  const objeto =
    /PrimeFaces\.(?:ab|ajax\.Request\.send)\s*\(\s*\{([\s\S]*?)\}\s*\)/i.exec(
      onclick,
    )?.[1];
  if (!objeto) return null;
  const cfg: Record<string, string> = {};
  const re =
    /([A-Za-z_][\w]*)\s*:\s*(?:'((?:\\'|[^'])*)'|"((?:\\"|[^"])*)"|([^,}\s]+))/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(objeto))) {
    cfg[m[1]] = decodificarHtml(m[2] ?? m[3] ?? m[4] ?? "").replace(
      /\\(['"])/g,
      "$1",
    );
  }
  return {
    source: cfg.s ?? cfg.source,
    update: cfg.u ?? cfg.update,
    process: cfg.p ?? cfg.process,
    form: cfg.f ?? cfg.form,
    event: cfg.e ?? cfg.event,
  };
}

type ActualizacionParcial = { id: string; html: string };

function parsearParcial(texto: string): ActualizacionParcial[] {
  const error =
    /<error>[\s\S]*?<error-name>([\s\S]*?)<\/error-name>/i.exec(texto);
  if (error) {
    const nombre = decodificarHtml(error[1]).trim();
    if (/ViewExpired/i.test(nombre)) throw new ErrorSesionSri();
    throw new ErrorSyncSri(`El SRI respondió con error: ${nombre || "desconocido"}`);
  }

  const updates: ActualizacionParcial[] = [];
  const re =
    /<update\b[^>]*\bid=["']([^"']*)["'][^>]*>([\s\S]*?)<\/update>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto))) {
    let contenido = m[2].trim();
    const cdata = /^<!\[CDATA\[([\s\S]*?)\]\]>$/.exec(contenido);
    if (cdata) contenido = cdata[1];
    else contenido = decodificarHtml(contenido);
    updates.push({ id: m[1], html: contenido });
  }
  return updates;
}

type FilaEmitida = {
  claveAcceso: string;
  numero: string;
  fechaEmision: Date;
  tipoTexto: string;
  linkId: string | null;
  linkOnclick: string;
};

type EstadoEmitidos = {
  url: string;
  formAction: string;
  htmlPagina: string;
  campos: Map<string, string>;
  botonConsultar: BotonHtml | null;
  tablaHtml: string;
  tablaId: string;
  paginadorHtml: string;
  mensajesHtml: string;
  ultimoDetalleHtml: string;
};

function tieneFormularioEmitidos(html: string) {
  return (
    /id=["']frmPrincipal["']/i.test(html) &&
    /id=["'][^"']*btnConsultar[^"']*["']/i.test(html)
  );
}

function crearEstadoEmitidos(html: string, url: string): EstadoEmitidos {
  const form = extraerFormularioPorId(html, "frmPrincipal");
  if (!form) {
    throw new ErrorSyncSri(
      "No se encontró el formulario de comprobantes electrónicos emitidos del SRI.",
    );
  }
  const boton = extraerBoton(form.html, "btnConsultar");
  const tabla =
    /<tbody\b[^>]*id=["'][^"']*tablaCompEmitidos_data[^"']*["'][^>]*>[\s\S]*?<\/tbody>/i.exec(
      html,
    )?.[0] ?? "";
  let formAction = url;
  try {
    formAction = new URL(form.action || url, url).toString();
  } catch {
    formAction = url;
  }
  return {
    url,
    formAction,
    htmlPagina: html,
    campos: form.campos,
    botonConsultar: boton,
    tablaHtml: tabla,
    tablaId: "",
    paginadorHtml: "",
    mensajesHtml: "",
    ultimoDetalleHtml: "",
  };
}

function actualizarEstadoParcial(
  estado: EstadoEmitidos,
  updates: ActualizacionParcial[],
) {
  for (const { id, html } of updates) {
    const campos = parsearCamposHtml(html);
    for (const [nombre, valor] of campos.entries()) {
      if (
        nombre === "javax.faces.ViewState" ||
        nombre.startsWith("frmPrincipal")
      ) {
        estado.campos.set(nombre, valor);
      }
    }
    if (/ViewState/i.test(id)) {
      const valor = textoPlanoHtml(html);
      if (valor && !campos.has("javax.faces.ViewState")) {
        estado.campos.set("javax.faces.ViewState", valor);
      }
    }
    if (/messages/i.test(id) || /ui-messages|formMessages/i.test(html)) {
      estado.mensajesHtml = html;
    }
    const tieneCeldas = /<tr\b/i.test(html) && /<td\b/i.test(html);
    const esTabla =
      /tablaCompEmitidos_data/i.test(id) ||
      /tablaCompEmitidos_data/i.test(html) ||
      (/tablaCompEmitidos/i.test(id) &&
        (tieneCeldas || /<table\b/i.test(html) || /<tbody\b/i.test(html)));
    const esPagina =
      /ui-paginator/i.test(html) && !esTabla;
    if (esTabla) {
      estado.tablaHtml = html;
      estado.tablaId = id;
    }
    if (esPagina) {
      estado.paginadorHtml = html;
    }
    if (/Archivo(?:\s|&nbsp;)+XML/i.test(html) || /ui-dialog-title/i.test(html)) {
      estado.ultimoDetalleHtml = html;
    }
  }
}

function esRedirLogin(url: string, html: string) {
  return (
    url.includes("/auth/realms/") ||
    /id=["']kc-form-login["']/i.test(html)
  );
}

function comprobarRespuestaSri(res: { status: number; url: string; html: string }) {
  if (esRedirLogin(res.url, res.html)) throw new ErrorSesionSri();
  if (res.status >= 500) {
    throw new ErrorSyncSri(
      "El portal del SRI no está disponible en este momento. Intenta nuevamente más tarde.",
    );
  }
}

function esParcial(texto: string) {
  return /<partial-response\b/i.test(texto.slice(0, 600));
}

function construirCuerpoAjax(
  campos: Map<string, string>,
  opciones: {
    source: string;
    execute: string;
    render: string;
    extras?: [string, string][];
  },
) {
  const datos = new URLSearchParams([...campos.entries()]);
  datos.set("javax.faces.partial.ajax", "true");
  datos.set("javax.faces.source", opciones.source);
  datos.set("javax.faces.partial.execute", opciones.execute);
  datos.set("javax.faces.partial.render", opciones.render);
  for (const [nombre, valor] of opciones.extras ?? []) {
    datos.append(nombre, valor);
  }
  return datos.toString();
}

async function postAjax(
  sesion: SesionEmitidos,
  url: string,
  body: string,
): Promise<{ status: number; url: string; html: string }> {
  const res = await solicitarSri(
    url,
    {
      method: "POST",
      body,
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        Accept: "text/xml, application/xml, text/html, */*; q=0.01",
        "Faces-Request": "partial/ajax",
        "X-Requested-With": "XMLHttpRequest",
        Origin: SRI_ORIGIN,
        Referer: sesion.estado.url,
      },
    },
    sesion.jar,
  );
  comprobarRespuestaSri(res);
  return res;
}

function parsearFechaTabla(texto: string): Date | null {
  const m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/.exec(texto.trim());
  if (m) {
    const dia = Number(m[1]);
    const mes = Number(m[2]);
    const anio = Number(m[3]);
    const d = new Date(anio, mes - 1, dia, 12, 0, 0);
    if (
      d.getFullYear() === anio &&
      d.getMonth() === mes - 1 &&
      d.getDate() === dia
    ) {
      return d;
    }
  }
  return null;
}

function fechaDesdeClave(clave: string): Date | null {
  if (!/^\d{49}$/.test(clave)) return null;
  const dia = Number(clave.slice(0, 2));
  const mes = Number(clave.slice(2, 4));
  const anio = Number(clave.slice(4, 8));
  const d = new Date(anio, mes - 1, dia, 12, 0, 0);
  if (
    d.getFullYear() === anio &&
    d.getMonth() === mes - 1 &&
    d.getDate() === dia
  ) {
    return d;
  }
  return null;
}

function extraerFilasEmitidas(html: string): FilaEmitida[] {
  const filas: FilaEmitida[] = [];
  const rowRe = /<tr\b[^>]*>[\s\S]*?<\/tr>/gi;
  let rm: RegExpExecArray | null;
  while ((rm = rowRe.exec(html))) {
    const celdas = [
      ...rm[0].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi),
    ].map((m) => m[1]);
    if (celdas.length < 9) continue;
    const textos = celdas.map((c) => textoPlanoHtml(c));
    const claveIdx = textos.findIndex((t) => /\b\d{49}\b/.test(t));
    if (claveIdx === -1) continue;
    const claveAcceso = /\d{49}/.exec(textos[claveIdx])?.[0] ?? "";
    if (!claveAcceso) continue;

    const tipoSerie = textos[1] ?? "";
    const numero = /(\d{3}-\d{3}-\d+)/.exec(tipoSerie)?.[1] ?? "";
    const fechaEmision =
      parsearFechaTabla(textos[4] ?? "") ?? fechaDesdeClave(claveAcceso);
    if (!fechaEmision) continue;

    const anchors = [
      ...rm[0].matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi),
    ].map((m) => ({
      attrs: parsearAtributos(`<a ${m[1]}>`),
      texto: textoPlanoHtml(m[2]),
    }));
    const detalle =
      anchors.find((a) =>
        /form-detalle/i.test(a.attrs.onclick ?? ""),
      ) ??
      anchors.find(
        (a) =>
          !/lnkPdf/i.test(a.attrs.id ?? "") &&
          (a.texto.includes(claveAcceso) ||
            /detalle|clave/i.test(a.attrs.id ?? "")),
      ) ??
      null;

    filas.push({
      claveAcceso,
      numero,
      fechaEmision,
      tipoTexto: tipoSerie,
      linkId: detalle?.attrs.id || null,
      linkOnclick: detalle?.attrs.onclick ?? "",
    });
  }
  return filas;
}

function extraerPaginacion(html: string) {
  const m = /\((\d+)\s+of\s+(\d+)\)/i.exec(textoPlanoHtml(html));
  if (!m) return { actual: 1, total: 1 };
  const actual = Number(m[1]);
  const total = Number(m[2]);
  if (!Number.isFinite(actual) || !Number.isFinite(total) || total < 1) {
    return { actual: 1, total: 1 };
  }
  return { actual, total };
}

function extraerBotonSiguiente(html: string): BotonHtml | null {
  const anclas = [...html.matchAll(/<a\b([^>]*)>[\s\S]*?<\/a>/gi)];
  for (const a of anclas) {
    const attrs = parsearAtributos(`<a ${a[1]}>`);
    const clase = attrs.class ?? "";
    if (!/ui-paginator-next/.test(clase)) continue;
    if (/ui-state-disabled/.test(clase)) return null;
    return {
      id: attrs.id ?? "",
      name: attrs.name ?? "",
      value: "",
      onclick: attrs.onclick ?? "",
    };
  }
  return null;
}

function extraerFormularioXml(html: string): FormularioHtml | null {
  const idxTitulo = html.search(/Archivo(?:\s|&nbsp;)+XML/i);
  if (idxTitulo === -1) return null;
  const forms: { start: number; bloque: string }[] = [];
  const re = /<form\b[^>]*>[\s\S]*?<\/form>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    forms.push({ start: m.index, bloque: m[0] });
  }
  if (forms.length === 0) return null;
  const despues = forms.find((f) => f.start > idxTitulo);
  const antes = [...forms].reverse().find((f) => f.start <= idxTitulo);
  const elegido = despues ?? antes;
  if (!elegido) return null;
  return extraerFormularioPorHtml(elegido.bloque);
}

function extraerBotonDescargaXml(html: string): BotonHtml | null {
  const candidatos: BotonHtml[] = [];
  const inputRe = /<input\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = inputRe.exec(html))) {
    const attrs = parsearAtributos(m[0]);
    const tipo = (attrs.type ?? "").toLowerCase();
    if (tipo !== "submit" && tipo !== "image") continue;
    candidatos.push({
      id: attrs.id ?? "",
      name: attrs.name ?? "",
      value: attrs.value ?? "",
      onclick: attrs.onclick ?? "",
    });
  }
  const buttonRe = /<button\b([^>]*)>([\s\S]*?)<\/button>/gi;
  while ((m = buttonRe.exec(html))) {
    const attrs = parsearAtributos(`<button ${m[1]}>`);
    const tipo = (attrs.type ?? "submit").toLowerCase();
    if (tipo !== "submit") continue;
    candidatos.push({
      id: attrs.id ?? "",
      name: attrs.name ?? "",
      value: attrs.value ?? textoPlanoHtml(m[2]),
      onclick: attrs.onclick ?? "",
    });
  }
  return candidatos[0] ?? null;
}

function campoFecha(numero: number) {
  return String(numero).padStart(2, "0");
}

function fechaSri(fecha: Date) {
  return `${campoFecha(fecha.getDate())}/${campoFecha(fecha.getMonth() + 1)}/${fecha.getFullYear()}`;
}

function fechaIso(fecha: Date) {
  return `${fecha.getFullYear()}-${campoFecha(fecha.getMonth() + 1)}-${campoFecha(fecha.getDate())}`;
}

function parsearFechaIso(texto: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
  if (
    d.getFullYear() !== Number(m[1]) ||
    d.getMonth() !== Number(m[2]) - 1 ||
    d.getDate() !== Number(m[3])
  ) {
    return null;
  }
  return d;
}

type CredencialesSri = {
  usuario: string;
  ciAdicional?: string | null;
  clave: string;
};

type SesionEmitidos = {
  jar: JarCookies;
  estado: EstadoEmitidos;
  fingerprint: string;
  expiraEn: number;
};

const cacheGlobal = globalThis as unknown as {
  __sriEmitidosSesiones?: Map<number, SesionEmitidos>;
};

function cacheSesiones() {
  if (!cacheGlobal.__sriEmitidosSesiones) {
    cacheGlobal.__sriEmitidosSesiones = new Map();
  }
  return cacheGlobal.__sriEmitidosSesiones;
}

function fingerprintCredenciales(credencial: CredencialesSri) {
  return createHash("sha256")
    .update(
      `${credencial.usuario}|${credencial.ciAdicional ?? ""}|${credencial.clave}`,
    )
    .digest("hex");
}

function extraerEnlaceEmitidos(html: string, baseUrl: string): string | null {
  const re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const attrs = parsearAtributos(`<a ${m[1]}>`);
    const texto = textoPlanoHtml(m[2]);
    const sinAcentos = texto
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    if (!sinAcentos.includes("emitid")) continue;
    const href = attrs.href ?? "";
    if (!href || href === "#" || /^javascript:/i.test(href)) continue;
    try {
      const url = new URL(href, baseUrl).toString();
      if (url.startsWith(SRI_ORIGIN)) return url;
    } catch {
      // ignorar enlace inválido
    }
  }
  const directa =
    /(?:https?:\/\/[^"'\s<>]+)?\/?comprobantes-electronicos-internet\/pages\/consultas\/recuperarComprobantes\.jsf(?:\?[^"'\s<>]*)?/i.exec(
      html,
    );
  if (directa) {
    try {
      const url = new URL(decodificarHtml(directa[0]), baseUrl).toString();
      if (url.startsWith(SRI_ORIGIN)) return url;
    } catch {
      // ignorar
    }
  }
  return null;
}

type RespuestaSri = { status: number; url: string; html: string };

/**
 * El portal legado de Facturación Electrónica devuelve un formulario
 * `j_security_check` con `onload="document.forms.form1.submit()"` al entrar
 * por primera vez (token SSO → `j_username` / `j_password` / `j_token`).
 * Un navegador lo envía solo; aquí lo replicamos para obtener la sesión de la
 * aplicación JSF (su propio `JSESSIONID` en `/comprobantes-electronicos-internet`).
 */
async function solicitarConAutoSubmit(
  url: string,
  jar: JarCookies,
): Promise<RespuestaSri> {
  let res = await solicitarSri(url, {}, jar);
  comprobarRespuestaSri(res);

  for (let intento = 0; intento < 2; intento += 1) {
    const formMatch =
      /<form\b([^>]*)>([\s\S]*?)<\/form>/i.exec(res.html);
    if (!formMatch) break;
    const attrsForm = parsearAtributos(`<form ${formMatch[1]}>`);
    const accion = attrsForm.action ?? "";
    const contenido = formMatch[2];
    const esSeguridad =
      /j_security_check/i.test(accion) ||
      (/\bj_username\b/i.test(contenido) &&
        /\bj_password\b/i.test(contenido));
    if (!esSeguridad) break;

    const campos = parsearCamposHtml(contenido);
    if (campos.size === 0) break;
    const destino = accion
      ? new URL(accion, res.url).toString()
      : res.url;
    const siguiente = await solicitarSri(
      destino,
      {
        method: "POST",
        body: new URLSearchParams([...campos.entries()]).toString(),
        headers: {
          "Content-Type":
            "application/x-www-form-urlencoded;charset=UTF-8",
          Origin: SRI_ORIGIN,
          Referer: res.url,
        },
      },
      jar,
    );
    comprobarRespuestaSri(siguiente);
    res = siguiente;
  }

  return res;
}

async function asegurarPantallaEmitidos(
  jar: JarCookies,
  htmlInicial: string,
  urlInicial: string,
): Promise<{ html: string; url: string }> {
  if (tieneFormularioEmitidos(htmlInicial)) {
    return { html: htmlInicial, url: urlInicial };
  }

  const menu = await solicitarConAutoSubmit(SRI_ACCEDER_EMITIDOS_URL, jar);
  const enlace = extraerEnlaceEmitidos(menu.html, menu.url);
  if (enlace) {
    const pagina = await solicitarConAutoSubmit(enlace, jar);
    if (tieneFormularioEmitidos(pagina.html)) {
      return { html: pagina.html, url: pagina.url };
    }
  }

  const directa = await solicitarConAutoSubmit(SRI_EMITIDOS_URL, jar);
  if (tieneFormularioEmitidos(directa.html)) {
    return { html: directa.html, url: directa.url };
  }

  throw new ErrorSyncSri(
    "No se pudo abrir la pantalla de comprobantes electrónicos emitidos del SRI. Verifica que la cuenta tenga acceso a Facturación Electrónica.",
  );
}

async function crearSesionEmitidos(
  empresaId: number,
  credencial: CredencialesSri,
): Promise<SesionEmitidos> {
  const login = await iniciarSesionSriEnLinea({
    usuario: credencial.usuario,
    ciAdicional: credencial.ciAdicional,
    clave: credencial.clave,
  });
  if (!login.ok) throw new ErrorLoginSri(login.mensaje);

  const pantalla = await asegurarPantallaEmitidos(
    login.jar,
    login.html,
    login.url,
  );

  const sesion: SesionEmitidos = {
    jar: login.jar,
    estado: crearEstadoEmitidos(pantalla.html, pantalla.url),
    fingerprint: fingerprintCredenciales(credencial),
    expiraEn: Date.now() + DURACION_SESION_MS,
  };
  cacheSesiones().set(empresaId, sesion);
  return sesion;
}

async function obtenerSesionEmitidos(
  empresaId: number,
  credencial: CredencialesSri,
  forzar = false,
): Promise<SesionEmitidos> {
  const fingerprint = fingerprintCredenciales(credencial);
  const cache = cacheSesiones();
  const actual = cache.get(empresaId);
  if (
    !forzar &&
    actual &&
    actual.fingerprint === fingerprint &&
    actual.expiraEn > Date.now()
  ) {
    actual.expiraEn = Date.now() + DURACION_SESION_MS;
    return actual;
  }
  cache.delete(empresaId);
  return crearSesionEmitidos(empresaId, credencial);
}

async function refrescarPaginaEmitidos(sesion: SesionEmitidos) {
  // Se usa la URL real de la pantalla (la que trae los parámetros MPT del
  // menú), no una URL armada a mano, para conservar la sesión de la app.
  const urlActual = sesion.estado.url || SRI_EMITIDOS_URL;
  const res = await solicitarConAutoSubmit(urlActual, sesion.jar);
  if (!tieneFormularioEmitidos(res.html)) {
    throw new ErrorSyncSri(
      "El SRI no devolvió el formulario de comprobantes emitidos. Intenta nuevamente.",
    );
  }
  sesion.estado = crearEstadoEmitidos(res.html, res.url);
}

function escaparRegex(valor: string) {
  return valor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Fija un campo y sus variantes de PrimeFaces (`_input` / `_hidden`) que
 * existan en el formulario, porque SelectOneMenu/Calendar pueden publicar el
 * valor con un nombre derivado del id.
 */
function fijarCampo(
  campos: Map<string, string>,
  nombreBase: string,
  valor: string,
) {
  const re = new RegExp(`^${escaparRegex(nombreBase)}(?:_input|_hidden)?$`);
  for (const clave of [...campos.keys()]) {
    if (re.test(clave)) campos.set(clave, valor);
  }
  campos.set(nombreBase, valor);
}

async function ejecutarConsultaEmitidos(
  sesion: SesionEmitidos,
  fecha: Date,
  tipoValor: string,
) {
  const estado = sesion.estado;
  const fechaTexto = fechaSri(fecha);

  fijarCampo(estado.campos, "frmPrincipal:calendarFechaDesde_input", fechaTexto);
  fijarCampo(estado.campos, "frmPrincipal:calendarFechaDesde", fechaTexto);
  fijarCampo(estado.campos, "frmPrincipal:cmbTipoComprobante", tipoValor);
  estado.mensajesHtml = "";
  estado.tablaHtml = "";
  estado.tablaId = "";
  estado.paginadorHtml = "";
  estado.ultimoDetalleHtml = "";

  const boton = estado.botonConsultar;
  const cfg = parsearConfigOnclick(boton?.onclick ?? "");
  const formAction = estado.formAction || estado.url;
  const extras: [string, string][] = [];
  if (boton?.name) extras.push([boton.name, boton.value || boton.name]);

  if (cfg) {
    const source = cfg.source || boton?.id || "frmPrincipal:btnConsultar";
    const body = construirCuerpoAjax(estado.campos, {
      source,
      execute: cfg.process || cfg.form || "frmPrincipal",
      render: cfg.update || "@form",
      extras,
    });
    const res = await postAjax(sesion, formAction, body);
    if (!esParcial(res.html)) {
      // Algunas veces el SRI devuelve la página completa aunque el botón sea AJAX.
      if (tieneFormularioEmitidos(res.html)) {
        sesion.estado = crearEstadoEmitidos(res.html, res.url);
        return sesion.estado;
      }
      throw new ErrorSyncSri(
        "El SRI devolvió una respuesta inesperada al consultar los comprobantes emitidos.",
      );
    }
    const updates = parsearParcial(res.html);
    actualizarEstadoParcial(estado, updates);
  } else {
    const datos = new URLSearchParams([...estado.campos.entries()]);
    if (boton?.name) datos.append(boton.name, boton.value || boton.name);
    const res = await solicitarSri(
      formAction,
      {
        method: "POST",
        body: datos.toString(),
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
          Origin: SRI_ORIGIN,
          Referer: estado.url,
        },
      },
      sesion.jar,
    );
    comprobarRespuestaSri(res);
    if (!tieneFormularioEmitidos(res.html)) {
      throw new ErrorSyncSri(
        "El SRI no devolvió la pantalla de comprobantes emitidos al consultar.",
      );
    }
    sesion.estado = crearEstadoEmitidos(res.html, res.url);
  }

  await dormir(DELAY_MS);
  return sesion.estado;
}

async function irSiguientePagina(sesion: SesionEmitidos, esperada: number) {
  const estado = sesion.estado;
  for (let intento = 0; intento < 3; intento += 1) {
    const htmlPag = `${estado.tablaHtml}\n${estado.paginadorHtml}`;
    const paginacion = extraerPaginacion(htmlPag);
    if (paginacion.actual === esperada) return true;
    const siguiente =
      extraerBotonSiguiente(estado.tablaHtml) ??
      extraerBotonSiguiente(estado.paginadorHtml);
    if (!siguiente) return false;
    const cfg = parsearConfigOnclick(siguiente.onclick);
    if (!cfg) return false;
    const source = cfg.source || siguiente.id;
    if (!source) return false;
    const body = construirCuerpoAjax(estado.campos, {
      source,
      execute: cfg.process || source,
      render:
        cfg.update ||
        estado.tablaId.replace(/_data$/i, "") ||
        "@form",
    });
    const res = await postAjax(sesion, estado.formAction || estado.url, body);
    if (!esParcial(res.html)) return false;
    const updates = parsearParcial(res.html);
    actualizarEstadoParcial(estado, updates);
    await dormir(400);
  }
  const final = extraerPaginacion(
    `${estado.tablaHtml}\n${estado.paginadorHtml}`,
  );
  return final.actual === esperada;
}

async function descargarXmlEmitido(
  sesion: SesionEmitidos,
  fila: FilaEmitida,
): Promise<string> {
  const estado = sesion.estado;
  if (!fila.linkId) {
    throw new ErrorSyncSri(
      `La fila del comprobante ${fila.numero || fila.claveAcceso} no tiene el enlace de detalle.`,
    );
  }
  const cfg = parsearConfigOnclick(fila.linkOnclick);
  const render =
    /update\s*:\s*['"]([^'"]+)['"]/i.exec(fila.linkOnclick)?.[1] ??
    cfg?.update ??
    "form-detalle";
  const body = construirCuerpoAjax(estado.campos, {
    source: fila.linkId,
    execute: fila.linkId,
    render,
    extras: [[fila.linkId, fila.linkId]],
  });
  const detalle = await postAjax(
    sesion,
    estado.formAction || estado.url,
    body,
  );
  if (!esParcial(detalle.html)) {
    throw new ErrorSyncSri(
      `El SRI no devolvió el detalle del comprobante ${fila.numero || fila.claveAcceso}.`,
    );
  }
  const updates = parsearParcial(detalle.html);
  actualizarEstadoParcial(estado, updates);
  const htmlDetalle = updates.map((u) => u.html).join("\n");
  if (
    !htmlDetalle.includes(fila.claveAcceso) &&
    !detalle.html.includes(fila.claveAcceso) &&
    !textoPlanoHtml(htmlDetalle).includes(fila.claveAcceso)
  ) {
    throw new ErrorSyncSri(
      `El SRI no abrió el detalle del comprobante ${fila.numero || fila.claveAcceso}.`,
    );
  }

  const combinado = `${htmlDetalle}\n${estado.ultimoDetalleHtml}\n${estado.htmlPagina}`;
  const formXml =
    extraerFormularioXml(htmlDetalle) ??
    extraerFormularioXml(estado.ultimoDetalleHtml) ??
    extraerFormularioXml(combinado);
  if (!formXml) {
    throw new ErrorSyncSri(
      "La página del SRI no tiene el cuadro «Archivo XML» para descargar el comprobante.",
    );
  }
  const viewState = estado.campos.get("javax.faces.ViewState");
  if (viewState) {
    formXml.campos.set("javax.faces.ViewState", viewState);
  }
  const boton = extraerBotonDescargaXml(formXml.html);
  const datos = new URLSearchParams([...formXml.campos.entries()]);
  if (boton?.name) datos.append(boton.name, boton.value || boton.name);
  else if (boton?.id) datos.append(boton.id, boton.id);
  const accion = formXml.action
    ? new URL(formXml.action, estado.formAction || estado.url).toString()
    : estado.formAction || estado.url;
  const res = await solicitarSri(
    accion,
    {
      method: "POST",
      body: datos.toString(),
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        Accept: "application/xml, text/xml, */*",
        Origin: SRI_ORIGIN,
        Referer: estado.url,
      },
    },
    sesion.jar,
  );
  comprobarRespuestaSri(res);
  await dormir(DELAY_MS);

  const texto = res.html.replace(/^\uFEFF/, "").trimStart();
  if (
    !texto.startsWith("<") ||
    /<!doctype html|<html|<partial-response/i.test(texto.slice(0, 600))
  ) {
    throw new ErrorSyncSri(
      `El SRI no devolvió el XML del comprobante ${fila.numero || fila.claveAcceso}.`,
    );
  }
  const patron = new RegExp(
    `(?:<|&lt;)claveAcceso(?:>|&gt;)\\s*${fila.claveAcceso}`,
  );
  if (!patron.test(texto)) {
    throw new ErrorSyncSri(
      `El SRI devolvió un XML que no corresponde al comprobante ${fila.numero || fila.claveAcceso}.`,
    );
  }
  return texto;
}

async function sincronizarTipoDia({
  sesion,
  empresaId,
  rucEmpresa,
  razonSocialEmpresa,
  fecha,
  tipoValor,
  acumulado,
}: {
  sesion: SesionEmitidos;
  empresaId: number;
  rucEmpresa: string;
  razonSocialEmpresa: string;
  fecha: Date;
  tipoValor: string;
  acumulado: { importados: number; omitidos: number; errores: string[] };
}) {
  await refrescarPaginaEmitidos(sesion);
  const estado = await ejecutarConsultaEmitidos(sesion, fecha, tipoValor);

  const mensaje = textoPlanoHtml(estado.mensajesHtml);
  if (/captcha/i.test(mensaje)) {
    throw new ErrorSyncSri(
      "El SRI pidió un captcha al consultar los comprobantes emitidos. Intenta nuevamente en unos minutos.",
    );
  }
  if (/no existen datos/i.test(mensaje)) return;

  const filas = extraerFilasEmitidas(estado.tablaHtml);
  if (filas.length === 0) {
    if (mensaje) {
      throw new ErrorSyncSri(`El SRI no aceptó la consulta: «${mensaje}».`);
    }
    const paginacion = extraerPaginacion(
      `${estado.tablaHtml}\n${estado.paginadorHtml}`,
    );
    if (paginacion.total <= 1 && !estado.tablaHtml) {
      throw new ErrorSyncSri(
        `El SRI no devolvió la tabla de comprobantes emitidos del ${fechaIso(fecha)}.`,
      );
    }
    return;
  }

  const pendientes: PendienteComprobanteSri[] = [];
  const clavesProcesadas = new Set<string>();
  const paginacion = extraerPaginacion(
    `${estado.tablaHtml}\n${estado.paginadorHtml}`,
  );
  const totalPaginas = Math.max(1, paginacion.total);

  for (let pagina = 1; pagina <= totalPaginas; pagina += 1) {
    if (pagina > 1) {
      const ok = await irSiguientePagina(sesion, pagina);
      if (!ok) {
        throw new ErrorSyncSri(
          `No se pudo avanzar a la página ${pagina} de comprobantes emitidos del ${fechaIso(fecha)}.`,
        );
      }
    }
    const filasPagina =
      pagina === 1 ? filas : extraerFilasEmitidas(sesion.estado.tablaHtml);
    if (filasPagina.length === 0) continue;

    const claves = filasPagina
      .map((f) => f.claveAcceso)
      .filter((c) => !clavesProcesadas.has(c));
    const existentes = await prisma.comprobanteSri.findMany({
      where: { empresaId, claveAcceso: { in: claves } },
      select: { claveAcceso: true },
    });
    const existentesSet = new Set(existentes.map((e) => e.claveAcceso));

    let fallosSeguidos = 0;
    let ultimoFallo = "";
    for (const fila of filasPagina) {
      if (clavesProcesadas.has(fila.claveAcceso)) continue;
      clavesProcesadas.add(fila.claveAcceso);
      if (existentesSet.has(fila.claveAcceso)) {
        acumulado.omitidos += 1;
        continue;
      }

      try {
        const xml = await descargarXmlEmitido(sesion, fila);
        const parsed = parsearXmlSri(xml);
        if (!parsed.ok) {
          acumulado.errores.push(
            `${fila.numero || fila.claveAcceso}: ${parsed.error}`,
          );
          continue;
        }
        if (parsed.data.claveAcceso !== fila.claveAcceso) {
          acumulado.errores.push(
            `${fila.numero || fila.claveAcceso}: el XML descargado tiene otra clave de acceso.`,
          );
          continue;
        }
        pendientes.push({
          data: parsed.data,
          origen: `SRI emitidos ${fila.numero || fila.claveAcceso}`,
        });
        fallosSeguidos = 0;
        ultimoFallo = "";
      } catch (e) {
        if (e instanceof ErrorSesionSri) throw e;
        if (e instanceof ErrorSyncSri) {
          const msg = `${fila.numero || fila.claveAcceso}: ${e.message}`;
          acumulado.errores.push(msg);
          if (e.message === ultimoFallo) fallosSeguidos += 1;
          else {
            fallosSeguidos = 1;
            ultimoFallo = e.message;
          }
          if (fallosSeguidos >= 3) {
            throw new ErrorSyncSri(
              `No se pudieron descargar los XML de los comprobantes emitidos: ${e.message}`,
            );
          }
          continue;
        }
        throw e;
      }
    }
  }

  if (pendientes.length > 0) {
    const guardado = await guardarComprobantesSri({
      empresaId,
      rucEmpresa,
      razonSocialEmpresa,
      pendientes,
    });
    acumulado.importados += guardado.importados;
    acumulado.omitidos += guardado.omitidos;
    acumulado.errores.push(...guardado.errores);
  }
}

async function ejecutarDia({
  sesion,
  empresaId,
  rucEmpresa,
  razonSocialEmpresa,
  fecha,
  tipo,
}: {
  sesion: SesionEmitidos;
  empresaId: number;
  rucEmpresa: string;
  razonSocialEmpresa: string;
  fecha: Date;
  tipo: TipoEmitidoSriValor;
}) {
  const acumulado = { importados: 0, omitidos: 0, errores: [] as string[] };
  const tipos =
    tipo === "todos"
      ? TIPOS_EMITIDOS_SRI.map((t) => t.value)
      : [tipo];

  for (const tipoValor of tipos) {
    await sincronizarTipoDia({
      sesion,
      empresaId,
      rucEmpresa,
      razonSocialEmpresa,
      fecha,
      tipoValor,
      acumulado,
    });
  }

  if (acumulado.errores.length > MAX_ERRORES) {
    const resto = acumulado.errores.length - MAX_ERRORES;
    acumulado.errores = [
      ...acumulado.errores.slice(0, MAX_ERRORES),
      `… y ${resto} error${resto === 1 ? "" : "es"} más.`,
    ];
  }
  return acumulado;
}

/**
 * Consulta y descarga los comprobantes electrónicos EMITIDOS de una empresa en
 * un día concreto (el SRI solo permite consultar emitidos hasta ayer, día por
 * día y sin captcha). Recorre todas las páginas, descarga el XML original de
 * cada comprobante nuevo por el cuadro «Archivo XML» del portal y los guarda
 * en la bandeja de Comprobantes SRI.
 */
export async function sincronizarDiaEmitidosSri({
  empresaId,
  rucEmpresa,
  razonSocialEmpresa,
  credencial,
  fechaIso: fechaIsoTexto,
  tipo,
}: {
  empresaId: number;
  rucEmpresa: string;
  razonSocialEmpresa: string;
  credencial: CredencialesSri;
  fechaIso: string;
  tipo: TipoEmitidoSriValor;
}): Promise<ResultadoSincronizacionEmitidos> {
  const fecha = parsearFechaIso(fechaIsoTexto);
  if (!fecha) {
    return {
      ok: false,
      fecha: fechaIsoTexto,
      importados: 0,
      omitidos: 0,
      errores: [],
      error: "La fecha indicada no es válida.",
    };
  }
  const fechaTexto = fechaIso(fecha);

  try {
    const ejecutar = async (sesion: SesionEmitidos) =>
      ejecutarDia({
        sesion,
        empresaId,
        rucEmpresa,
        razonSocialEmpresa,
        fecha,
        tipo,
      });

    let sesion = await obtenerSesionEmitidos(empresaId, credencial);
    let resultado;
    try {
      resultado = await ejecutar(sesion);
    } catch (e) {
      if (!(e instanceof ErrorSesionSri)) throw e;
      cacheSesiones().delete(empresaId);
      sesion = await obtenerSesionEmitidos(empresaId, credencial, true);
      resultado = await ejecutar(sesion);
    }

    return {
      ok: true,
      fecha: fechaTexto,
      importados: resultado.importados,
      omitidos: resultado.omitidos,
      errores: resultado.errores,
    };
  } catch (e) {
    if (e instanceof ErrorLoginSri) {
      return {
        ok: false,
        fecha: fechaTexto,
        importados: 0,
        omitidos: 0,
        errores: [],
        error: e.message,
      };
    }
    if (e instanceof ErrorSyncSri || e instanceof ErrorSesionSri) {
      return {
        ok: false,
        fecha: fechaTexto,
        importados: 0,
        omitidos: 0,
        errores: [],
        error:
          e instanceof ErrorSesionSri
            ? "La sesión del SRI expiró. Intenta nuevamente."
            : e.message,
      };
    }
    console.error("sincronizarDiaEmitidosSri", e);
    return {
      ok: false,
      fecha: fechaTexto,
      importados: 0,
      omitidos: 0,
      errores: [],
      error:
        "No se pudo conectar con el SRI para descargar los comprobantes emitidos. Intenta nuevamente en unos minutos.",
    };
  }
}
