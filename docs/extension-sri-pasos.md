# Plan de trabajo — Extensión de Chrome para comprobantes SRI

Documento para continuar mañana desde la PC del trabajo. Fecha: **31-12-2026**.

> **Estado (31-12-2026):** Fase 1 (token/endpoint/UI) y Fase 2 (extensión
> `extension/` con recorrido por rango, paginación, descarga/envío de XML,
> checkpoint, reanudar y espera de captcha) implementadas y verificadas en
> local con mocks. Pendiente probar contra el portal real del SRI y publicar en
> Chrome Web Store / Edge Add-ons. Ver `extension/README.md`.

## Objetivo

Crear una extensión de Chrome/Edge (Manifest V3) que ayude a traer
comprobantes **recibidos** del SRI a EasyContab de forma semi-automática:

- Corre dentro de una pestaña real de `srienlinea.sri.gob.ec`.
- Usa la sesión que el usuario ya inició en el portal.
- El usuario resuelve el captcha si el SRI lo muestra (en la página del SRI).
- Recorre los resultados del período, descarga los XML y los envía al sistema
  para importarlos en la bandeja de **Comprobantes SRI → Recibidos**.

La descarga automática de **emitidos** por rango de fechas ya está funcionando
en el servidor (`Sincronizar con SRI`) y no depende de la extensión. La
extensión es necesaria para **recibidos** porque el portal exige reCAPTCHA
Enterprise invisible y el SRI no tiene un web service para listar recibidos.

---

## Estado actual (punto de partida)

- Producción: `https://contable.labsproductivity.com`.
- VPS: `185.230.55.92`, proyecto en `/opt/contable`, se despliega con
  `./deploy-compartido.sh` (red Docker `tienda_default`, Caddy existente).
- Ya implementado en la web:
  - Sincronización de **emitidos** del SRI por rango de fechas (día por día,
    login SRI en Línea, cookies por ruta, `j_security_check`, descarga de XML
    por el cuadro «Archivo XML»).
  - Parsing de XML del SRI (incluye `<autorizacion><comprobante>` escapado y
    CDATA) y guardado/deduplicación en `Comprobantes SRI`.
  - Carga manual de XML/CSV/TXT.
- La extensión de referencia del mercado es **Colmena Descarga XML**
  (`https://chromewebstore.google.com/detail/colmena-descarga-xml/egkencmknhkplmpojamliiadklgpkjme`):
  descarga XML/TXT/PDF desde el SRI con la sesión del usuario y ayuda a subir
  la información a Colmena.
- Antes de cambiar de PC: verificar que los cambios locales estén commiteados y
  subidos a Git (`git status`, commit, push), porque el VPS ya está actualizado
  por rsync pero el repo puede tener cambios sin commit.

---

## Estructura propuesta de la extensión

```text
extension/
├── manifest.json       # Manifest V3
├── background.js       # service worker: envía XML al sistema
├── content.js          # corre en las páginas del portal SRI
├── popup.html          # interfaz: configuración, rango, estado
├── popup.js
├── popup.css
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

Permisos sugeridos en `manifest.json`:

- `storage` → guardar URL de EasyContab, token y último avance.
- `activeTab` / `scripting` (si se usa inyección desde popup) → ejecutar
  acciones en la pestaña del SRI.
- `host_permissions`:
  - `https://srienlinea.sri.gob.ec/*` (portal y sesión).
  - `https://contable.labsproductivity.com/*` (endpoint de importación).
  - `https://cel.sri.gob.ec/*` (opcional, por si se consulta XML por clave).
- **No** pedir la clave del SRI ni guardarla en la extensión.

---

## Fases y pasos

### Fase 0 — Preparación del entorno (PC del trabajo)

- [ ] Clonar/actualizar el repo de EasyContab en la PC del trabajo.
- [ ] Tener acceso SSH al VPS (`root@185.230.55.92`) o al menos acceso a
      `https://contable.labsproductivity.com`.
- [ ] Instalar Chrome/Edge actualizado y Node.js 20 para correr el proyecto si
      se va a probar en local.
- [ ] Confirmar que `https://contable.labsproductivity.com/login` responde y
      que se puede crear/generar el token de extensión.
- [ ] Si se va a publicar en Chrome Web Store: cuenta de Google y pago único de
      US$5 del developer dashboard (definir si será pública, no listada o solo
      para el cliente).

### Fase 1 — Backend: token y endpoint de importación

Objetivo: que la extensión pueda enviar XML al sistema de forma segura.

1. **Modelo Prisma nuevo** (con migración):
   - `TokenExtension`: `id`, `empresaId`, `usuarioId`, `nombre`,
     `tokenHash`, `activo`, `ultimoUso`, `createdAt`.
   - El token se muestra una sola vez en la UI; se guarda solo su hash.
   - Alternativa inicial más simple: token por empresa+usuario guardado en
     `Empresa`/variables, pero preferible el modelo revocable.
