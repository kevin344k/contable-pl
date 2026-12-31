/**
 * Service worker de la extensión EasyContab SRI.
 * Hace las peticiones al endpoint de EasyContab con el token de la empresa.
 * No guarda ni envía credenciales del SRI.
 */

const URL_POR_DEFECTO = "https://contable.labsproductivity.com";

async function leerConfig() {
  const { easycontabUrl, easycontabToken } = await chrome.storage.local.get([
    "easycontabUrl",
    "easycontabToken",
  ]);
  return {
    appUrl: String(easycontabUrl || URL_POR_DEFECTO).replace(/\/+$/, ""),
    token: String(easycontabToken || "").trim(),
  };
}

async function leerJson(respuesta) {
  const texto = await respuesta.text();
  try {
    return texto ? JSON.parse(texto) : {};
  } catch {
    return { ok: false, error: `Respuesta no válida de EasyContab (HTTP ${respuesta.status}).` };
  }
}

async function pedir(ruta, opciones = {}) {
  const { appUrl, token } = await leerConfig();
  if (!appUrl) throw new Error("Configura la URL de EasyContab en la extensión.");
  if (!token) throw new Error("Configura el token de extensión en EasyContab.");
  let respuesta;
  try {
    respuesta = await fetch(`${appUrl}${ruta}`, {
      ...opciones,
      headers: {
        Accept: "application/json",
        ...(opciones.body ? { "Content-Type": "application/json" } : {}),
        Authorization: `Bearer ${token}`,
        ...(opciones.headers || {}),
      },
    });
  } catch {
    throw new Error(
      "No se pudo conectar con EasyContab. Revisa la URL y tu conexión a internet.",
    );
  }
  const data = await leerJson(respuesta);
  if (!respuesta.ok || data.ok === false) {
    throw new Error(
      data.error || `EasyContab respondió con error (HTTP ${respuesta.status}).`,
    );
  }
  return data;
}

chrome.runtime.onMessage.addListener((mensaje, _remitente, sendResponse) => {
  if (!mensaje || typeof mensaje !== "object") return;

  if (mensaje.type === "ping") {
    pedir("/api/extension/ping", { method: "GET" })
      .then((data) => sendResponse({ ok: true, data }))
      .catch((e) => sendResponse({ ok: false, error: e.message }));
    return true;
  }

  if (mensaje.type === "enviarXmls") {
    const comprobantes = Array.isArray(mensaje.comprobantes)
      ? mensaje.comprobantes
      : [];
    if (comprobantes.length === 0) {
      sendResponse({ ok: false, error: "No hay comprobantes para enviar." });
      return;
    }
    pedir("/api/extension/sri/comprobantes", {
      method: "POST",
      body: JSON.stringify({ comprobantes }),
    })
      .then((data) => sendResponse({ ok: true, data }))
      .catch((e) => sendResponse({ ok: false, error: e.message }));
    return true;
  }
});
