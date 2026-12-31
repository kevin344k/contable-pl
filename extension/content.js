/*
 * Content script de la extensión EasyContab SRI — Recibidos.
 * Corre en páginas de srienlinea.sri.gob.ec con la sesión del usuario.
 *
 * No lee ni envía usuario/clave del SRI: solo usa las pantallas y la sesión
 * abierta del portal para consultar por rango (año/mes/día), paginar,
 * descargar los XML y enviarlos al service worker que los sube a EasyContab.
 */
(() => {
  if (window.__easyContabSriLoaded) return;
  window.__easyContabSriLoaded = true;

  const LOTE_MAX = 10;
  const DELAY_MS = 350;
  const MAX_PAGINAS = 300;
  const MAX_CLAVES_STORAGE = 5000;
  const ESPERA_CAPTCHA_MS = 12 * 60 * 1000;

  let ejecutando = false;
  let detenerSolicitado = false;
  let estadoActual = null;

  class DetenidoError extends Error {}
  class SesionError extends Error {}
  class LimiteError extends Error {}
  class EnvioError extends Error {}

  const dormir = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function normalizarTexto(valor) {
    return String(valor || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function parsearFechaInput(valor) {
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

  function parsearFechaTexto(texto) {
    const valor = String(texto || "").trim();
    let m = /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/.exec(valor);
    if (m) {
      const d = Number(m[1]);
      const mes = Number(m[2]);
      const y = Number(m[3]);
      const fecha = new Date(y, mes - 1, d);
      if (
        fecha.getFullYear() === y &&
        fecha.getMonth() === mes - 1 &&
        fecha.getDate() === d
      ) {
        return { y, m: mes, d, fecha };
      }
    }
    m = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor);
    if (m) {
      const y = Number(m[1]);
      const mes = Number(m[2]);
      const d = Number(m[3]);
      const fecha = new Date(y, mes - 1, d);
      if (
        fecha.getFullYear() === y &&
        fecha.getMonth() === mes - 1 &&
        fecha.getDate() === d
      ) {
        return { y, m: mes, d, fecha };
      }
    }
    return null;
  }

  /** Rango a consultas del SRI: mes completo = día 0; parcial = día por día. */
  function construirConsultas(desdeStr, hastaStr) {
    const desde = parsearFechaInput(desdeStr);
    const hasta = parsearFechaInput(hastaStr);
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

  function etiquetaConsulta(c) {
    const dd = String(c.dia).padStart(2, "0");
    const mm = String(c.mes).padStart(2, "0");
    return c.dia === 0
      ? `${c.anio}-${mm} (mes completo)`
      : `${dd}/${mm}/${c.anio}`;
  }

  function enRango(fecha, desde, hasta) {
    if (!fecha) return true;
    const f = new Date(fecha.y, fecha.m - 1, fecha.d);
    const d = new Date(desde.y, desde.m - 1, desde.d);
    const h = new Date(hasta.y, hasta.m - 1, hasta.d);
    return f >= d && f <= h;
  }

  function estamosEnLogin() {
    const href = location.href;
    if (/\/auth\/realms\//i.test(href)) return true;
    if (document.getElementById("kc-form-login")) return true;
    if (
      document.querySelector(
        'input[name="username"], input[name="password"], #username, #password',
      ) &&
      /iniciar sesi|sign in|acceso/i.test(
        normalizarTexto(document.title + " " + (document.body?.innerText || "").slice(0, 500)),
      )
    ) {
      return true;
    }
    return false;
  }

  function buscarCampo(nombre) {
    const corto = nombre.includes(":") ? nombre.split(":").pop() : nombre;
    return (
      document.getElementById(nombre) ||
      document.getElementsByName(nombre)[0] ||
      document.getElementById(`frmPrincipal:${corto}`) ||
      document.querySelector(`[id$=":${corto}"]`) ||
      document.querySelector(`[name$=":${corto}"]`) ||
      null
    );
  }

  function obtenerFormulario() {
    return (
      document.getElementById("frmPrincipal") ||
      document.querySelector('form[id$="frmPrincipal"]') ||
      buscarCampo("frmPrincipal:btnBuscar")?.closest("form") ||
      null
    );
  }

  function hayFormularioRecibidos() {
    return Boolean(
      buscarCampo("frmPrincipal:ano") &&
        buscarCampo("frmPrincipal:mes") &&
        buscarCampo("frmPrincipal:dia") &&
        buscarCampo("frmPrincipal:btnBuscar"),
    );
  }

  function despacharCambio(el) {
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function fijarCampoNumero(el, numero, etiqueta) {
    if (!el) throw new Error(`No se encontró el campo de ${etiqueta} en el SRI.`);
    if (el.tagName === "SELECT") {
      const opciones = [...el.options];
      let opcion = opciones.find(
        (o) => Number(String(o.value).trim()) === Number(numero),
      );
      if (!opcion) {
        opcion = opciones.find(
          (o) => Number(normalizarTexto(o.textContent)) === Number(numero),
        );
      }
      if (!opcion) {
        throw new Error(
          `El campo de ${etiqueta} del SRI no tiene la opción ${numero}.`,
        );
      }
      el.value = opcion.value;
      despacharCambio(el);
    } else {
      el.value = String(numero);
      despacharCambio(el);
    }
  }

  const TIPO_ALIAS = {
    "01": ["01", "1", "factura", "facturas"],
    "03": ["03", "3", "nota de credito", "nota credito", "nc"],
    "04": ["04", "4", "nota de debito", "nota debito", "nd"],
    "06": ["06", "6", "guia de remision", "guia remision"],
    "07": ["07", "7", "comprobante de retencion", "retencion"],
    TODOS: ["todos", "todas", "todo", ""],
  };

  function fijarTipoComprobante(el, codigo) {
    if (!el) return;
    const aliases = TIPO_ALIAS[codigo] || [String(codigo).toLowerCase()];
    const opciones = [...el.options];
    let opcion = opciones.find((o) =>
      aliases.includes(String(o.value || "").trim().toLowerCase()),
    );
    if (!opcion) {
      opcion = opciones.find((o) =>
        aliases.some((a) => {
          const norm = normalizarTexto(o.textContent);
          return a && (norm === a || norm.includes(a));
        }),
      );
    }
    if (!opcion && codigo === "TODOS") {
      opcion =
        opciones.find((o) => normalizarTexto(o.textContent).includes("todos")) ||
        opciones[0];
    }
    if (!opcion && codigo === "01") {
      opcion = opciones.find((o) =>
        normalizarTexto(o.textContent).includes("factura"),
      );
    }
    if (!opcion) {
      throw new Error(
        `No se encontró el tipo de comprobante (${codigo}) en el portal del SRI.`,
      );
    }
    el.value = opcion.value;
    despacharCambio(el);
  }

  function hayCargando() {
    const candidatos = document.querySelectorAll(
      ".ui-blockui, .ui-widget-overlay, .ui-progressbar, [id*='ajaxStatus'] .ui-icon-loading",
    );
    for (const el of candidatos) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) return true;
    }
    return false;
  }

  function hayCaptchaVisible() {
    const iframes = document.querySelectorAll(
      'iframe[src*="recaptcha"], iframe[title*="reCAPTCHA"], iframe[title*="reCaptcha"]',
    );
    for (const f of iframes) {
      const rect = f.getBoundingClientRect();
      if (rect.width < 50 || rect.height < 50) continue;
      const src = f.getAttribute("src") || "";
      if (/bframe|challenge/i.test(src)) return true;
      const title = f.getAttribute("title") || "";
      if (/challenge|desaf/i.test(title)) return true;
    }
    return false;
  }

  async function esperarInactividad(maxMs = 5000) {
    const inicio = Date.now();
    while (hayCargando() && Date.now() - inicio < maxMs) {
      await dormir(200);
    }
    await dormir(250);
  }

  async function fijarCamposConsulta(consulta, tipo) {
    if (!hayFormularioRecibidos()) {
      throw new Error(
        "No se encontró la pantalla de comprobantes electrónicos recibidos del SRI. Abre esa pantalla en el portal y vuelve a intentar.",
      );
    }
    fijarCampoNumero(buscarCampo("frmPrincipal:ano"), consulta.anio, "año");
    await esperarInactividad(3000);
    fijarCampoNumero(buscarCampo("frmPrincipal:mes"), consulta.mes, "mes");
    await esperarInactividad(3000);
    fijarCampoNumero(buscarCampo("frmPrincipal:dia"), consulta.dia, "día");
    await esperarInactividad(3000);
    const cmb = buscarCampo("frmPrincipal:cmbTipoComprobante");
    if (cmb) {
      fijarTipoComprobante(cmb, tipo);
      await esperarInactividad(3000);
    }
  }

  function obtenerTablaRecibidos() {
    return (
      document.getElementById("frmPrincipal:tablaCompRecibidos_data") ||
      document.querySelector('[id*="tablaCompRecibidos"][id$="_data"]') ||
      document.querySelector('tbody[id*="tablaCompRecibidos"]') ||
      document.querySelector('table[id*="tablaCompRecibidos"] tbody') ||
      null
    );
  }

  function capturarFirmaResultado() {
    const tbody = obtenerTablaRecibidos();
    const filas = tbody ? tbody.querySelectorAll("tr").length : 0;
    const texto = tbody?.innerText?.trim() || "";
    return `${filas}|${texto}`;
  }

  function hayMensajeSinDatos() {
    const texto = normalizarTexto(document.body?.innerText || "");
    if (!texto) return false;
    if (texto.includes("no existen datos para los parametros ingresados")) {
      return true;
    }
    if (
      texto.includes("no existen datos") &&
      (texto.includes("parametros") || texto.includes("rango") || texto.includes("fecha"))
    ) {
      return true;
    }
    if (
      texto.includes("no se encontraron") &&
      (texto.includes("comprobantes") || texto.includes("registros") || texto.includes("datos"))
    ) {
      return true;
    }
    return false;
  }

  async function esperarResultadoSolicitud(firmaAnterior, habiaSinDatosAntes) {
    const inicio = Date.now();
    let avisoCaptcha = false;
    let vioCambio = false;
    let vioCargando = false;
    let sinActividadDesde = Date.now();
    let ultimoMensaje = "";

    while (Date.now() - inicio < ESPERA_CAPTCHA_MS) {
      if (detenerSolicitado) throw new DetenidoError("Detenido por el usuario.");
      if (estamosEnLogin()) {
        throw new SesionError(
          "La sesión del SRI venció o se cerró. Inicia sesión nuevamente en el SRI y pulsa «Reanudar».",
        );
      }

      const tabla = obtenerTablaRecibidos();
      const firma = tabla?.innerText?.trim() || "";
      const cargando = hayCargando();
      const captcha = hayCaptchaVisible();
      const sinDatos = hayMensajeSinDatos();

      if (captcha) {
        if (!avisoCaptcha) {
          avisoCaptcha = true;
          estadoActual = {
            ...(estadoActual || {}),
            mensaje:
              "El SRI mostró un captcha. Resuélvelo en la página del SRI para continuar…",
            actualizadoEn: Date.now(),
          };
          chrome.storage.local.set({ sriJob: estadoActual }).catch(() => undefined);
        }
        sinActividadDesde = Date.now();
        await dormir(600);
        continue;
      }

      if (firma && firma !== firmaAnterior) {
        vioCambio = true;
        if (!cargando) {
          await dormir(250);
          return { sinDatos: false };
        }
      }

      if (sinDatos) {
        if (!habiaSinDatosAntes || vioCargando) return { sinDatos: true };
      }

      if (cargando) {
        vioCargando = true;
        sinActividadDesde = Date.now();
      } else if (!vioCambio && Date.now() - sinActividadDesde > 8000) {
        // Si el SRI no cambió la tabla ni los mensajes (p. ej. misma consulta
        // repetida o dos días seguidos sin datos), se continúa con lo visible.
        return { sinDatos };
      }

      if (avisoCaptcha) {
        const mensaje = "Esperando respuesta del SRI…";
        if (mensaje !== ultimoMensaje) {
          ultimoMensaje = mensaje;
          estadoActual = {
            ...(estadoActual || {}),
            mensaje,
            actualizadoEn: Date.now(),
          };
          chrome.storage.local
            .set({ sriJob: estadoActual })
            .catch(() => undefined);
        }
      }
      await dormir(500);
    }

    throw new Error(
      "Tiempo de espera agotado esperando la respuesta del SRI (captcha o sesión). Vuelve a intentar y pulsa «Reanudar».",
    );
  }

  function extraerClaveDeFila(tr) {
    for (const celda of tr.querySelectorAll("td")) {
      const texto = (celda.innerText || celda.textContent || "").trim();
      if (!texto) continue;
      const compacto = texto.replace(/\s+/g, "");
      if (/^\d{49}$/.test(compacto)) return compacto;
      const m = /\b(\d{49})\b/.exec(texto);
      if (m) return m[1];
    }
    for (const el of tr.querySelectorAll("input, [data-clave], [data-clave-acceso]")) {
      const valor = `${el.value || ""} ${el.getAttribute("data-clave") || ""} ${el.getAttribute("data-clave-acceso") || ""}`;
      const m = /\b(\d{49})\b/.exec(valor);
      if (m) return m[1];
    }
    const todo = (tr.innerText || tr.textContent || "").replace(/\s+/g, "");
    const m = /\b(\d{49})\b/.exec(tr.innerText || tr.textContent || "");
    if (m) return m[1];
    const mCompacto = /\b(\d{49})\b/.exec(todo);
    return mCompacto ? mCompacto[1] : "";
  }

  function extraerFechaDeFila(texto) {
    const m = /(\d{2}\/\d{2}\/\d{4})/.exec(texto || "");
    return m ? parsearFechaTexto(m[1]) : null;
  }

  function buscarEnlaceXml(tr) {
    const candidatos = [
      ...tr.querySelectorAll(
        "a, button, input[type='image'], input[type='button'], input[type='submit']",
      ),
    ];
    const porAtributos = candidatos.find((el) => {
      const id = el.id || "";
      const name = el.name || "";
      const onclick = el.getAttribute("onclick") || "";
      const href = el.getAttribute("href") || "";
      const title = el.getAttribute("title") || "";
      const texto = el.innerText || el.value || "";
      return (
        /lnkXml/i.test(id) ||
        /lnkXml/i.test(name) ||
        /lnkXml/i.test(onclick) ||
        /xml/i.test(id) ||
        /xml/i.test(href) ||
        /^\s*(xml|descargar xml)\s*$/i.test(texto) ||
        /xml/i.test(title)
      );
    });
    if (porAtributos) {
      return {
        id: porAtributos.id || "",
        name: porAtributos.name || "",
        value: porAtributos.value || "",
        href: porAtributos.getAttribute("href") || "",
        onclick: porAtributos.getAttribute("onclick") || "",
      };
    }
    return null;
  }

  function leerFilas() {
    const tbody = obtenerTablaRecibidos();
    if (!tbody) return [];
    const filas = [...tbody.querySelectorAll("tr")].filter(
      (tr) => !tr.classList.contains("ui-datatable-empty-message"),
    );
    return filas
      .map((tr, i) => {
        const texto = (tr.innerText || tr.textContent || "").trim();
        const claveAcceso = extraerClaveDeFila(tr);
        const fecha = extraerFechaDeFila(texto);
        const link = buscarEnlaceXml(tr);
        return { indice: i, texto, claveAcceso, fecha, link };
      })
      .filter((f) => f.texto || f.claveAcceso || f.link);
  }

  function obtenerBotonPaginaSiguiente() {
    const botones = [
      ...document.querySelectorAll(".ui-paginator-next, a.ui-paginator-next"),
    ];
    for (const b of botones) {
      if (b.classList.contains("ui-state-disabled")) continue;
      if (b.closest(".ui-state-disabled")) continue;
      if (b.getAttribute("aria-disabled") === "true") continue;
      const rect = b.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      return b;
    }
    return null;
  }

  async function esperarCambioPagina(firmaAnterior) {
    const inicio = Date.now();
    while (Date.now() - inicio < 45_000) {
      if (detenerSolicitado) throw new DetenidoError("Detenido por el usuario.");
      if (estamosEnLogin()) {
        throw new SesionError(
          "La sesión del SRI venció o se cerró. Inicia sesión nuevamente en el SRI y pulsa «Reanudar».",
        );
      }
      const tbody = obtenerTablaRecibidos();
      const firma = tbody?.innerText?.trim() || "";
      if (firma && firma !== firmaAnterior && !hayCargando()) {
        await dormir(200);
        return true;
      }
      await dormir(300);
    }
    return false;
  }

  function paramsDeFormulario(form) {
    const out = [];
    const fd = new FormData(form);
    for (const [k, v] of fd.entries()) {
      if (typeof v === "string") out.push([k, v]);
    }
    return out;
  }

  function extraerParametrosOnclick(onclick) {
    const pares = [];
    const re = /['"]([^'"]+)['"]\s*:\s*['"]([^'"]*)['"]/g;
    let m;
    while ((m = re.exec(String(onclick || "")))) {
      pares.push([m[1], m[2]]);
    }
    return pares;
  }

  function extraerClaveXml(xml) {
    const limpio = String(xml || "")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'");
    const m =
      /<(?:[\w.-]+:)?claveAcceso[^>]*>\s*(\d{49})\s*<\//i.exec(limpio) ||
      /claveAcceso[^0-9]{0,30}(\d{49})/i.exec(limpio);
    return m ? m[1] : "";
  }

  function extraerFechaXml(xml) {
    const limpio = String(xml || "")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">");
    const m =
      /<(?:[\w.-]+:)?fechaEmision[^>]*>\s*([^<\s]+)/i.exec(limpio);
    return m ? parsearFechaTexto(m[1]) : null;
  }

  function esXmlComprobante(texto, claveEsperada) {
    const limpio = String(texto || "").replace(/^\uFEFF/, "").trim();
    if (!limpio.startsWith("<")) return false;
    if (
      /^<(?:!doctype|html|partial-response)/i.test(limpio) ||
      /<html[\s>]/i.test(limpio.slice(0, 600)) ||
      /<partial-response/i.test(limpio.slice(0, 600))
    ) {
      return false;
    }
    const clave = extraerClaveXml(limpio);
    if (claveEsperada && clave && clave !== claveEsperada) return false;
    if (!clave && !/(?:factura|autorizacion|comprobante|notaCredito|notaDebito|guiaRemision|comprobanteRetencion|liqCompra)/i.test(limpio.slice(0, 2000))) {
      return false;
    }
    return true;
  }

  async function intentarDescargaXml(url, metodo, params, headersExtra, claveEsperada) {
    let respuesta;
    try {
      respuesta = await fetch(url, {
        method: metodo,
        body: metodo === "POST" && params ? params.toString() : undefined,
        credentials: "include",
        headers: {
          Accept: "application/xml, text/xml, */*",
          ...(metodo === "POST"
            ? { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" }
            : {}),
          ...headersExtra,
        },
      });
    } catch {
      return null;
    }

    let texto = "";
    try {
      texto = await respuesta.text();
    } catch {
      return null;
    }
    if (
      /\/auth\/realms\//i.test(respuesta.url || "") ||
      /id=["']kc-form-login["']/i.test(texto.slice(0, 1500))
    ) {
      throw new SesionError(
        "La sesión del SRI venció al descargar un XML. Inicia sesión nuevamente en el SRI y pulsa «Reanudar».",
      );
    }
    if (!respuesta.ok) return null;
    const limpio = texto.replace(/^\uFEFF/, "").trim();
    if (!esXmlComprobante(limpio, claveEsperada)) return null;
    return { xml: limpio, clave: extraerClaveXml(limpio) };
  }

  async function descargarXmlFila(fila) {
    if (!fila.link) {
      throw new Error("La fila no tiene enlace o botón de XML.");
    }
    const form = obtenerFormulario();
    if (!form) throw new Error("No se encontró el formulario frmPrincipal.");
    const action = new URL(
      form.getAttribute("action") || location.href,
      location.href,
    ).toString();
    const baseParams = paramsDeFormulario(form);
    const headers = { Referer: location.href };
    const intentos = [];

    // Forma documentada del portal de recibidos: campos de frmPrincipal +
    // lnkXml=lnkXml, por POST a la misma URL del formulario.
    intentos.push({
      url: action,
      metodo: "POST",
      params: [...baseParams, ["lnkXml", "lnkXml"]],
    });

    if (fila.link.onclick) {
      const extra = extraerParametrosOnclick(fila.link.onclick);
      if (extra.length > 0) {
        intentos.push({
          url: action,
          metodo: "POST",
          params: [...baseParams, ...extra],
        });
      }
    }

    const linkKey = fila.link.name || fila.link.id;
    if (linkKey) {
      intentos.push({
        url: action,
        metodo: "POST",
        params: [
          ...baseParams,
          [linkKey, fila.link.value || linkKey],
        ],
      });
    }

    if (fila.link.href && !/^(#|javascript:)/i.test(fila.link.href)) {
      try {
        const hrefUrl = new URL(fila.link.href, location.href).toString();
        if (/^https?:\/\//i.test(hrefUrl)) {
          intentos.push({ url: hrefUrl, metodo: "GET", params: null });
        }
      } catch {
        // ignora href inválido
      }
    }

    for (const intento of intentos) {
      const params = intento.params
        ? new URLSearchParams(intento.params)
        : null;
      const resultado = await intentarDescargaXml(
        intento.url,
        intento.metodo,
        params,
        headers,
        fila.claveAcceso || "",
      );
      if (resultado) return resultado;
      await dormir(150);
    }

    throw new Error(
      `No se pudo descargar el XML del comprobante ${fila.claveAcceso || "seleccionado"}.`,
    );
  }

  async function guardarClavesProcesadas(setClaves) {
    const valores = [...setClaves];
    const recorte = valores.slice(-MAX_CLAVES_STORAGE);
    await chrome.storage.local.set({ sriClavesProcesadas: recorte });
  }

  async function iniciarJob(msg) {
    let job = null;
    const ctx = {
      desde: null,
      hasta: null,
      max: 300,
      clavesProcesadas: new Set(),
      xmlDescargados: 0,
      importados: 0,
      omitidos: 0,
      errores: 0,
      ultimosErrores: [],
      procesadosRun: 0,
    };
    let lote = [];

    const persistir = async (parcial = {}) => {
      const base = {
        ...(job || {}),
        ...parcial,
        xmlDescargados: ctx.xmlDescargados,
        importados: ctx.importados,
        omitidos: ctx.omitidos,
        errores: ctx.errores,
        ultimosErrores: [...ctx.ultimosErrores].slice(-8),
        max: ctx.max,
        actualizadoEn: Date.now(),
      };
      job = base;
      estadoActual = { ...base };
      try {
        await chrome.storage.local.set({ sriJob: estadoActual });
      } catch {
        // si el storage falla, el recorrido sigue en memoria
      }
    };

    const enviarLote = async () => {
      if (lote.length === 0) return;
      const loteActual = lote;
      lote = [];
      const comprobantes = loteActual.map((b) => ({
        nombre: `${b.clave}.xml`,
        xml: b.xml,
      }));
      let respuesta;
      try {
        respuesta = await chrome.runtime.sendMessage({
          type: "enviarXmls",
          comprobantes,
        });
      } catch (e) {
        throw new EnvioError(
          e?.message ||
            "No se pudo enviar el lote de XML a EasyContab. Revisa la conexión y el token.",
        );
      }
      if (!respuesta?.ok) {
        throw new EnvioError(
          respuesta?.error ||
            "No se pudo enviar el lote de XML a EasyContab. Revisa la conexión y el token.",
        );
      }
      const data = respuesta.data || {};
      ctx.importados += Number(data.importados || 0);
      ctx.omitidos += Number(data.omitidos || 0);
      const erroresLote = Array.isArray(data.errores) ? data.errores : [];
      if (erroresLote.length > 0) {
        ctx.errores += erroresLote.length;
        ctx.ultimosErrores = [...ctx.ultimosErrores, ...erroresLote].slice(-8);
      }

      const fallidas = new Set();
      let errorGlobal = false;
      for (const e of erroresLote) {
        const m = /^(.+?\.xml):/.exec(String(e));
        if (m) fallidas.add(m[1]);
        else errorGlobal = true;
      }
      if (!errorGlobal) {
        for (const b of loteActual) {
          if (!fallidas.has(`${b.clave}.xml`)) {
            ctx.clavesProcesadas.add(b.clave);
          }
        }
        await guardarClavesProcesadas(ctx.clavesProcesadas);
      }
      await persistir();
    };

    try {
      if (estamosEnLogin()) {
        throw new Error(
          "Inicia sesión en el SRI en Línea antes de traer comprobantes recibidos.",
        );
      }
      if (!hayFormularioRecibidos()) {
        throw new Error(
          "Abre en el SRI la pantalla «Comprobantes electrónicos recibidos» (Facturación Electrónica → Consultas → Comprobantes electrónicos recibidos) y vuelve a intentar.",
        );
      }

      const desde = parsearFechaInput(msg.desde);
      const hasta = parsearFechaInput(msg.hasta);
      if (!desde || !hasta || desde.fecha > hasta.fecha) {
        throw new Error("El rango de fechas no es válido.");
      }
      const tipo = String(msg.tipo || "01");
      const consultas = construirConsultas(msg.desde, msg.hasta);
      if (consultas.length === 0) {
        throw new Error("El rango de fechas no genera consultas.");
      }
      ctx.desde = desde;
      ctx.hasta = hasta;
      ctx.max = Math.min(2000, Math.max(1, Number(msg.max) || 300));

      const almacenado = await chrome.storage.local.get([
        "sriJob",
        "sriClavesProcesadas",
      ]);
      const guardado = almacenado.sriJob || null;
      const reanudar =
        Boolean(msg.reanudar) &&
        guardado &&
        guardado.desde === msg.desde &&
        guardado.hasta === msg.hasta &&
        guardado.tipo === tipo &&
        Number(guardado.indice || 0) < consultas.length;
      const inicio = reanudar
        ? Math.max(0, Math.min(consultas.length, Number(guardado.indice) || 0))
        : 0;

      const clavesGuardadas = Array.isArray(almacenado.sriClavesProcesadas)
        ? almacenado.sriClavesProcesadas
        : [];
      ctx.clavesProcesadas = new Set(clavesGuardadas);
      if (reanudar) {
        ctx.xmlDescargados = Number(guardado.xmlDescargados || 0);
        ctx.importados = Number(guardado.importados || 0);
        ctx.omitidos = Number(guardado.omitidos || 0);
        ctx.errores = Number(guardado.errores || 0);
        ctx.ultimosErrores = Array.isArray(guardado.ultimosErrores)
          ? [...guardado.ultimosErrores]
          : [];
      }

      job = {
        estado: "ejecutando",
        mensaje: reanudar
          ? "Reanudando recorrido de recibidos…"
          : "Iniciando recorrido de recibidos…",
        desde: msg.desde,
        hasta: msg.hasta,
        tipo,
        indice: inicio,
        totalConsultas: consultas.length,
        consulta: consultas[inicio] ? etiquetaConsulta(consultas[inicio]) : "",
        pagina: 0,
      };
      await persistir({ estado: "ejecutando" });

      for (let i = inicio; i < consultas.length; i += 1) {
        if (detenerSolicitado) throw new DetenidoError("Detenido por el usuario.");
        if (estamosEnLogin()) {
          throw new SesionError(
            "La sesión del SRI venció o se cerró. Inicia sesión nuevamente en el SRI y pulsa «Reanudar».",
          );
        }
        if (ctx.procesadosRun >= ctx.max) throw new LimiteError("Límite alcanzado.");

        const consulta = consultas[i];
        const etiqueta = etiquetaConsulta(consulta);
        await persistir({
          indice: i,
          consulta: etiqueta,
          pagina: 0,
          mensaje: `Consultando ${etiqueta} en el SRI…`,
        });

        await fijarCamposConsulta(consulta, tipo);
        const firmaAnterior = capturarFirmaResultado();
        const habiaSinDatosAntes = hayMensajeSinDatos();
        const botonBuscar =
          buscarCampo("frmPrincipal:btnBuscar") ||
          document.querySelector('[id$=":btnBuscar"]');
        if (!botonBuscar) {
          throw new Error("No se encontró el botón Buscar en la pantalla del SRI.");
        }
        botonBuscar.click();
        await dormir(250);

        const resultado = await esperarResultadoSolicitud(
          firmaAnterior,
          habiaSinDatosAntes,
        );
        if (resultado.sinDatos) {
          await persistir({
            indice: i + 1,
            consulta: etiqueta,
            pagina: 0,
            mensaje: `Sin comprobantes recibidos en ${etiqueta}.`,
          });
          continue;
        }

        let pagina = 1;
        while (true) {
          if (detenerSolicitado) throw new DetenidoError("Detenido por el usuario.");
          if (estamosEnLogin()) {
            throw new SesionError(
              "La sesión del SRI venció o se cerró. Inicia sesión nuevamente en el SRI y pulsa «Reanudar».",
            );
          }
          if (pagina > MAX_PAGINAS) {
            throw new Error("El SRI devolvió demasiadas páginas para una consulta.");
          }

          const filas = leerFilas();
          await persistir({
            indice: i,
            consulta: etiqueta,
            pagina,
            mensaje: `Procesando ${etiqueta} · página ${pagina} (${filas.length} fila${filas.length === 1 ? "" : "s"})…`,
          });

          for (const fila of filas) {
            if (detenerSolicitado) throw new DetenidoError("Detenido por el usuario.");
            if (estamosEnLogin()) {
              throw new SesionError(
                "La sesión del SRI venció o se cerró. Inicia sesión nuevamente en el SRI y pulsa «Reanudar».",
              );
            }
            if (ctx.procesadosRun >= ctx.max) {
              await enviarLote();
              throw new LimiteError("Límite alcanzado.");
            }

            if (fila.fecha && !enRango(fila.fecha, desde, hasta)) continue;
            if (
              fila.claveAcceso &&
              ctx.clavesProcesadas.has(fila.claveAcceso)
            ) {
              continue;
            }

            try {
              const { xml, clave } = await descargarXmlFila(fila);
              const claveFinal = clave || fila.claveAcceso;
              if (!claveFinal) {
                throw new Error("El XML descargado no contiene clave de acceso.");
              }
              if (ctx.clavesProcesadas.has(claveFinal)) continue;

              const fechaXml = extraerFechaXml(xml);
              if (fechaXml && !enRango(fechaXml, desde, hasta)) continue;

              lote.push({ clave: claveFinal, xml });
              ctx.xmlDescargados += 1;
              ctx.procesadosRun += 1;

              if (lote.length >= LOTE_MAX) {
                await enviarLote();
              }
              await dormir(DELAY_MS);
            } catch (e) {
              if (
                e instanceof DetenidoError ||
                e instanceof SesionError ||
                e instanceof EnvioError
              ) {
                throw e;
              }
              ctx.errores += 1;
              ctx.ultimosErrores = [
                ...ctx.ultimosErrores,
                `${fila.claveAcceso || "fila"}: ${e.message || "No se pudo descargar el XML."}`,
              ].slice(-8);
              await persistir();
            }
          }

          await persistir();
          const botonSiguiente = obtenerBotonPaginaSiguiente();
          if (!botonSiguiente) break;
          const firmaPagina = capturarFirmaResultado();
          botonSiguiente.click();
          const cambio = await esperarCambioPagina(firmaPagina);
          if (!cambio) break;
          pagina += 1;
          await dormir(DELAY_MS);
        }

        await enviarLote();
        await persistir({
          indice: i + 1,
          consulta: etiqueta,
          pagina: 0,
          mensaje: `Consulta ${etiqueta} terminada.`,
        });
        await dormir(DELAY_MS);
      }

      await enviarLote();
      await persistir({
        estado: "completado",
        indice: consultas.length,
        consulta: "",
        pagina: 0,
        mensaje: `Recorrido terminado. XML descargados: ${ctx.xmlDescargados} · importados: ${ctx.importados} · omitidos: ${ctx.omitidos} · errores: ${ctx.errores}.`,
      });
    } catch (e) {
      try {
        await enviarLote();
      } catch (errEnvio) {
        ctx.errores += 1;
        ctx.ultimosErrores = [
          ...ctx.ultimosErrores,
          errEnvio?.message || "No se pudo enviar el último lote a EasyContab.",
        ].slice(-8);
      }

      if (e instanceof LimiteError) {
        await persistir({
          estado: "pausado_limite",
          mensaje: `Se alcanzó el límite de ${ctx.max} comprobantes en esta ejecución. Pulsa «Reanudar» para continuar con el resto del rango.`,
        });
      } else if (e instanceof DetenidoError) {
        await persistir({
          estado: "detenido",
          mensaje: "Recorrido detenido por el usuario. Pulsa «Reanudar» para continuar.",
        });
      } else if (e instanceof SesionError) {
        await persistir({ estado: "error", mensaje: e.message });
      } else {
        await persistir({
          estado: "error",
          mensaje:
            e?.message ||
            "Ocurrió un error inesperado durante el recorrido. Revisa la página del SRI y vuelve a intentar.",
        });
      }
    } finally {
      ejecutando = false;
      detenerSolicitado = false;
    }
  }

  chrome.runtime.onMessage.addListener((mensaje, _remitente, sendResponse) => {
    if (!mensaje || typeof mensaje !== "object") return;

    if (mensaje.type === "ping") {
      sendResponse({
        ok: true,
        enSri: location.hostname === "srienlinea.sri.gob.ec",
        formularioRecibidos: hayFormularioRecibidos(),
        ejecutando,
      });
      return;
    }

    if (mensaje.type === "estado") {
      sendResponse({ ok: true, estado: estadoActual, ejecutando });
      return;
    }

    if (mensaje.type === "iniciar") {
      if (ejecutando) {
        sendResponse({
          ok: false,
          error: "Ya hay un recorrido en curso en esta pestaña del SRI.",
        });
        return;
      }
      if (estamosEnLogin()) {
        sendResponse({
          ok: false,
          error:
            "Inicia sesión en el SRI en Línea antes de traer comprobantes recibidos.",
        });
        return;
      }
      if (!hayFormularioRecibidos()) {
        sendResponse({
          ok: false,
          error:
            "Abre en el SRI la pantalla «Comprobantes electrónicos recibidos» y vuelve a intentar.",
        });
        return;
      }
      ejecutando = true;
      detenerSolicitado = false;
      sendResponse({ ok: true });
      iniciarJob(mensaje).catch((e) => {
        ejecutando = false;
        estadoActual = {
          ...(estadoActual || {}),
          estado: "error",
          mensaje: e?.message || "Error inesperado al iniciar el recorrido.",
          actualizadoEn: Date.now(),
        };
        chrome.storage.local.set({ sriJob: estadoActual }).catch(() => undefined);
      });
      return;
    }

    if (mensaje.type === "detener") {
      detenerSolicitado = true;
      sendResponse({ ok: true });
      return;
    }
  });

  // Si se cierra/recarga la pestaña mientras el recorrido está activo,
  // dejamos constancia para que el popup permita reanudar.
  window.addEventListener("pagehide", () => {
    if (!ejecutando) return;
    detenerSolicitado = true;
    if (estadoActual) {
      estadoActual = {
        ...estadoActual,
        estado: "interrumpido",
        mensaje:
          "El recorrido se interrumpió (pestaña cerrada, recarga o sesión vencida). Vuelve a abrir el SRI y pulsa «Reanudar».",
        actualizadoEn: Date.now(),
      };
      chrome.storage.local.set({ sriJob: estadoActual }).catch(() => undefined);
    }
  });
})();
