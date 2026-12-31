# Extensión EasyContab SRI — Recibidos

Extensión de **Chrome / Edge (Manifest V3)** para traer los comprobantes
electrónicos **recibidos** del SRI a EasyContab por rango de fechas.

## Qué hace

- Se ejecuta en una pestaña real de `https://srienlinea.sri.gob.ec/` usando la
  sesión que el usuario ya inició en el portal.
- No pide, lee, guarda ni envía el usuario ni la clave del SRI.
- En el popup se eligen **Desde**, **Hasta**, el tipo de comprobante y el límite
  por ejecución.
- Recorre el rango por meses/días (mes completo = una consulta; parcial = día
  por día), pagina todos los resultados, descarga cada **XML** y lo envía por
  lotes al endpoint de EasyContab con un **token de extensión**.
- Si el SRI muestra un captcha, se pausa y espera a que el usuario lo resuelva.
- Guarda el avance y las claves ya procesadas para poder **Detener** y
  **Reanudar** sin duplicar comprobantes.

## Instalación (modo desarrollador)

1. En EasyContab entra a **Comprobantes SRI** (empresa con plan Contabilidad,
   usuario contador).
2. En **Extensión de navegador · Recibidos del SRI**, copia la URL de
   EasyContab y genera un **token** (se muestra una sola vez).
3. En Chrome/Edge abre `chrome://extensions` (o `edge://extensions`), activa
   **Modo de desarrollador** y pulsa **Cargar descomprimida**.
4. Selecciona la carpeta `extension/` de este repositorio.
5. Abre el popup de la extensión, pega la URL y el token, y pulsa
   **Probar conexión**.

## Uso

1. Pulsa **Abrir SRI → Comprobantes recibidos** e inicia sesión en el SRI.
   Debe quedar abierta la pantalla **Comprobantes electrónicos recibidos**.
2. En la extensión elige **Desde**, **Hasta**, tipo de comprobante y límite.
3. Pulsa **Traer recibidos**.
4. Si aparece un captcha, resuélvelo en la página del SRI.
5. Al terminar, revisa **Comprobantes SRI → Recibidos** en EasyContab.
6. Si se detiene o se vence la sesión, vuelve a iniciar sesión en el SRI y
   pulsa **Reanudar**.

## Permisos

- `storage`: guardar URL, token, rango, avance y claves procesadas.
- `tabs` / `scripting`: ubicar la pestaña del SRI y comunicarse con el content
  script.
- `host_permissions`:
  - `https://srienlinea.sri.gob.ec/*`: consultar y descargar con la sesión del
    usuario.
  - `https://contable.labsproductivity.com/*`: enviar los XML a EasyContab.
  - `http://localhost/*` y `http://127.0.0.1/*`: pruebas locales.

## Privacidad

La extensión no recolecta credenciales del SRI ni envía datos a terceros. Solo
transmite los XML descargados a la URL de EasyContab configurada por el usuario,
autenticándose con el token de extensión generado en EasyContab.

## Archivos

```text
extension/
├── manifest.json     # Manifest V3
├── background.js     # service worker: ping y envío de lotes XML
├── content.js        # recorrido por rango, paginación y descarga de XML
├── popup.html        # interfaz
├── popup.js
├── popup.css
└── icons/            # 16, 48 y 128 px
```
