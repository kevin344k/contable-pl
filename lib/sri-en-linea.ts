import "server-only";

import { createHash } from "node:crypto";

/**
 * Cliente mínimo para iniciar sesión en SRI en Línea con las credenciales
 * del contribuyente (usuario tipo RUC/cédula, C.I. adicional opcional y clave).
 *
 * El portal del SRI usa OpenID Connect (Keycloak) y su formulario transforma
 * la clave antes de enviarla: MD5(clave) + SHA-512(clave) en hexadecimal.
 * Aquí replicamos exactamente ese flujo en el servidor, sin exponer la clave
 * al navegador ni usar un navegador automatizado.
 */

const SRI_ORIGIN = "https://srienlinea.sri.gob.ec";
export const SRI_PORTAL_URL = `${SRI_ORIGIN}/sri-en-linea/`;
const SRI_RECIBIDOS_URL =
  `${SRI_ORIGIN}/comprobantes-electronicos-internet/pages/consultas/recibidos/comprobantesRecibidos.jsf` +
  "?pathMPT=Facturacion";

const TIMEOUT_MS = 20_000;
const MAX_REDIRECCIONES = 12;

const HEADERS_BASE = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "es-EC,es;q=0.9,en;q=0.8",
};

export type ResultadoAccesoSri =
  | { ok: true; mensaje: string }
  | { ok: false; mensaje: string };

type JarCookies = Map<string, string>;

function guardarCookies(jar: JarCookies, respuesta: Response) {
  const setCookies =
    typeof respuesta.headers.getSetCookie === "function"
      ? respuesta.headers.getSetCookie()
      : respuesta.headers.get("set-cookie")
        ? [respuesta.headers.get("set-cookie") as string]
        : [];

  for (const raw of setCookies) {
    const first = raw.split(";")[0] ?? "";
    const idx = first.indexOf("=");
    if (idx <= 0) continue;
    const nombre = first.slice(0, idx).trim();
    const valor = first.slice(idx + 1).trim();
    if (!valor || /max-age=0/i.test(raw)) {
      jar.delete(nombre);
    } else {
      jar.set(nombre, valor);
    }
  }
}

function cookieHeader(jar: JarCookies) {
  return [...jar.entries()].map(([nombre, valor]) => `${nombre}=${valor}`).join("; ");
}

async function solicitar(
  url: string,
  options: { method?: string; body?: string; headers?: Record<string, string> },
  jar: JarCookies,
): Promise<{ status: number; url: string; html: string }> {
  let urlActual = url;
  let metodo = options.method ?? "GET";
  let body = options.body;
  const headers: Record<string, string> = {
    ...HEADERS_BASE,
    ...options.headers,
  };

  for (let i = 0; i <= MAX_REDIRECCIONES; i += 1) {
    const respuesta = await fetch(urlActual, {
      method: metodo,
      body,
      headers: {
        ...headers,
        ...(jar.size > 0 ? { Cookie: cookieHeader(jar) } : {}),
      },
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    guardarCookies(jar, respuesta);

    const location = respuesta.headers.get("location");
    if (
      location &&
      [301, 302, 303, 307, 308].includes(respuesta.status)
    ) {
      const siguiente = new URL(location, urlActual).toString();
      await respuesta.body?.cancel().catch(() => undefined);
      if (
        respuesta.status === 303 ||
        ((respuesta.status === 301 || respuesta.status === 302) && metodo === "POST")
      ) {
        metodo = "GET";
        body = undefined;
        delete headers["Content-Type"];
      }
      urlActual = siguiente;
      continue;
    }

    return {
      status: respuesta.status,
      url: urlActual,
      html: await respuesta.text(),
    };
  }

  throw new Error("SRI_DEMASIADAS_REDIRECCIONES");
}

function decodificarHtml(valor: string) {
  return valor
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, codigo) => String.fromCharCode(Number(codigo)));
}

