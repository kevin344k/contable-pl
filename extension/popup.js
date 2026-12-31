/* Popup de la extensión EasyContab SRI — Recibidos. */
(() => {
  const APP_URL = "https://contable.productivitylabs.com";
  const VINCULAR_URL = `${APP_URL}/vincular-extension`;
  const SRI_RECIBIDOS_URL =
    "https://srienlinea.sri.gob.ec/comprobantes-electronicos-internet/pages/consultas/recuperarComprobantes.jsf?pathMPT=Facturacion";
  const SRI_URL_RE = /^https:\/\/srienlinea\.sri\.gob\.ec\//;

  const $ = (id) => document.getElementById(id);
  let ultimoJob = null;
  let configGuardando = null;

  const ESTADOS = {
    ejecutando: { texto: "Ejecutando…" },
    completado: { texto: "Completado" },
    detenido: { texto: "Detenido" },
    pausado_limite: { texto: "Límite alcanzado" },
    error: { texto: "Error" },
    interrumpido: { texto: "Interrumpido" },
    inactivo: { texto: "Inactivo" },
  };

  function dormir(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function fechaInput(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function parseFechaInput(valor) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(valor || ""));
    if (!m) return null;
    const y = Number(m[1]);
    const mes = Number(m[2]);
    const d = Number(m[3]);
    const fecha = new Date(y, mes - 1, d);
    if (
      fecha.getFullYear() !== y ||
      fecha.getMonth() !== mes - 1 ||
      fecha.getDate() !== d
    ) {
      return null;
    }
    return { y, m: mes, d, fecha };
  }

  function esResumible(job) {
    if (!job) return false;
    return (
      ["detenido", "error", "pausado_limite", "interrumpido"].includes(
        job.estado,
      ) && Number(job.indice || 0) < Number(job.totalConsultas || 0)
    );
  }

  function actualizarBotonReanudar() {
    const btn = $("btn-reanudar");
    const coincide =
      esResumible(ultimoJob) &&
      ultimoJob.desde === $("desde").value &&
      ultimoJob.hasta === $("hasta").value &&
      ultimoJob.tipo === $("tipo").value;
    btn.classList.toggle("oculto", !coincide);
  }

  function aplicarAtajo(atajo) {
    const hoy = new Date();
    let desde;
    let hasta;
    if (atajo === "mes-anterior") {
      desde = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
      hasta = new Date(hoy.getFullYear(), hoy.getMonth(), 0);
    } else if (atajo === "mes-actual") {
      desde = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
      hasta = new Date(hoy);
    } else {
      desde = new Date(hoy.getFullYear(), 0, 1);
      hasta = new Date(hoy);
    }
    $("desde").value = fechaInput(desde);
    $("hasta").value = fechaInput(hasta);
    actualizarBotonReanudar();
  }

  function setConfigStatus(texto, tipo) {
    const el = $("config-status");
    el.textContent = texto;
    el.className = `ayuda ${tipo || ""}`.trim();
  }

  function mensajeJob(texto) {
    $("job-aviso").textContent = texto || "";
  }

  function renderJob(job) {
    ultimoJob = job || null;
    const badge = $("estado-badge");
    const mensaje = $("estado-mensaje");
    const barra = $("progreso-barra");
    const consulta = $("progreso-consulta");
    const detener = $("btn-detener");
    const iniciar = $("btn-iniciar");

    if (!job) {
      badge.textContent = "Inactivo";
      badge.className = "badge";
      mensaje.classList.remove("oculto");
      mensaje.textContent =
        "Vincula la extensión, abre el SRI, elige el rango y pulsa «Traer recibidos».";
      barra.style.width = "0%";
      consulta.textContent = "";
      $("stat-descargados").textContent = "0";
      $("stat-importados").textContent = "0";
      $("stat-omitidos").textContent = "0";
      $("stat-errores").textContent = "0";
      $("detalle-errores").classList.add("oculto");
      detener.disabled = true;
      iniciar.disabled = false;
      actualizarBotonReanudar();
      return;
    }

    const estado = job.estado || "inactivo";
    badge.textContent = (ESTADOS[estado] || { texto: estado }).texto;
    badge.className = `badge ${estado}`;
    mensaje.textContent = job.mensaje || "";
    mensaje.classList.toggle("oculto", !mensaje.textContent);

    const total = Number(job.totalConsultas || 0);
    const indice = Number(job.indice || 0);
    const porcentaje =
      estado === "completado"
        ? 100
        : total > 0
          ? Math.min(100, Math.round((indice / total) * 100))
          : 0;
    barra.style.width = `${porcentaje}%`;

    if (job.consulta) {
      consulta.textContent = `Consulta ${Math.min(indice + 1, total)}/${total}: ${job.consulta}${job.pagina ? ` · página ${job.pagina}` : ""}`;
    } else if (total > 0) {
      consulta.textContent = `${indice}/${total} consultas procesadas.`;
    } else {
      consulta.textContent = "";
    }

    $("stat-descargados").textContent = String(job.xmlDescargados ?? 0);
    $("stat-importados").textContent = String(job.importados ?? 0);
    $("stat-omitidos").textContent = String(job.omitidos ?? 0);
    $("stat-errores").textContent = String(job.errores ?? 0);

    const errores = Array.isArray(job.ultimosErrores) ? job.ultimosErrores : [];
    const detalle = $("detalle-errores");
    const lista = $("errores-lista");
    lista.innerHTML = "";
    if (errores.length > 0) {
      detalle.classList.remove("oculto");
      for (const e of errores) {
        const li = document.createElement("li");
        li.textContent = String(e);
        lista.appendChild(li);
      }
    } else {
      detalle.classList.add("oculto");
    }

    detener.disabled = estado !== "ejecutando";
    iniciar.disabled = estado === "ejecutando";
    actualizarBotonReanudar();
  }

  async function guardarConfig() {
    const token = ($("token").value || "").trim();
    const maxRaw = Number($("max").value);
    const max = Number.isFinite(maxRaw) && maxRaw > 0 ? Math.min(2000, Math.round(maxRaw)) : 300;
    $("max").value = String(max);
    const datos = { sriMax: max };
    if (token) datos.easycontabToken = token;
    configGuardando = chrome.storage.local.set(datos);
    try {
      await configGuardando;
    } catch {
      // sin bloquear la UI
    }
  }

  function mostrarConexion(vinculado, empresa, error) {
    const badge = $("conexion-badge");
    const texto = $("conexion-empresa");
    const btn = $("btn-vincular");
    if (vinculado && empresa?.razonSocial) {
      badge.textContent = "Vinculado";
      badge.className = "badge completado";
      texto.textContent = `${empresa.razonSocial} · RUC ${empresa.identificacion || ""}`.trim();
      btn.textContent = "Vincular otra empresa";
      return;
    }
    if (error) {
      badge.textContent = "Error de conexión";
      badge.className = "badge error";
      texto.textContent = error;
      btn.textContent = "Vincular con EasyContab";
      return;
    }
    badge.textContent = "Sin vincular";
    badge.className = "badge";
    texto.textContent = "Aún no has vinculado la extensión con una empresa.";
    btn.textContent = "Vincular con EasyContab";
  }

  async function verificarConexion({ mostrarEstado = false } = {}) {
    const { easycontabToken, easycontabEmpresa } =
      await chrome.storage.local.get([
        "easycontabToken",
        "easycontabEmpresa",
      ]);
    const token = String(easycontabToken || "").trim();
    if (!token) {
      mostrarConexion(false, null);
      if (mostrarEstado) {
        setConfigStatus("Pega un token o vincula la extensión.", "error");
      }
      return;
    }
    if (easycontabEmpresa?.razonSocial) {
      mostrarConexion(true, easycontabEmpresa);
    }
    try {
      const r = await chrome.runtime.sendMessage({ type: "ping" });
      if (r?.ok && r.data?.empresa) {
        const empresa = r.data.empresa;
        await chrome.storage.local.set({ easycontabEmpresa: empresa });
        mostrarConexion(true, empresa);
        if (mostrarEstado) {
          setConfigStatus(
            `Conectado: ${empresa.razonSocial} (RUC ${empresa.identificacion}).`,
            "ok",
          );
        }
      } else {
        const msg = r?.error || "No se pudo conectar con EasyContab.";
        mostrarConexion(false, easycontabEmpresa || null, msg);
        if (mostrarEstado) setConfigStatus(msg, "error");
      }
    } catch (e) {
      const msg = e?.message || "No se pudo conectar con EasyContab.";
      mostrarConexion(false, easycontabEmpresa || null, msg);
      if (mostrarEstado) setConfigStatus(msg, "error");
    }
  }

  async function enviarAlContenido(tabId, mensaje) {
    try {
      return await chrome.tabs.sendMessage(tabId, mensaje);
    } catch {
      try {
        await chrome.scripting.executeScript({
          target: { tabId },
          files: ["content.js"],
        });
        await dormir(350);
        return await chrome.tabs.sendMessage(tabId, mensaje);
      } catch (e) {
        return {
          ok: false,
          error:
            "No se pudo conectar con la pestaña del SRI. Recarga la página del SRI e intenta nuevamente.",
        };
      }
    }
  }

  async function obtenerPestanaSri() {
    const [activa] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (activa && SRI_URL_RE.test(activa.url || "") && activa.id) {
      return activa;
    }
    const pestanas = await chrome.tabs.query({
      url: "https://srienlinea.sri.gob.ec/*",
    });
    return pestanas.find((t) => t.id) || null;
  }

  async function probarConexion() {
    await guardarConfig();
    const { easycontabToken } = await chrome.storage.local.get("easycontabToken");
    if (!String(easycontabToken || "").trim()) {
      setConfigStatus("Pega un token o vincula la extensión.", "error");
      return;
    }
    setConfigStatus("Probando…", "");
    await verificarConexion({ mostrarEstado: true });
  }

  async function iniciar(reanudar) {
    mensajeJob("");
    await guardarConfig();
    const { easycontabToken } = await chrome.storage.local.get("easycontabToken");
    if (!String(easycontabToken || "").trim()) {
      mensajeJob(
        "Vincula primero la extensión con EasyContab usando el botón «Vincular con EasyContab».",
      );
      return;
    }

    const desde = $("desde").value;
    const hasta = $("hasta").value;
    const fDesde = parseFechaInput(desde);
    const fHasta = parseFechaInput(hasta);
    if (!fDesde || !fHasta || fDesde.fecha > fHasta.fecha) {
      mensajeJob("Elige un rango de fechas válido (Desde menor o igual a Hasta).");
      return;
    }

    const tab = await obtenerPestanaSri();
    if (!tab || !tab.id) {
      mensajeJob(
        "Primero abre el SRI en Línea en una pestaña de Chrome (botón «Abrir SRI → Comprobantes recibidos»).",
      );
      return;
    }
    if (!SRI_URL_RE.test(tab.url || "")) {
      mensajeJob("La pestaña activa no es del portal del SRI.");
      return;
    }
    await chrome.tabs.update(tab.id, { active: true }).catch(() => undefined);

    const ping = await enviarAlContenido(tab.id, { type: "ping" });
    if (!ping?.ok) {
      mensajeJob(ping?.error || "No se pudo conectar con la página del SRI.");
      return;
    }
    if (!ping.formularioRecibidos) {
      mensajeJob(
        "Abre en el SRI la pantalla «Comprobantes electrónicos recibidos» (Facturación Electrónica → Consultas → Comprobantes electrónicos recibidos) y vuelve a intentar.",
      );
      return;
    }

    const maxRaw = Number($("max").value);
    const max = Number.isFinite(maxRaw) && maxRaw > 0 ? Math.min(2000, Math.round(maxRaw)) : 300;
    const respuesta = await enviarAlContenido(tab.id, {
      type: "iniciar",
      desde,
      hasta,
      tipo: $("tipo").value,
      max,
      reanudar: Boolean(reanudar),
    });
    if (!respuesta?.ok) {
      mensajeJob(
        respuesta?.error ||
          "No se pudo iniciar el recorrido. Revisa que estés en la pantalla de recibidos del SRI.",
      );
      return;
    }
    mensajeJob("");
  }

  async function detener() {
    const tab = await obtenerPestanaSri();
    if (!tab || !tab.id) {
      mensajeJob("No se encontró la pestaña del SRI.");
      return;
    }
    const r = await enviarAlContenido(tab.id, { type: "detener" });
    if (!r?.ok) {
      mensajeJob(r?.error || "No se pudo detener el recorrido.");
    } else {
      mensajeJob("Deteniendo el recorrido…");
    }
  }

  async function sincronizarEstadoConPestanas() {
    const pestanas = await chrome.tabs.query({
      url: "https://srienlinea.sri.gob.ec/*",
    });
    let encontrado = null;
    for (const tab of pestanas) {
      if (!tab.id) continue;
      try {
        const r = await chrome.tabs.sendMessage(tab.id, { type: "estado" });
        if (r?.ok) {
          if (r.ejecutando || (r.estado && r.estado.estado === "ejecutando")) {
            encontrado = r;
            break;
          }
          if (!encontrado && r.estado) encontrado = r;
        }
      } catch {
        // content script aún no inyectado en esa pestaña
      }
    }

    const { sriJob } = await chrome.storage.local.get("sriJob");
    if (encontrado?.estado) {
      renderJob(encontrado.estado);
      return;
    }
    if (sriJob?.estado === "ejecutando") {
      const interrumpido = {
        ...sriJob,
        estado: "interrumpido",
        mensaje:
          "El recorrido se interrumpió (se cerró o recargó la pestaña del SRI, o venció la sesión). Vuelve a iniciar sesión en el SRI y pulsa «Reanudar».",
        actualizadoEn: Date.now(),
      };
      await chrome.storage.local.set({ sriJob: interrumpido });
      renderJob(interrumpido);
      return;
    }
    renderJob(sriJob || null);
  }

  async function init() {
    const data = await chrome.storage.local.get([
      "easycontabToken",
      "sriMax",
      "sriJob",
    ]);
    $("token").value = data.easycontabToken || "";
    if (data.sriMax) $("max").value = String(data.sriMax);

    if (data.sriJob?.desde && data.sriJob?.hasta) {
      $("desde").value = data.sriJob.desde;
      $("hasta").value = data.sriJob.hasta;
      if (data.sriJob.tipo) $("tipo").value = data.sriJob.tipo;
    } else {
      aplicarAtajo("mes-anterior");
    }
    renderJob(data.sriJob || null);
    await sincronizarEstadoConPestanas();
    await verificarConexion();

    $("token").addEventListener("change", guardarConfig);
    $("max").addEventListener("change", guardarConfig);
    $("desde").addEventListener("change", actualizarBotonReanudar);
    $("hasta").addEventListener("change", actualizarBotonReanudar);
    $("tipo").addEventListener("change", actualizarBotonReanudar);

    document.querySelectorAll("[data-atajo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        aplicarAtajo(btn.getAttribute("data-atajo"));
      });
    });

    $("btn-vincular").addEventListener("click", async () => {
      await chrome.tabs.create({ url: VINCULAR_URL });
      window.close();
    });
    $("btn-probar").addEventListener("click", probarConexion);
    $("btn-abrir-sri").addEventListener("click", async () => {
      await guardarConfig();
      await chrome.tabs.create({ url: SRI_RECIBIDOS_URL });
      window.close();
    });
    $("btn-iniciar").addEventListener("click", () => iniciar(false));
    $("btn-reanudar").addEventListener("click", () => iniciar(true));
    $("btn-detener").addEventListener("click", detener);

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      if (changes.sriJob) renderJob(changes.sriJob.newValue || null);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
