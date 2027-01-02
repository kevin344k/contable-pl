/*
 * Puente de auto-vinculación: corre solo en la página
 * https://contable.labsproductivity.com/vincular-extension
 * Recibe el token por window.postMessage desde la página (con sesión abierta
 * del contador) y lo guarda en la extensión vía background.js.
 */
(() => {
  if (window.__easyContabBridgeLoaded) return;
  window.__easyContabBridgeLoaded = true;

  window.addEventListener("message", async (event) => {
    if (event.source !== window || event.origin !== window.location.origin) {
      return;
    }
    const data = event.data;
    if (
      !data ||
      typeof data !== "object" ||
      data.type !== "easycontab-extension-token" ||
      typeof data.token !== "string" ||
      !/^ecx_[A-Za-z0-9_-]+$/.test(data.token)
    ) {
      return;
    }

    let respuesta;
    try {
      respuesta = await chrome.runtime.sendMessage({
        type: "pairingToken",
        token: data.token,
      });
    } catch (e) {
      respuesta = {
        ok: false,
        error: e?.message || "No se pudo guardar el token en la extensión.",
      };
    }

    window.postMessage(
      {
        type: "easycontab-extension-paired",
        ok: Boolean(respuesta?.ok),
        empresa: respuesta?.empresa || null,
        error: respuesta?.error || null,
      },
      window.location.origin,
    );
  });
})();