function textoPlanoHtml(html: string) {
  return decodificarHtml(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function extraerFormularioLogin(html: string) {
  const formTag = /<form\b[^>]*id=["']kc-form-login["'][^>]*>/i.exec(html);
  if (!formTag || formTag.index === undefined) {
    return null;
  }
  const accionRaw = /action=["']([^"']+)["']/i.exec(formTag[0])?.[1];
  if (!accionRaw) {
    return null;
  }
  const accion = decodificarHtml(accionRaw);
  const fin = html.indexOf("</form>", formTag.index);
  const formularioHtml = html.slice(formTag.index, fin > 0 ? fin : undefined);

  const campos = new Map<string, string>();
  const inputRe = /<input\b[^>]*>/gi;
  let coincidencia: RegExpExecArray | null;
  while ((coincidencia = inputRe.exec(formularioHtml))) {
    const tag = coincidencia[0];
    const nombre = /\bname=["']([^"']+)["']/i.exec(tag)?.[1];
    if (!nombre) continue;
    const valor = /\bvalue=["']([^"']*)["']/i.exec(tag)?.[1] ?? "";
    campos.set(nombre, decodificarHtml(valor));
  }
  return { accion, campos };
}

function extraerErrorKeycloak(html: string) {
  const patrones = [
    /id=["']input-error["'][^>]*>([\s\S]*?)<\/(?:span|div|p)>/i,
    /class=["'][^"']*(?:alert-error|kc-feedback-text)[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|span|p)>/i,
  ];
  for (const patron of patrones) {
    const encontrado = patron.exec(html)?.[1];
    const texto = encontrado ? textoPlanoHtml(encontrado) : "";
    if (texto) return texto.slice(0, 240);
  }
  return "";
}

/** La clave se envía al SRI como MD5(clave) + SHA-512(clave) en hexadecimal. */
export function prepararClaveSri(clave: string) {
  const md5 = createHash("md5").update(clave, "utf8").digest("hex");
  const sha512 = createHash("sha512").update(clave, "utf8").digest("hex");
  return `${md5}${sha512}`;
}

export function normalizarUsuarioSri(usuario: string, ciAdicional?: string | null) {
  const principal = usuario.trim().toUpperCase();
  const adicional = String(ciAdicional ?? "").trim();
  return {
    principal,
    adicional,
    username: adicional ? `${principal}[ad]${adicional}` : principal,
  };
}

/**
 * Verifica que las credenciales permitan iniciar sesión en SRI en Línea.
 * No ejecuta consultas de comprobantes (el portal protegido con captcha se
 * maneja aparte); solo confirma el acceso a la cuenta.
 */
export async function verificarAccesoSriEnLinea({
  usuario,
  ciAdicional,
  clave,
}: {
  usuario: string;
  ciAdicional?: string | null;
  clave: string;
}): Promise<ResultadoAccesoSri> {
  const jar: JarCookies = new Map();

  try {
    const inicial = await solicitar(SRI_RECIBIDOS_URL, {}, jar);
    if (!inicial.html.includes("kc-form-login")) {
      return {
        ok: false,
        mensaje:
          "El SRI no devolvió la pantalla de inicio de sesión esperada. Intenta nuevamente en unos minutos.",
      };
    }

    const formulario = extraerFormularioLogin(inicial.html);
    if (!formulario) {
      return {
        ok: false,
        mensaje:
          "No se encontró el formulario de inicio de sesión de SRI en Línea.",
      };
    }

    const { adicional, username } = normalizarUsuarioSri(
      usuario,
      ciAdicional,
    );
    const datos = new URLSearchParams(
      Array.from(formulario.campos.entries()),
    );
    datos.set("usuario", usuario.trim());
    datos.set("ciAdicional", adicional);
    datos.set("username", username);
    datos.set("password", prepararClaveSri(clave));
    datos.set("login", "Ingresar");

    const respuesta = await solicitar(
      formulario.accion,
      {
        method: "POST",
        body: datos.toString(),
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Origin: SRI_ORIGIN,
          Referer: inicial.url,
        },
      },
      jar,
    );

    const sigueEnLogin =
      respuesta.url.includes("/auth/realms/") ||
      respuesta.html.includes("kc-form-login");

    if (sigueEnLogin) {
      const detalle = extraerErrorKeycloak(respuesta.html);
      let mensaje = "SRI en Línea rechazó las credenciales.";
      if (/captcha/i.test(detalle)) {
        mensaje =
          "El SRI pidió un captcha durante el acceso. Intenta nuevamente en unos minutos.";
      } else if (/bloquead|inactiv|suspend|deshabilit/i.test(detalle)) {
        mensaje = `Tu cuenta de SRI en Línea no permite el acceso: ${detalle}`;
      } else if (/usuario|clave|credencial|inv[aá]lid|incorrect/i.test(detalle)) {
        mensaje =
          "Usuario o clave de SRI en Línea incorrectos. Revisa el RUC/cédula, la C.I. adicional y la clave.";
      } else if (detalle) {
        mensaje = `No se pudo iniciar sesión en SRI en Línea: ${detalle}`;
      }
      return { ok: false, mensaje };
    }

    if (respuesta.status >= 500) {
      return {
        ok: false,
        mensaje:
          "El portal de SRI en Línea no está disponible en este momento. Intenta nuevamente más tarde.",
      };
    }

    if (!respuesta.url.startsWith(SRI_ORIGIN)) {
      return {
        ok: false,
        mensaje:
          "El SRI redirigió a una página inesperada al iniciar sesión. Intenta nuevamente.",
      };
    }

    return {
      ok: true,
      mensaje: "Acceso a SRI en Línea verificado correctamente.",
    };
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      return {
        ok: false,
        mensaje:
          "El SRI tardó demasiado en responder. Intenta nuevamente en unos minutos.",
      };
    }
    console.error("verificarAccesoSriEnLinea", error);
    return {
      ok: false,
      mensaje:
        "No se pudo conectar con SRI en Línea. Verifica la conexión e intenta nuevamente.",
    };
  }
}