2. **UI para generar token:**
   - En `/empresa/{id}/comprobantes-sri` o `/firma-electronica`, sección
     «Extensión de navegador»: botón **Generar token**, copiar y revocar.
   - Solo `CONTADOR` de la empresa.
3. **Endpoint API** (Next.js route handler), por ejemplo:
   - `POST /api/extension/sri/comprobantes`
   - Header: `Authorization: Bearer <token>`.
   - Body JSON: `{ comprobantes: [{ nombre, xml }] }` o multipart.
   - Validar token activo → `empresaId`/usuario; validar tamaño/límite de
     archivos; parsear cada XML con `parsearXmlSri`; guardar con
     `guardarComprobantesSri` (misma deduplicación y errores por RUC).
   - Respuesta: `{ ok, importados, omitidos, errores: [] }`.
   - Agregar `GET /api/extension/ping` para que la extensión pruebe conexión.
   - Configurar CORS/OPTIONS si el service worker de la extensión lo requiere
     (con token Bearer, sin cookies, restringir origen y headers necesarios).
4. **Seguridad:**
   - No registrar el token completo ni claves del SRI en logs.
   - Token revocable, idealmente con expiración o regeneración.
   - Validar siempre pertenencia a la empresa y RUC del comprobante.
   - La extensión no debe enviar datos a terceros; solo a la URL configurada
     por el usuario (EasyContab).

### Fase 2 — Extensión: descarga de recibidos del SRI

1. **Popup (`popup.html/js`):**
   - Configuración: URL de EasyContab (por defecto producción) y token.
   - Botón **Probar conexión**.
   - Botón **Abrir SRI → Comprobantes recibidos** (abre la pantalla del SRI).
   - Selector de **rango de fechas**: **Desde** y **Hasta** (`dd/mm/aaaa`), con
     atajos «Mes actual», «Mes anterior» y «Este año», más el tipo de
     comprobante (Factura; opcional otros tipos). El rango se recorre completo
     aunque abarque varios meses (ver «Recorrido por rango» abajo).
   - Botón **Traer recibidos** y estado/avance; botón **Detener**.
2. **Content script (`content.js`, solo en páginas del portal SRI):**
   - Identificar la pantalla de **Comprobantes electrónicos recibidos**.
   - Llenar `frmPrincipal:ano`, `frmPrincipal:mes`, `frmPrincipal:dia` y
     `frmPrincipal:cmbTipoComprobante`.
   - Pulsar `frmPrincipal:btnBuscar` (para recibidos el botón ejecuta
     reCAPTCHA Enterprise invisible; si aparece desafío, esperar a que el
     usuario lo resuelva en la página; no intentar saltarlo).
   - Esperar respuesta: tabla `frmPrincipal:tablaCompRecibidos_data` o mensaje
     «No existen datos para los parámetros ingresados».
   - Recorrer todas las páginas con `.ui-paginator-next` (verificar que el
     paginador cambió; en recibidos son 50 filas por página).
   - Por cada fila, extraer: RUC/razón social emisor, tipo y serie, clave de
     acceso, fecha de emisión, base/IVA/total; y el enlace XML
     (`...:lnkXml`) y RIDE (`...:lnkPdf`).
   - Descargar el XML con `fetch` a la misma URL del formulario, enviando los
     campos de `frmPrincipal` + `lnkXml=lnkXml` (así lo hace el portal para
     recibidos; no reemplazar la página con un submit normal).
   - Validar que el XML descargado contenga la clave pedida; si la sesión
     expiró (redirección a login), pausar y avisar al usuario.
   - Opcional: descargar el reporte TXT (`frmPrincipal:lnkTxtlistado`) y/o PDF
     RIDE.
   - Enviar los XML por lotes al `background.js` / endpoint de EasyContab;
     guardar historial de claves ya procesadas en `chrome.storage.local` para
     no repetir.
3. **Comunicación popup ↔ content ↔ background:**
   - `chrome.tabs.sendMessage` / `chrome.runtime.sendMessage` con mensajes
     claros: `configurar`, `iniciar`, `detener`, `estado`, `enviarXmls`.
   - El content script hace la descarga (tiene la sesión y el DOM del SRI);
     el service worker hace el POST a EasyContab.
