/* Popup de la extensión EasyContab SRI — Recibidos. */
(() => {
  const URL_POR_DEFECTO = "https://contable.labsproductivity.com";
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

  /** Mismo criterio que content.js: mes completo = día 0; parcial = día por día. */
  function construirConsultas(desdeStr, hastaStr) {
    const desde = parseFechaInput(desdeStr);
    const hasta = parseFechaInput(hastaStr);
    if (!desde || !hasta || desde.fecha > hasta.fecha) return [];
    const consultas = [];
    let y = desde.y;
    let mes = desde.m;
    while (y * 12 + mes <= hasta.y * 12 + hasta.m) {
      const diasMes = new Date(y, mes, 0).getDate();
      const dDesde = y === desde.y && mes === desde.m ? desde.d : 1;
      const dHasta = y === hasta.y && mes === hasta.m ? hasta.d : diasMes;
      if (dDesde === 1 && dHasta === diasMes) {
        consultas.push({ anio: y, mes, dia: 0 });
      } else {
        for (let d = dDesde; d <= dHasta; d += 1) {
          consultas.push({ anio: y, mes, dia: d });
        }
      }
      mes += 1;
      if (mes > 12) {
        mes = 1;
        y += 1;
      }
    }
    return consultas;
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

  function actualizarInfoRango() {
    const desde = $("desde").value;
    const hasta = $("hasta").value;
    const info = $("rango-info");
    if (!desde || !hasta) {
      info.textContent = "Elige la fecha Desde y Hasta.";
      actualizarBotonReanudar();
      return;
    }
    const fDesde = parseFechaInput(desde);
    const fHasta = parseFechaInput(hasta);
    if (!fDesde || !fHasta || fDesde.fecha > fHasta.fecha) {
      info.textContent =
        "El rango de fechas no es válido (Desde debe ser menor o igual a Hasta).";
      actualizarBotonReanudar();
      return;
    }
    const consultas = construirConsultas(desde, hasta);
    info.textContent = `Se harán ${consultas.length} consulta${consultas.length === 1 ? "" : "s"} al SRI (los meses completos se piden de una vez; los parciales, día por día).`;
    actualizarBotonReanudar();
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
    actualizarInfoRango();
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
      mensaje.textContent =
        "Configura la conexión, abre el SRI, elige el rango y pulsa «Traer recibidos».";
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
    mensaje.textContent =
      job.mensaje ||
      (estado === "ejecutando"
        ? "Recorriendo comprobantes recibidos del SRI…"
        : "Sin mensaje.");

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
    const appUrl = ($("app-url").value || URL_POR_DEFECTO).trim().replace(/\/+$/, "");
    const token = ($("token").value || "").trim();
    const maxRaw = Number($("max").value);
    const max = Number.isFinite(maxRaw) && maxRaw > 0 ? Math.min(2000, Math.round(maxRaw)) : 300;
    $("max").value = String(max);
    configGuardando = chrome.storage.local.set({
      easycontabUrl: appUrl,
      easycontabToken: token,
      sriMax: max,
    });
    try {
      await configGuardando;
    } catch {
      // sin bloquear la UI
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
    setConfigStatus("Probando…", "");
    try {
      const r = await chrome.runtime.sendMessage({ type: "ping" });
      if (r?.ok) {
        const empresa = r.data?.empresa;
        setConfigStatus(
          empresa
            ? `Conectado: ${empresa.razonSocial} (RUC ${empresa.identificacion}).`
            : "Conexión correcta.",
          "ok",
        );
      } else {
        setConfigStatus(r?.error || "No se pudo conectar.", "error");
      }
    } catch (e) {
      setConfigStatus(e?.message || "No se pudo conectar.", "error");
    }
  }

  async function iniciar(reanudar) {
    mensajeJob("");
    await guardarConfig();
    const { easycontabToken } = await chrome.storage.local.get("easycontabToken");
    if (!String(easycontabToken || "").trim()) {
      mensajeJob("Configura primero el token de extensión en la sección Conexión.");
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
      "easycontabUrl",
      "easycontabToken",
      "sriMax",
      "sriJob",
    ]);
    $("app-url").value = data.easycontabUrl || URL_POR_DEFECTO;
    $("token").value = data.easycontabToken || "";
    if (data.sriMax) $("max").value = String(data.sriMax);

    if (data.sriJob?.desde && data.sriJob?.hasta) {
      $("desde").value = data.sriJob.desde;
      $("hasta").value = data.sriJob.hasta;
      if (data.sriJob.tipo) $("tipo").value = data.sriJob.tipo;
    } else {
      aplicarAtajo("mes-anterior");
    }
    actualizarInfoRango();
    renderJob(data.sriJob || null);
    await sincronizarEstadoConPestanas();

    $("app-url").addEventListener("change", guardarConfig);
    $("token").addEventListener("change", guardarConfig);
    $("max").addEventListener("change", guardarConfig);
    $("desde").addEventListener("change", actualizarInfoRango);
    $("hasta").addEventListener("change", actualizarInfoRango);
    $("tipo").addEventListener("change", actualizarBotonReanudar);

    document.querySelectorAll("[data-atajo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        aplicarAtajo(btn.getAttribute("data-atajo"));
      });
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
