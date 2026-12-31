/**
 * Service worker de la extensión EasyContab SRI.
 * Hace las peticiones al endpoint de EasyContab con el token de la empresa.
 * No guarda ni envía credenciales del SRI.
 */

const APP_URL = "https://contable.productivitylabs.com";

async function leerConfig() {
  const { easycontabToken } = await chrome.storage.local.get([
    "easycontabToken",
  ]);
  return {
    appUrl: APP_URL,
    token: String(easycontabToken || "").trim(),
  };
}

async function leerJson(respuesta) {
  const texto = await respuesta.text();
  try {
    return texto ? JSON.parse(texto) : {};
  } catch {
    return {
      ok: false,
      error: `Respuesta no válida de EasyContab (HTTP ${respuesta.status}).`,
    };
  }
}

async function pedirConToken(token, ruta, opciones = {}) {
  if (!APP_URL) throw new Error("Falta configurar la URL de EasyContab.");
  if (!token) throw new Error("Falta el token de extensión.");
  let respuesta;
  try {
    respuesta = await fetch(`${APP_URL}${ruta}`, {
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
      "No se pudo conectar con EasyContab. Revisa tu conexión a internet.",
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

async function pedir(ruta, opciones = {}) {
  const { token } = await leerConfig();
  return pedirConToken(token, ruta, opciones);
}

chrome.runtime.onMessage.addListener((mensaje, _remitente, sendResponse) => {
  if (!mensaje || typeof mensaje !== "object") return;

  if (mensaje.type === "ping") {
    pedir("/api/extension/ping", { method: "GET" })
      .then((data) => sendResponse({ ok: true, data }))
      .catch((e) => sendResponse({ ok: false, error: e.message }));
    return true;
  }

  if (mensaje.type === "pairingToken") {
    const token = typeof mensaje.token === "string" ? mensaje.token.trim() : "";
    if (!/^ecx_[A-Za-z0-9_-]+$/.test(token)) {
      sendResponse({ ok: false, error: "Token de vinculación inválido." });
      return;
    }
    pedirConToken(token, "/api/extension/ping", { method: "GET" })
      .then(async (data) => {
        await chrome.storage.local.set({
          easycontabToken: token,
          easycontabEmpresa: data.empresa || null,
        });
        sendResponse({ ok: true, empresa: data.empresa || null });
      })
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