4. **Recorrido por rango (confirmado 31-12-2026):**
   - El usuario elige **Desde** y **Hasta** en el popup; la extensión arma la
     lista de consultas que entiende el portal del SRI (año, mes y día):
     - Si el rango cubre un **mes completo** (día 1 al último día del mes), se
       hace una sola consulta con `día = 0` («todo el mes»).
     - Si el rango es **parcial** dentro de un mes, se consulta día por día
       dentro del rango.
     - El recorrido va del mes más antiguo al más reciente y respeta el orden
       de fechas.
   - Para cada consulta se recorre **todas las páginas** de resultados
     (`.ui-paginator-next`, 50 filas por página) hasta agotar la tabla.
   - Se filtra cada fila por `fechaEmisión` dentro de Desde–Hasta para evitar
     incluir comprobantes fuera del rango.
   - Se mantiene un set de **claves de acceso ya procesadas** (en memoria y en
     `chrome.storage.local`) para no descargar ni enviar dos veces el mismo XML,
     incluso si se repite el rango o se reanuda.
   - **Progreso visible** en el popup: consulta actual (p. ej. «12/2026 · día
     5 · página 2/3»), XML descargados, importados y omitidos. Botón
     **Detener** disponible en todo momento.
   - **Reanudación:** si se detiene o se vence la sesión, se guarda el último
     punto completado en `chrome.storage.local` y se puede continuar el rango
     sin volver a empezar desde cero.
   - Los días o meses **sin comprobantes** se registran como «sin datos» y el
     recorrido continúa automáticamente.
   - Pausa entre consultas/páginas/descargas para no saturar el portal; si el
     SRI muestra captcha, se pausa y espera a que el usuario lo resuelva.
   - Límite configurable de comprobantes por ejecución (por defecto 300) con
     aviso para continuar en una siguiente pasada.
5. **Manejo de errores y límites:**
   - Pausa pequeña entre páginas/descargas para no saturar el portal.
   - Reintentos cortos por XML; si falla uno, continuar y reportar al final.
   - Máximo de comprobantes por ejecución (p. ej. 300) y aviso de avance.
   - No usar el botón «Descargar reporte» como único mecanismo: el XML es
     necesario para guardar el comprobante en la bandeja.

### Fase 3 — Pruebas en la PC del trabajo

- [ ] Cargar la extensión en `chrome://extensions` → Modo desarrollador →
      **Cargar descomprimida** → carpeta `extension/`.
- [ ] Generar token en EasyContab producción y configurarlo en el popup.
- [ ] Probar **Probar conexión**.
- [ ] Con una cuenta SRI real con facturas recibidas:
  - [ ] Un día con una factura.
  - [ ] Un mes completo con varias páginas.
  - [ ] Un período sin datos («No existen datos»).
  - [ ] Captcha que pida desafío (resolver y verificar que continúa).
  - [ ] Sesión vencida: volver a iniciar sesión y reintentar.
  - [ ] Factura duplicada: debe omitirse.
  - [ ] XML de empresa equivocada: debe rechazarse con mensaje claro.
- [ ] Verificar en la bandeja **Comprobantes SRI → Recibidos** que aparecen los
      comprobantes, se pueden procesar y contabilizar.
- [ ] Probar en local (`localhost:3055` o túnel) antes de producción si se
      modifica backend; luego desplegar con `./deploy-compartido.sh`.

### Fase 4 — Empaquetado y publicación

1. Crear íconos `16`, `48`, `128` y capturas de pantalla (1280×800) del popup y
   de la importación.
2. Crear ZIP con el contenido de `extension/` (el `manifest.json` en la raíz).
3. En **Chrome Web Store Developer Dashboard**:
   - Nuevo elemento → subir ZIP.
   - Nombre, descripción en español, categoría (Productividad / Herramientas).
   - Política de privacidad: indicar que no se recolecta la clave del SRI, que
     la sesión se usa localmente y que los XML se envían solo a la URL de
     EasyContab configurada por el usuario.
   - Justificar permisos: acceso a `srienlinea.sri.gob.ec` para consultar y
     descargar con la sesión del usuario; acceso a EasyContab para enviar los
     XML; `storage` para configuración/historial local.
   - Enviar a revisión (puede tardar días; corregir si hay observaciones).
4. Opcional: publicar también en **Edge Add-ons** o dejar en privado/no
   listado para el cliente.

---

## Archivos y rutas de referencia

- Backend de comprobantes: `app/actions/comprobantes-sri.ts`,
  `lib/comprobantes-sri-importar.ts`, `lib/sri-xml.ts`.
- Descarga automática de emitidos: `lib/sri-en-linea.ts`,
  `lib/sri-emitidos.ts`, `app/actions/sri-emitidos.ts`.
- UI SRI: `components/sincronizar-sri.tsx`,
  `components/importar-comprobantes-sri.tsx`,
  `app/(app)/empresa/[empresa]/comprobantes-sri/page.tsx`.
- Plan general de mejoras: `docs/mejoras-futuras.md`.
- Producción: `https://contable.labsproductivity.com`.

## Decisiones abiertas para mañana

- ¿La extensión será pública en Chrome Web Store o solo para uso interno del
  cliente (no listada)?
- ¿Alcance inicial solo **recibidos** o también **emitidos** desde la
  extensión?
- ¿Se descarga también el **PDF/RIDE** además del XML?
- ¿Token de extensión por empresa, por usuario o compartido por empresa?
- ¿Se necesita botón de “Traer por clave de acceso” en la web como respaldo?
