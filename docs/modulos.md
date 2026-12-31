# Catálogo de módulos

Este documento explica **para qué sirve cada módulo** del sistema, qué
funcionalidad equivalente ofrece **Contafácil** (referencia que seguimos) y
**cuál es el estado actual** en este repo.

Leyenda de estados:

- ✅ **Funcional** — implementado de punta a punta (fase 1).
- 🚧 **Cascarón** — ruta, permisos y página «Módulo en construcción»
  (`[...seccion]/page.tsx`); falta la lógica de negocio.
- 🔒 **Solo contador** — el rol `CLIENTE` recibe 404.

> El menú y los slugs provienen de `lib/menu.ts`, que replica la navegación de
> Contafácil. Los nombres de ruta son relativos a `/empresa/{empresaId}/`.

---

## Resumen

| Grupo | Items | Estado |
|---|---|---|
| Dashboard | 1 | ✅ |
| Facturación electrónica (SaaS Facturador) | 1 | 🚧 MVP: emisión de facturas SRI, RIDE/XML y configuración; planes Facturador/Contabilidad |
| Administración 🔒 | 3 | ✅ (Parámetros, Empresas con alta desde UI, Usuarios) |
| Ventas | 3 | ✅ Ventas (con asiento y «Ver») y Clientes · 🚧 Anulados |
| Compras | 2 | ✅ (con asiento y «Ver») |
| Gastos | 1 | ✅ (con asiento y «Ver») |
| Contabilidad 🔒 | 8 | ✅ 5 (Plan de cuentas, Centros de costo, Libro diario, Generar diarios, Retenciones) · 🚧 3 |
| Declaraciones SRI 🔒 | 1 | ✅ Fase 1: Formulario 104 (IVA) · 🚧 103, DIMM y envío automático |
| Nómina 🔒 | 8 | 🚧 |
| Firmador PDF 🔒 | 2 | 🚧 |
| Firma electrónica 🔒 | 1 | ✅ Certificado `.p12` cifrado + carga XML/CSV del SRI |
| Informes | 8 | ✅ 2 (Retención ventas, Retención compras) · 🚧 6 |
| Soporte | 1 | 🚧 |
| Comprobantes SRI (R4) | 1 | ✅ Bandeja, importación XML/CSV y flujo Recibido → Procesado → Contabilizado |
| Transversales (login, empresas, auth) | — | ✅ |

---

## 1. Dashboard

| | |
|---|---|
| **Ruta** | `/empresa/{id}/dashboard` |
| **Rol** | Contador y cliente (lectura) |
| **Estado** | ✅ Funcional |
| **Código** | `app/(app)/empresa/[empresa]/dashboard/page.tsx`, `lib/dashboard.ts`, `lib/sri.ts` |

**Para qué sirve (Contafácil):** es la pantalla de entrada del contador. Muestra
de un vistazo la salud del mes: cuánto vendió y compró la empresa, el IVA neto
del periodo, las retenciones, la evolución de 12 meses y el calendario de
vencimiento de obligaciones del SRI.

**Qué hay implementado:**

- KPIs del mes: ventas (neto, IVA, variación vs mes anterior), compras, IVA
  neto (crédito a favor vs por pagar) y retenciones (renta + IVA).
- Gráfico de 12 meses comparando año actual vs año anterior (ventas y compras).
- Tarjeta de vencimiento SRI calculado por el **9.º dígito del RUC**
  (`1-2→10, 3-4→12, 5-6→14, 7-8→16, 9-0→18`; vence el mes siguiente al
  declarado) para los formularios 103, 104 y ATS.
- Cierre del mes anterior: ventas/compras pendientes de contabilizar y
  **asientos mayorizados** real: documentos contabilizados del mes anterior que
  aún no tienen asiento (`contarDocumentosSinAsientoEnRango`).
- Últimos 8 movimientos (ventas y compras).
- Accesos rápidos «Nueva venta» / «Nueva compra» solo para contador.

**Pendiente:**

- KPIs de gastos y utilidad cuando existan los informes de balances.
- El aviso «Cierre de …» usa la abreviatura del mes (p. ej. «Nov 2026»).

---

## 2. Administración 🔒 (3 de 3 funcionales)

**Para qué sirve:** configuración de la firma contable: datos de cada empresa,
usuarios con acceso y sus roles.

### 2.1 Parámetros (`parametros-empresa`) 🔒 ✅

| | |
|---|---|
| **Ruta** | `/empresa/{id}/parametros-empresa` |
| **Rol** | Solo contador 🔒 (el rol `CLIENTE` recibe 404) |
| **Estado** | ✅ Funcional (22-12-2026) — Fase 1.1 |
| **Código** | `app/(app)/empresa/[empresa]/parametros-empresa/page.tsx`, `components/parametros-empresa.tsx`, `app/actions/empresa.ts` |

- **Modelo ampliado** (migración `20261222234630_parametros_usuarios`):
  `Empresa.obligadoContabilidad`, `Empresa.contribuyenteEspecial`,
  `Empresa.agenteRetencion` (booleanos, además de los campos existentes RUC,
  razón social, nombre comercial, régimen `GENERAL`/`RIMPE`, dirección,
  teléfono, correo, logoUrl).
- **Implementado:** formulario controlado con secciones **Datos generales**
  (RUC bloqueado, régimen, razón social, nombre comercial), **Contacto y logo**
  (correo validado, teléfono, dirección, URL del logo http/https) y **Datos
  tributarios** (obligado a llevar contabilidad, contribuyente especial, agente
  de retención). Guarda con Zod + `requireEmpresa` (solo contador), revalida
  layout y `/empresas`, y muestra errores/éxito con `role="alert"` /
  `role="status"`; al ser campos controlados conserva lo escrito si hay error.
- **Resumen de configuración** en la misma página: plantilla del plan de
  cuentas y número de cuentas base/propias, cuentas por defecto configuradas
  (de 14), tipos de retención activos, comprobantes SRI en bandeja y centros de
  costo, con enlaces a cada módulo. Las cuentas por defecto siguen
  configurándose en Contabilidad → Plan de cuentas → «Cuentas por defecto».

### 2.2 Empresas (`/empresas`) ✅

- **Para qué sirve:** selector de las empresas que administra o consulta el
  usuario y alta de empresas nuevas.
- **Implementado:** `app/(app)/empresas/page.tsx` + `components/nueva-empresa.tsx`
  + `crearEmpresaAction` (`app/actions/empresa.ts`): botón **«Nueva empresa»**
  (visible para usuarios con alguna membresía `CONTADOR` o usuarios nuevos sin
  membresías; un `CLIENTE` no lo ve) que abre un modal con RUC (13 dígitos,
  único), razón social, nombre comercial, régimen y **plantilla de plan de
  cuentas** (Simplificado 81 / SCVS completo 445). En una transacción crea la
  empresa, provisiona su plan de cuentas, 13 cuentas por defecto, 9 tipos de
  retención base y la membresía `CONTADOR` del usuario; redirige al dashboard
  de la empresa nueva. Errores claros (RUC duplicado, formato). Las tarjetas
  muestran rol, régimen y plantilla del plan; los datos se editan en
  Parámetros de cada empresa.
  - **Autocompletado desde el SRI:** al completar el RUC (13 dígitos) el modal
    consulta `consultarSriParaEmpresaAction` (`app/actions/sri.ts`, con sesión
    activa y permiso de creación de empresas, sin empresa previa) y llena
    razón social, nombre comercial (si el SRI lo trae), régimen (`RIMPE` si
    corresponde; si no, general) y guarda además dirección, obligado a llevar
    contabilidad, contribuyente especial y agente de retención de la ficha del
    SRI. Muestra el panel desplegable «Datos cargados del SRI» (cerrado por
    defecto, con botón «Consultar SRI» para reintentar); si el RUC no existe o
    el SRI falla, permite completar manualmente sin bloquear el alta.
  - **Cuenta nueva / inicio desde cero:** si el usuario aún no tiene empresas,
    `/empresas` muestra «Empieza desde cero» con el botón **«Crear mi primera
    empresa»** (el modal se abre solo con `?nueva=1`, al venir del registro).
    La empresa nueva queda **sin movimientos** (0 ventas, compras, gastos,
    clientes, proveedores, comprobantes SRI y asientos); solo se provisionan
    los catálogos base (plan de cuentas, 13 cuentas por defecto y tipos de
    retención). Desde `/empresas` se pueden agregar más empresas con **Nueva
    empresa**.
  - **Registro público** (`/registro`): enlace «Crear cuenta» desde el login;
    crea el usuario con bcrypt (mínimo 8 caracteres), valida correo e
    identificación únicos, inicia sesión y redirige a `/empresas?nueva=1`
    (cuenta vacía, sin empresas ni movimientos demo) para crear la primera
    empresa.
- **CLI equivalente:** `prisma/crear-usuario.ts` (para producción) con
  `--plan SIMPLIFICADO|COMPLETO_SCVS`.

### 2.3 Usuarios (`usuarios`) 🔒 ✅

| | |
|---|---|
| **Ruta** | `/empresa/{id}/usuarios` |
| **Rol** | Solo contador 🔒 (el rol `CLIENTE` recibe 404) |
| **Estado** | ✅ Funcional (22-12-2026) — Fase 1.2 |
| **Código** | `app/(app)/empresa/[empresa]/usuarios/page.tsx`, `components/usuarios-empresa.tsx`, `app/actions/usuarios.ts` |

- **Modelo:** `Membresia.activo` (boolean, default true; migración
  `20261222234630_parametros_usuarios`). `getUsuarioActual` y el login solo
  consideran membresías activas, así que desactivar el acceso a una empresa no
  afecta las otras empresas del usuario.
- **Implementado:**
  - Listado con resumen (usuarios, contadores, clientes, accesos activos),
    nombre (badge «Tú» para el usuario actual, «Cuenta desactivada» si
    `Usuario.activo = false`), correo, identificación, rol, acceso y acciones.
  - **Invitar usuario** (modal): nombre, identificación, correo, clave y rol
    (`CLIENTE` solo lectura / `CONTADOR`). Si el correo no existe crea el
    usuario con clave bcrypt (mínimo 8) y la membresía; si el correo **ya
    existe** solo vincula una nueva membresía (no modifica su nombre, clave ni
    otros accesos, evitando cambios de contraseña entre empresas). Valida
    correo/identificación duplicados, usuario ya vinculado, clave corta y
    cuenta existente desactivada. Mensajes de éxito/error.
  - **Cambiar rol** con selector en la fila (deshabilitado en la propia fila);
    no permite cambiar el propio rol ni degradar al único contador activo.
  - **Activar/desactivar acceso** a la empresa (botón Power; no en la propia
    fila; no permite desactivar al único contador activo).
  - **Quitar de la empresa** (botón eliminar con confirmación): borra solo la
    membresía (no el usuario ni sus otras empresas); no permite quitarse a sí
    mismo ni al único contador activo.

**Pendiente (extras):** invitación por correo electrónico, recuperación de
contraseña, historial de accesos/auditoría y edición de datos del usuario desde
la empresa (hoy el alta de usuarios existentes se vincula por correo).

---

## 3. Ventas

**Para qué sirve:** registrar los comprobantes de venta emitidos por la empresa
y alimentar el IVA ventas, las retenciones y (a futuro) el asiento contable y
el ATS.

### 3.1 Ventas (`ventas`) ✅

- **Ruta:** `/empresa/{id}/ventas` y `/empresa/{id}/ventas/crear`
- **Código:** `app/(app)/empresa/[empresa]/ventas/*`, `app/actions/ventas.ts`, `components/form-venta.tsx`, `components/acciones-documento.tsx`
- **Implementado:**
  - Listado con búsqueda por comprobante o cliente, filtro por estado
    (`PENDIENTE`, `CONTABILIZADA`, `ANULADA`), totales (documentos, subtotal,
    IVA, total) y últimos 100 documentos.
  - Alta con: cliente (o consumidor final), número de comprobante, tipo
    (`FACTURA`, `NOTA_VENTA`, `NOTA_CREDITO`, `NOTA_DEBITO`), **tipo de ingreso**
    (`BIENES` → cuenta 4101 / `SERVICIOS` → cuenta 4102), **forma de pago**
    (`CREDITO` → clientes, `CAJA`, `BANCO`), fecha, subtotal, IVA 15 % automático
    y editable, **tipo de retención de renta (base subtotal) y de IVA (base
    IVA)** con cálculo automático `base × porcentaje` y monto editable,
    estado inicial y observación. Valida duplicados por comprobante y que el
    cliente pertenezca a la empresa; el servidor revalida que el tipo de
    retención sea de la empresa, del impuesto correcto, esté activo y vigente
    a la fecha, y guarda el tipo y el porcentaje aplicado (`retRentaTipoId`,
    `retRentaPct`, `retIvaTipoId`, `retIvaPct`) como foto histórica.
  - **Contabilización real:** al crear la venta como `CONTABILIZADA` o al pulsar
    «Contabilizar» se genera su asiento en la misma transacción (generador de
    diarios: Debe Clientes/Caja/Banco por el neto + retenciones recibidas;
    Haber Ventas de bienes/servicios + IVA ventas; las notas de crédito
    invierten debe y haber). Si la configuración de cuentas falla, la acción
    devuelve un error claro (toast), hace rollback y sugiere guardar como
    Pendiente. Al volver a Pendiente o eliminar la venta se elimina su asiento.
  - **Icono «Ver» (R3):** en todas las filas, resaltado en Contabilizada; abre
    la ventana de solo lectura con el comprobante, montos, retenciones y el
    asiento contable real (con badge «Cuadra»). Para el cliente la última
    columna se llama «Ver» y no muestra acciones de escritura.
  - Acciones (solo contador): contabilizar / volver a pendiente y eliminar, con
    toast de error si la contabilización no procede.
  - Cliente: solo lectura, sin botones de acción.
- **Pendiente (Contafácil):**
  - Edición de ventas, paginación real, exportación a Excel/PDF, RIDE.
  - Sustento de retención: registrar el comprobante de retención que emite el
    cliente (hoy se guardan tipo, porcentaje y valores `retRenta`/`retIva`, y
    el reporte de Retención ventas los consolida).
  - Secuenciales automáticos por tipo de comprobante (hoy es texto libre).
  - Anulación con motivo (hoy solo cambio de estado a `ANULADA` desde el flujo
    de contabilización; ver §3.3).

### 3.2 Clientes (`clientes`) 🔒 ✅

- **Para qué sirve:** catálogo de clientes con tipo y número de identificación,
  razón social, correo, teléfono y dirección.
- **Implementado:** listado + alta (solo contador) con validación de
  identificación duplicada por empresa. Tipos: `RUC`, `CEDULA`, `PASAPORTE`,
  `CONSUMIDOR_FINAL`.
- **Autocompletado desde el SRI:** al completar un RUC (13 dígitos) o una
  cédula (10 dígitos) el formulario consulta la ficha pública del contribuyente
  desde el servidor (`app/actions/sri.ts`, `lib/sri-consulta.ts`,
  `components/consulta-sri.tsx`) y completa razón social y dirección (la
  cédula se consulta como RUC `…001`). Muestra estado, régimen, obligado a
  llevar contabilidad, agente de retención y actividad en un panel desplegable
  («Datos cargados del SRI», cerrado por defecto); permite reintentar con
  «Consultar SRI» y corregir manualmente si el SRI no responde o no encuentra
  el número. `PASAPORTE` no consulta.
- **Pendiente:** edición, eliminación lógica, búsqueda/filtros, importación
  desde Excel, datos adicionales para facturación electrónica.

### 3.3 Anulados (`documentos-anulados`) 🔒 🚧

- **Para qué sirve:** en Contafácil es el listado de comprobantes anulados con
  su motivo/justificación y su reflejo en el ATS.
- **Hoy:** el enum `EstadoDocumento` ya tiene `ANULADA` y el filtro de ventas
  permite verlo, pero no existe la acción «Anular» con motivo ni la pantalla.
- **Pendiente:** acción anular (con justificación y fecha), listado propio,
  bloqueo de contabilización de anulados.

---

## 4. Compras

**Para qué sirve:** registrar las facturas y comprobantes recibidos de
proveedores, con su sustento tributario y deducibilidad, para el crédito de
IVA, retenciones y (a futuro) asientos y ATS.

### 4.1 Compras (`compras`) ✅

- **Ruta:** `/empresa/{id}/compras` y `/empresa/{id}/compras/crear`
- **Código:** `app/(app)/empresa/[empresa]/compras/*`, `app/actions/compras.ts`, `components/form-compra.tsx`
- **Implementado:**
  - Listado con filtros (texto/estado), totales y últimos 100 documentos.
  - Alta con: proveedor, número de comprobante, tipo (`FACTURA`,
    `NOTA_VENTA`, `LIQUIDACION_COMPRA`, `OTRO`), **sustento tributario** como
    lista desplegable con las 14 opciones del catálogo SRI (`lib/datos-tributarios.ts`),
    fecha, subtotal, IVA 15 % editable, **tipo de retención de renta (base subtotal)
    y de IVA (base IVA)** con cálculo automático `base × porcentaje` y monto
    editable, **forma de pago** (`CREDITO` → proveedores, `CAJA`, `BANCO`),
    deducible, estado y observación. Valida duplicados y proveedor de la
    empresa; el servidor valida el tipo de retención (empresa, impuesto,
    activo, vigente) y guarda tipo y porcentaje aplicado (`retRentaTipoId`,
    `retRentaPct`, `retIvaTipoId`, `retIvaPct`).
  - **Contabilización real:** al crear la compra como `CONTABILIZADA` o al
    pulsar «Contabilizar» se genera su asiento en la misma transacción: Debe
    Inventario (subtotal; si no es deducible, el IVA se suma al inventario) +
    IVA compras si es deducible; Haber Proveedores/Caja/Banco por el neto a
    pagar + retenciones emitidas. Si falla la configuración, error claro con
    rollback. Al volver a Pendiente o eliminar se elimina su asiento.
  - **Icono «Ver» (R3):** ventana de solo lectura con el comprobante, montos,
    retenciones y su asiento contable (badge «Cuadra»); el cliente lo ve sin
    acciones de escritura.
  - Acciones (solo contador): contabilizar / volver a pendiente y eliminar, con
    toast de error si no procede.
- **Pendiente (Contafácil):**
  - Edición, paginación, exportación, **comprobante de retención emitido** al
    proveedor (los porcentajes configurables y el reporte de retención de
    compras ya están implementados en R2), importación de compras desde
    Excel/XML del SRI.
  - ATS: clasificación por tipo de sustento y forma de pago.

### 4.2 Proveedores (`proveedores`) 🔒 ✅

- **Para qué sirve:** catálogo editable de proveedores con identificación,
  contacto, **sustento tributario**, **datos tributarios** (tipo de
  contribuyente, retención en la fuente y retención de IVA) y si es
  **deducible**.
- **Ruta:** `/empresa/{id}/proveedores`
- **Código:** `app/(app)/empresa/[empresa]/proveedores/page.tsx`,
  `components/proveedores.tsx`, `app/actions/catalogos.ts`,
  `app/actions/sri.ts`, `lib/sri-consulta.ts`, `components/consulta-sri.tsx`,
  `lib/datos-tributarios.ts`
- **Implementado:**
  - Listado con identificación, razón social/contacto, sustento, datos
    tributarios, deducible y contador de compras.
  - **Alta y edición** con modal (`campos` compartidos): razón social,
    identificación, contacto, dirección, tipo de contribuyente, retención en
    la fuente y retención de IVA (desplegables del catálogo de retenciones de
    la empresa) y sustento tributario (desplegable de 14 opciones del SRI).
    Valida identificación duplicada, pertenencia de casilleros y compatibilidad
    de impuesto.
  - **Autocompletado desde el SRI** en alta y edición (también en Clientes):
    al completar RUC o cédula consulta desde el servidor los endpoints públicos
    del SRI (sin token ni CORS) y completa razón social, dirección de la
    matriz y tipo de contribuyente mapeado al catálogo interno (`RIMPE` tiene
    prioridad sobre `PERSONA NATURAL`/`SOCIEDAD`). Panel informativo desplegable
    («Datos cargados del SRI», cerrado por defecto y con la actividad completa
    al abrirlo) con estado, régimen, obligado a llevar contabilidad, agente de
    retención, contribuyente especial y actividad; botón «Consultar SRI», cédula
    consultada como RUC `…001` y `PASAPORTE` sin consulta. Si el SRI no
    responde o no encuentra el número, conserva lo escrito y permite completar
    manualmente. La acción valida membresía, empresa y rol contador.
  - **Eliminar** con confirmación y guarda: no se elimina si tiene compras
    asociadas; se muestra el número de compras.
  - Modelo `Proveedor` ampliado con `tipoContribuyente`,
    `retencionFuenteId` y `retencionIvaId` (FK a `TipoRetencion`, `SetNull`);
    migración `20261224164033_proveedor_datos_tributarios` normaliza el
    sustento histórico al catálogo de 14 opciones.
- **Pendiente:** búsqueda/filtros, importación, y aplicar automáticamente las
  retenciones por defecto del proveedor en Compras (hoy los documentos eligen
  el casillero manualmente).

---

## 5. Gastos

| | |
|---|---|
| **Ruta** | `/empresa/{id}/gastos` |
| **Rol** | Contador (alta) y cliente (lectura) |
| **Estado** | ✅ Funcional (alcance básico) |
| **Código** | `app/(app)/empresa/[empresa]/gastos/page.tsx`, `app/actions/catalogos.ts` (`crearGastoAction`) |

**Para qué sirve (Contafácil):** registrar gastos operativos que no siempre
llegan como factura de proveedor (arriendos, servicios, suministros,
combustible…), clasificados por categoría y marcados como deducibles o no para
la declaración de renta.

**Implementado:** listado con totales (subtotal, IVA, total) y formulario
lateral de alta (solo contador) con concepto, categoría (Arrendamiento,
Servicios, Transporte, Suministros, Honorarios, Marketing, Otros), fecha,
**forma de pago** (`CAJA`/`BANCO`), subtotal, IVA 15 % automático y editable, y
deducible. El gasto se crea directamente como `CONTABILIZADA` y **genera su
asiento en la misma transacción**: Debe la cuenta SCVS de la categoría (el IVA
se suma al gasto si no es deducible; si es deducible va a IVA compras) y Haber
Caja/Banco. Si la configuración contable falla, el alta se rechaza con un error
claro y no se guarda nada. **Icono «Ver» (R3):** columna «Ver» que abre la
ventana de solo lectura con el comprobante, montos y su asiento contable real.

**Pendiente:** filtros por fecha/categoría, edición, eliminar, cambio de
estado, categorías configurables (hoy la categoría se mapea a una cuenta SCVS
fija en `lib/reglas-contables.ts`), y comprobantes de retención (R2).

---

## 6. Contabilidad 🔒 (5 de 8 items funcionales)

**Para qué sirve:** es el corazón del sistema. Convierte ventas, compras,
gastos y nómina en **asientos contables** y produce los libros y saldos que
alimentan balances, declaraciones e informes. Ya están funcionales el **Plan de
cuentas**, los **Centros de costo**, el **Libro diario/mayor** (con asiento
manual), **Generar diarios** (generador conectado a documentos) y
**Retenciones** (catálogo de porcentajes + reportes). Los otros 3 items siguen
en cascarón.

| Item | Slug | Estado | Para qué sirve (Contafácil) | Depende de |
|---|---|---|---|---|
| Retenciones | `contabilidad/retenciones` | ✅ | **Catálogo configurable de casilleros de retención** (casillero, descripción del casillero, impuesto, porcentaje, activo) con 32 casilleros base precargados (impuesto pendiente y porcentajes «Por definir» cuando el listado no tiene valor), cálculo automático en Ventas/Compras y **reportes de retención de ventas y compras**. Pendiente: comprobante de retención como documento y exportación. | Plan de cuentas, Compras/Ventas |
| Plan de cuentas | `contabilidad/cuentas-contables` | ✅ | Catálogo jerárquico de cuentas de la empresa **basado en el catálogo oficial completo de la SCVS** (requerimiento R1): código, nombre, tipo, naturaleza, sección, si es imputable y **configuración de cuentas por defecto**. Base de todo asiento y balance. | — |
| Centros de costo | `contabilidad/centros-costos` | ✅ | Dimensiones opcionales para imputar ingresos y gastos por área, sucursal o proyecto. | Plan de cuentas |
| Libro diario | `contabilidad/libros-diarios` | ✅ | Asientos contables (fecha, número, concepto, detalle debe/haber cuadrado, estado) y su mayorización; libro mayor por cuenta; asiento manual y anulación. | Plan de cuentas |
| Asiento de cierre | `contabilidad/asientos-cierre` | 🚧 | Cierre del ejercicio: cancelar cuentas de resultado contra utilidad/pérdida acumulada y dejar el patrimonio listo para el siguiente periodo. | Libro diario |
| Índices financieros | `contabilidad/indicadores-financieros` | 🚧 | Indicadores configurables (liquidez, endeudamiento, rentabilidad) calculados sobre los saldos. | Libro diario, Balances |
| Generar diarios | `contabilidad/generador-diarios` | ✅ | Generar automáticamente los asientos a partir de ventas, compras, gastos y nómina, usando las cuentas por defecto de `ParametroCuenta`. | Plan de cuentas |
| ATS | `contabilidad/anexo-transaccional` | 🚧 | Anexo Transaccional Simplificado en XML: compras, ventas, retenciones y anulados del periodo, listo para subir al SRI. | Ventas, Compras, Retenciones, Anulados |

**Orden recomendado de construcción:** Plan de cuentas ✅ → Centros de costo ✅
→ Libro diario ✅ → Generar diarios ✅ → Retenciones (R2) ✅ → ATS.

### 6.1 Plan de cuentas (`contabilidad/cuentas-contables`) ✅

| | |
|---|---|
| **Ruta** | `/empresa/{id}/contabilidad/cuentas-contables` |
| **Rol** | Solo contador 🔒 (el rol `CLIENTE` recibe 404) |
| **Estado** | ✅ Funcional (22-12-2026) — requerimiento R1; **plan simplificado por defecto desde el 22-12-2026 (sesión 7)** |
| **Código** | `app/(app)/empresa/[empresa]/contabilidad/cuentas-contables/page.tsx`, `components/plan-cuentas.tsx`, `components/plantilla-cuentas.tsx`, `app/actions/cuentas-contables.ts`, `lib/catalogo-scvs.ts`, `lib/plan-simplificado.ts`, `lib/cuentas.ts`, `lib/catalogo-cuentas.ts`, `prisma/provisionar-plan-cuentas.ts` |
| **Modelos** | `CuentaContable`, `ParametroCuenta`, campo `Empresa.planCuentas` (enum `PlanCuentasTipo` SIMPLIFICADO/COMPLETO_SCVS) — migraciones `20261222154627_plan_cuentas_scvs` y `20261222225706_plan_simplificado` |

**Para qué sirve (Contafácil):** es el catálogo de cuentas contables de la
empresa. Todo asiento, balance y declaración se construye sobre estas cuentas.
En Contafácil el contador administra el árbol de cuentas (crear/editar/eliminar
subcuentas, activar/inactivar) y define en parámetros las cuentas por defecto
que usan ventas, compras, IVA y retenciones.

**Qué hay implementado:**

- **Plantilla simplificada por defecto (81 cuentas base)** —
  `lib/plan-simplificado.ts`: selección curada de códigos reales del catálogo
  SCVS con sus ancestros (activo corriente/no corriente, pasivo, patrimonio,
  ingresos, costo y los principales gastos), más la cuenta base propia
  `510113 COSTO DE VENTAS` bajo `5101`. Incluye las 13 cuentas por defecto y
  las 7 cuentas de gasto que usa el generador de asientos. Cada empresa recibe
  su propia copia **editable**: puede renombrar cuentas base, desactivarlas,
  agregar subcuentas propias y eliminar solo las propias.
  - **Tarjeta de plantilla** (`components/plantilla-cuentas.tsx`): muestra si
    la empresa usa «Plan simplificado» o «Catálogo SCVS completo» y cuántas
    cuentas base tiene. En plan simplificado ofrece **«Cargar plan completo
    SCVS»** (`ampliarPlanCompletoAction` + `ampliarCatalogoScvs`): agrega solo
    las cuentas base del catálogo SCVS que faltan (las 445 completas) y cambia
    `Empresa.planCuentas` a `COMPLETO_SCVS`, conservando cuentas propias,
    nombres editados, estados y `ParametroCuenta` (la cuenta base extra 510113
    se conserva). También se puede crear una empresa nueva con
    `prisma/crear-usuario.ts --plan COMPLETO_SCVS` (por defecto
    `SIMPLIFICADO`).
- **Catálogo oficial SCVS completo (NIIF) — opcional** — 445 cuentas reales
  extraídas del PDF oficial de la Superintendencia de Compañías (se excluyeron
  10 filas de relleno `ELIMINADO`). Cada empresa recibe su propia copia
  editable (no se comparte entre empresas):
  - 33 cuentas raíz, hasta 5 niveles, códigos solo numéricos.
  - 259 cuentas de movimiento (imputables) y 186 de agrupación/informativas.
  - Secciones: situación financiera (169), resultado integral (177), flujo de
    efectivo (83) y cambios en el patrimonio (16).
  - Tipos: Activo, Pasivo, Patrimonio, Ingreso, Costo, Gasto, Resultado y
    Orden (estos dos últimos son informativos y nunca imputables).
- **Provisión automática:** al crear una empresa (`prisma/seed.ts`,
  `prisma/crear-usuario.ts` o el alta desde la UI cuando exista) se copia la
  plantilla de su `planCuentas` (simplificada por defecto: 81 cuentas; o SCVS
  completo con `--plan COMPLETO_SCVS`: 445) y se precargan 13 de las 14 cuentas
  por defecto (más los 9 tipos de retención base). `npm run db:plan-cuentas`
  completa empresas existentes de forma idempotente respetando su plantilla.
  La migración `plan_simplificado` marcó como `COMPLETO_SCVS` a las empresas
  existentes que ya tenían más de 100 cuentas cargadas.
- **Pestaña «Plan de cuentas»:**
  - Tarjetas de resumen (total, movimiento, agrupación, inactivas; la tarjeta
    «Cuentas del plan» indica «de la plantilla simplificada» o «del catálogo
    SCVS completo» según la plantilla).
  - Árbol expandible/contraíble con código indentado por nivel, nombre, badge
    «Propia» / «Por defecto», tipo + naturaleza, imputable y estado.
  - Búsqueda sin tildes por código o descripción y filtros por tipo, sección,
    estado e imputabilidad; al filtrar se muestran los ancestros necesarios.
  - Panel lateral para **crear subcuenta** (bajo una cuenta activa, con código
    sugerido automático y datos heredados) y **editar** (código bloqueado,
    nombre, imputable).
  - Activar/desactivar cuentas y eliminar cuentas propias con confirmación.
- **Pestaña «Cuentas por defecto» (14 usos):** clientes, proveedores, caja,
  bancos, ventas de bienes, ventas de servicios, IVA ventas, IVA compras,
  retención IVA/renta en ventas, retención IVA/renta en compras, inventario y
  costo de ventas. Selectores agrupados con cuentas elegibles (activas,
  imputables y del tipo correcto), sugerencia SCVS, botón «Usar sugerida»,
  aviso de asignaciones obsoletas y atajo «Crear subcuenta bajo 5101» para el
  costo de ventas (el catálogo no trae una cuenta única para ese uso).
- **Reglas de integridad:** las cuentas base no se eliminan (solo se
  desactivan); una subcuenta hereda tipo/naturaleza/sección y su código debe
  empezar con el del padre; al recibir la primera hija el padre pasa a
  agrupación; no se puede desactivar una cuenta con hijas activas o asignada
  por defecto, ni eliminar una cuenta con hijas o asignada, ni quitarle
  «imputable» si está asignada; no se puede activar una hija con padre
  inactivo. Todo se valida en servidor con Zod y `requireEmpresa`.

**Pendiente:**

- ~~El generador de asientos debe leer `ParametroCuenta` y rechazar cuentas
  inactivas o de agrupación al contabilizar~~ ✅ **Resuelto el 22-12-2026**:
  el generador (§6.4) consume `ParametroCuenta` y valida cada cuenta y centro
  de costo; probado con el lote demo y con una cuenta por defecto desactivada.
- Preguntas abiertas con L. Almeida: confirmó plan **simplificado editable**
  (implementado); falta confirmar si RIMPE usa el mismo simplificado, la
  exportación en formato Super y si «configurar cuentas» incluye más
  parámetros contables. Extras Contafácil no implementados: importar/exportar
  plan de cuentas (Excel), historial de cambios y códigos con puntos (aquí los
  códigos son numéricos).
- Verificación del plan simplificado: `plan-e2e.mjs` (32 ✓) sobre empresa demo
  (81 cuentas base, alta de subcuenta propia, ampliación a SCVS completo con
  447 cuentas totales = 446 base + 1 propia, conservación de parámetros) y CLI
  `--plan COMPLETO_SCVS` (445 cuentas, 13 parámetros, 9 retenciones). El
  generador de asientos funciona igual con ambas plantillas (e2e R4 116 ✓,
  R2 109 ✓, núcleo 135 ✓).
- Extras Contafácil no implementados: importar/exportar plan de cuentas
  (Excel), historial de cambios y cuentas con código con puntos (aquí los
  códigos SCVS son numéricos).

### 6.2 Centros de costo (`contabilidad/centros-costos`) ✅

| | |
|---|---|
| **Ruta** | `/empresa/{id}/contabilidad/centros-costos` |
| **Rol** | Solo contador 🔒 (el rol `CLIENTE` recibe 404) |
| **Estado** | ✅ Funcional (22-12-2026) |
| **Código** | `app/(app)/empresa/[empresa]/contabilidad/centros-costos/page.tsx`, `components/centros-costo.tsx`, `app/actions/centros-costos.ts` |
| **Modelo** | `CentroCosto` (`empresaId`, `codigo`, `nombre`, `activo`; único `[empresaId, codigo]`) — migración `20261222174849_nucleo_contable` |

**Para qué sirve (Contafácil):** áreas, sucursales o proyectos para imputar
movimientos contables y analizar resultados por centro.

**Qué hay implementado:**

- Listado con código, nombre, número de movimientos contables, estado y
  acciones; tarjetas de resumen (total y activos).
- Crear y editar en modal: código normalizado a mayúsculas (regex
  `^[A-Za-z0-9][A-Za-z0-9_-]*$`, máx. 20), único por empresa sin distinguir
  mayúsculas; nombre de 2 a 120 caracteres.
- Activar/desactivar y eliminar. **No se puede eliminar** un centro con
  movimientos contables (el mensaje indica cuántos y sugiere desactivarlo); sí
  se puede desactivar aunque tenga movimientos. Los centros inactivos no se
  pueden usar en asientos nuevos (ni manuales ni generados).
- Se referencia de forma opcional en cada línea del asiento
  (`AsientoDetalle.centroCostoId`, con `onDelete: SetNull`).

### 6.3 Libro diario y libro mayor (`contabilidad/libros-diarios`) ✅

| | |
|---|---|
| **Ruta** | `/empresa/{id}/contabilidad/libros-diarios` (`?vista=mayor`, `?q=`, `?estado=`, `?origen=`) y `/empresa/{id}/contabilidad/libros-diarios/nuevo` |
| **Rol** | Solo contador 🔒 |
| **Estado** | ✅ Funcional (22-12-2026) |
| **Código** | `app/(app)/empresa/[empresa]/contabilidad/libros-diarios/page.tsx`, `.../nuevo/page.tsx`, `components/libro-diario.tsx`, `components/form-asiento-manual.tsx`, `app/actions/asientos.ts` |
| **Modelos** | `Asiento` (`empresaId`, `numero` correlativo por empresa, `fecha`, `concepto`, `estado` CONTABILIZADO/ANULADO, `origen` MANUAL/VENTA/COMPRA/GASTO, `origenId?`; únicos `[empresaId, numero]` y `[empresaId, origen, origenId]`) y `AsientoDetalle` (`cuentaId`, `centroCostoId?`, `debe`, `haber`, `tercero?`, `documento?`) — migración `20261222174849_nucleo_contable` |

**Para qué sirve (Contafácil):** el libro diario registra todos los asientos
contables (fecha, número, concepto, líneas debe/haber que cuadran y estado) y
el libro mayor muestra los movimientos y el saldo acumulado por cuenta.

**Qué hay implementado:**

- **Libro diario:** pestaña con tarjetas (asientos, total debe/haber
  contabilizados, anulados), filtros por texto (número, concepto, tercero,
  documento, referencia), estado y origen; listado con fecha, número, concepto,
  origen, totales, estado y acción «Ver».
- **Detalle del asiento:** modal con líneas (cuenta, nombre, centro de costo,
  tercero, documento, debe, haber), totales, badge «Cuadra»/«No cuadra» y aviso
  según origen. Los asientos automáticos indican que se anulan revirtiendo el
  documento de origen; los manuales ofrecen «Anular asiento» (confirmación) y
  pasan a estado `ANULADO` sin borrarse.
- **Libro mayor:** pestaña con selector de cuenta (cuentas con movimientos
  contabilizados), movimientos ordenados por fecha y número, saldo acumulado
  según la naturaleza de la cuenta (deudora: debe − haber; acreedora: haber −
  debe), totales y saldo final etiquetado como deudor/acreedor. **Excluye los
  asientos anulados.**
- **Asiento manual** (`/nuevo`): formulario con fecha, concepto y líneas
  dinámicas (agregar/quitar; mínimo 2) con cuenta (solo activas e imputables,
  agrupadas por tipo), centro de costo (solo activos), tercero, documento,
  debe y haber. Escribir en una columna limpia la otra; totales, diferencia y
  badge «Partida doble / No cuadra» en vivo. El servidor valida fecha,
  concepto, líneas, partida doble, pertenencia/actividad/imputabilidad de
  cuentas y actividad de centros; `insertarAsiento` revalida como última
  barrera. Numeración automática por empresa y redirección al libro diario con
  aviso «Asiento 000NNN creado correctamente».
- **Numeración:** `formatearNumeroAsiento` (6 dígitos) para mostrar; el número
  se asigna en una transacción y un conflicto de correlativo devuelve un
  mensaje reintentable.

### 6.4 Generar diarios (`contabilidad/generador-diarios`) ✅

| | |
|---|---|
| **Ruta** | `/empresa/{id}/contabilidad/generador-diarios` |
| **Rol** | Solo contador 🔒 |
| **Estado** | ✅ Funcional (22-12-2026) — cierra los criterios de aceptación de R1 |
| **Código** | `app/(app)/empresa/[empresa]/contabilidad/generador-diarios/page.tsx`, `components/generador-diarios.tsx`, `lib/contabilidad/generador.ts`, `lib/reglas-contables.ts`, `app/actions/asientos.ts` (`generarPendientesAction`) |

**Para qué sirve (Contafácil):** traducir automáticamente ventas, compras y
gastos contabilizados a asientos contables usando las cuentas por defecto de
la empresa (`ParametroCuenta`) y las cuentas SCVS de gasto por categoría.

**Reglas del generador (`lib/contabilidad/generador.ts`):**

- **Venta:** Debe Clientes (crédito), Caja o Bancos según `formaPago`, por el
  **neto a cobrar** (total − retenciones) + Debe Retención de renta a clientes
  y Retención de IVA a clientes; Haber Ventas de bienes o servicios según
  `tipoIngreso` (subtotal) + Haber IVA ventas. Las **notas de crédito**
  invierten debe y haber.
- **Compra:** Debe Inventario (subtotal; si `deducible = false`, el IVA se suma
  al inventario en lugar de ir a IVA compras) + Debe IVA compras si es
  deducible; Haber Proveedores (crédito), Caja o Bancos según `formaPago`, por
  el neto a pagar + Haber Retención de renta a proveedores y Retención de IVA a
  proveedores. Las **notas de crédito de compra** (`tipoComprobante =
  NOTA_CREDITO`, creadas también desde Comprobantes SRI) invierten debe y haber
  como asiento de reverso.
- **Gasto:** Debe la cuenta SCVS de la categoría (`CUENTA_GASTO_POR_CATEGORIA`:
  Arrendamiento 520109, Servicios 520118, Transporte 520115, Suministros
  520128, Honorarios 520105, Marketing 520111, Otros 520128); si es deducible
  el IVA va a IVA compras, si no se suma al gasto; Haber Caja o Bancos por el
  total.
- **Validaciones:** `exigirUso` (cuenta configurada, activa, imputable y del
  tipo correcto), `exigirCuentaGasto` (existe, activa, imputable, tipo GASTO),
  `validarLineas` (≥2 líneas, una sola columna por línea, debe = haber) y
  `validarCuentasYCentros` dentro de `insertarAsiento` (cuenta de la empresa,
  activa, imputable; centro de la empresa y activo). Si una cuenta por defecto
  falta o es inválida, el error explica cuál es y cómo corregirla.
- **Idempotencia y reversión:** único `[empresaId, origen, origenId]`; un
  documento ya contabilizado no se duplica; `eliminarAsientosDeOrigen` borra el
  asiento cuando el documento vuelve a Pendiente/Anulado o se elimina.
- **Integración:** «Contabilizar» en Ventas y Compras y el alta de Gastos
  generan el asiento en la misma transacción; si falla, la acción hace rollback
  y devuelve un error claro con sugerencia de guardar como Pendiente.
- **Lote:** `generarPendientes` procesa todos los documentos contabilizados sin
  asiento en una transacción (timeout 120 s) y devuelve `{ generados, errores }`.

**Pantalla «Generar diarios»:**

- Tarjetas de revisión de configuración: 13 usos de cuentas por defecto y 7
  categorías de gasto, cada uno con estado «Lista» o «Revisar»; si hay
  problemas, banner con enlace a «Cuentas por defecto».
- 4 tarjetas: ventas, compras y gastos por generar + asientos contabilizados.
- Tabla de documentos contabilizados sin asiento (tipo, referencia, fecha,
  tercero/categoría, total) y botón «Generar N asiento(s)» (deshabilitado si no
  hay pendientes o si la configuración tiene problemas).
- Recuadro con las reglas de generación y enlaces a Libro diario, Nuevo asiento
  manual y Cuentas por defecto. Tras generar muestra el resultado (generados y
  errores si los hay) y el estado vacío cuando todo está contabilizado.

**Verificación:** `tsc`, `lint`, `build` y e2e Playwright: lote de 334 asientos
en la empresa 4 (154 ventas + 132 compras + 48 gastos; todos cuadran y tienen
≥2 líneas) y 318 en la empresa 3; contabilizar/revertir una venta pendiente;
rollback con cuenta inactiva; nota de crédito de servicios pagada por banco;
compra y gasto no deducibles; asiento manual descuadrado rechazado, creación,
anulación y exclusión del mayor; dashboard con «Asientos mayorizados» real;
cliente 404 en todos los módulos de contabilidad. Ver [`bitacora.md`](./bitacora.md).

### 6.5 Retenciones (`contabilidad/retenciones`) ✅ — R2

| | |
|---|---|
| **Ruta** | `/empresa/{id}/contabilidad/retenciones` (pestañas Catálogo de tipos / Retenciones en ventas / Retenciones en compras) |
| **Rol** | Solo contador 🔒 (el rol `CLIENTE` recibe 404); los informes de retención de su empresa sí son legibles para el cliente |
| **Estado** | ✅ Funcional (22-12-2026) — requerimiento R2 (catálogo + cálculo + reportes; falta el comprobante de retención como documento) |
| **Código** | `app/(app)/empresa/[empresa]/contabilidad/retenciones/page.tsx`, `components/tipos-retencion.tsx`, `components/reporte-retenciones.tsx`, `app/actions/retenciones.ts`, `lib/retenciones.ts`, `lib/catalogo-retenciones.ts`, `prisma/provisionar-retenciones.ts` |
| **Modelos** | `TipoRetencion` + enum `ImpuestoRetencion` y columnas `retRentaTipoId`/`retRentaPct`/`retIvaTipoId`/`retIvaPct` en `Venta` y `Compra` — migración `20261222213557_retenciones` |

**Para qué sirve (Contafácil):** administrar los porcentajes de retención de
renta e IVA que la empresa aplica a sus proveedores (compras) y que sus
clientes le aplican (ventas), y consultar cuánto se retuvo por tipo y periodo.

**Qué hay implementado:**

- **Catálogo base + CRUD:** 32 casilleros precargados por empresa desde el
  listado oficial (editables), con encabezados «Casillero» y «Descripción del
  casillero». El impuesto (`RENTA`/`IVA`) queda sin definir (`null`, celda
  vacía) hasta asignarlo y los casilleros sin porcentaje quedan en `null` y se
  muestran como «Por definir» (los `0.00 %` se guardan como `0`). El contador
  puede crear tipos propios (casillero único por empresa, se guarda en
  mayúsculas), editar descripción/impuesto/porcentaje, activar o
  desactivar y eliminar tipos propios sin uso. Los tipos base no se eliminan;
  un tipo usado en documentos no se elimina (se desactiva) y no se le puede
  cambiar el impuesto si ya tenía uno asignado. Validaciones: porcentaje
  `>= 0` y `<= 100` (o vacío). Al editar un
  porcentaje, los documentos ya registrados conservan su porcentaje aplicado
  (snapshot en `retRentaPct`/`retIvaPct`). La migración
  `20261224000233_casillero_retenciones` hizo `impuesto` y `porcentaje`
  opcionales y actualizó/provisionó el catálogo base en las empresas.
- **Integración con formularios:** `FormVenta` y `FormCompra` listan los tipos
  activos; al elegir uno sugieren `base × porcentaje` (renta sobre subtotal,
  IVA sobre el IVA) y recalculan al cambiar la base mientras el monto no se
  haya editado a mano; el monto puede editarse. El resumen muestra porcentaje,
  retención y neto a cobrar/pagar. El servidor valida pertenencia a la empresa,
  impuesto correcto y estado activo, y
  guarda el tipo y el porcentaje aplicado. La ventana «Ver» (R3) muestra el
  tipo y el porcentaje en la etiqueta de cada retención.
- **Reportes:** pestañas en Retenciones y páginas
  `informes/retenciones-ventas` y `informes/retenciones-compras` (también
  accesibles para el cliente en modo lectura). Incluyen 4 tarjetas (documentos
  con retención, retención de renta, retención de IVA, total retenido), filtros
  por comprobante/tercero y rango de fechas, **resumen por tipo** (impuesto,
  código, descripción, %, documentos, base, monto) y **detalle** por documento
  (fecha, comprobante, tercero, subtotal, retención de renta con % y tipo,
  IVA, retención de IVA con % y tipo, total retenido), con fila de totales.
  Todos los importes salen de los campos guardados en cada documento
  (`retRenta`, `retIva`, `retRentaPct`, `retIvaPct` y tipos enlazados), por lo
  que reconciliaron contra la base en la verificación.
- **Provisión:** `provisionarTiposRetencion` es idempotente y se ejecuta al
  crear empresas (`seed.ts`, `crear-usuario.ts`) y para empresas existentes con
  `npm run db:retenciones` (también la invoca `db:plan-cuentas`).
- **Verificación:** e2e R2 `r2-e2e.mjs` con 109 comprobaciones (catálogo base,
  CRUD, validaciones, cálculo automático, monto editable, snapshot histórico,
  guardas de eliminación/impuesto, tipo inactivo/fuera de vigencia/impuesto
  cruzado, totales de reportes contra SQL, informes, cliente 404 y 0 errores de
  consola); regresión `nucleo-e2e.mjs` con 135 ✓. Ver [`bitacora.md`](./bitacora.md)
  sesión 5.

**Pendiente (Fase 3):** comprobante de retención emitido/recibido como
documento con numeración y asiento contable, exportación de reportes, ATS y
formularios 103/104. Los valores base del SRI quedaron referenciales a la
espera de confirmación de L. Almeida.

---

## 7. Declaraciones SRI 🔒

| | |
|---|---|
| **Ruta** | `/empresa/{id}/declaraciones-sri` |
| **Estado** | ✅ Funcional (28-12-2026) — Fase 1: Formulario 104 (IVA) · 🚧 103, DIMM y envío automático |
| **Código** | `app/(app)/empresa/[empresa]/declaraciones-sri/page.tsx`, `components/declaracion-104.tsx`, `components/acciones-declaracion.tsx`, `lib/declaraciones-sri.ts`, `lib/declaraciones/calcular.ts`, `lib/declaraciones/pdf.ts`, `lib/declaraciones/registro.ts`, `app/actions/declaraciones.ts`, rutas `[id]/pdf` y `[id]/csv`, `lib/sri.ts` (vencimientos por 9.º dígito del RUC) |
| **Modelos** | `DeclaracionSri` + enums `TipoDeclaracionSri` (`ORIGINAL`/`SUSTITUTIVA`) y `EstadoDeclaracionSri` (`BORRADOR`/`PRESENTADA`) — migración `20261228234112_declaraciones_sri` |

**Para qué sirve (Contafácil):** preparar y presentar las obligaciones
mensuales y anuales del SRI a partir de los datos contables del periodo:

- **Formulario 104 (IVA):** IVA ventas, IVA compras (crédito tributario),
  retenciones de IVA, impuesto a pagar o crédito a favor.
- **Formulario 103 (Retenciones en la fuente de renta):** retenciones
  practicadas por la empresa.
- **DIMM:** declaración de impuesto a la renta de personas naturales y
  establecimientos permanentes.
- **Declaraciones sustitutivas** y control de fechas de vencimiento.

**Implementado en Fase 1 (Formulario 104 — IVA):**
- Cálculo preliminar por período mensual (selector `YYYY-MM`, por defecto el
  mes anterior) desde ventas, compras y gastos **no anulados**:
  - Ventas gravadas cuando el IVA del documento es mayor a 0 y tarifa 0 % para
    el resto; IVA generado = suma del IVA de ventas.
  - IVA crédito = IVA de compras + IVA de gastos.
  - Retenciones de IVA: sufridas en ventas (restan) y practicadas en compras
    (suman); resultado = IVA generado − crédito − retenciones sufridas +
    retenciones practicadas.
  - Resultado: IVA a pagar o crédito tributario a favor.
- Vencimiento SRI del período según el 9.º dígito del RUC y semáforo
  (al día / por vencer / vencido).
- **Borrador guardado** con snapshot JSON de casilleros y resumen; se puede
  actualizar o descartar (solo borradores).
- **Marcar como presentada** con modal que pide número de declaración, fecha de
  presentación (no futura) y observación opcional; congela los valores y
  bloquea la edición.
- **Sustitutivas:** si ya existe una presentada en el período, el siguiente
  guardado se crea como `SUSTITUTIVA` vinculada a la última presentada y puede
  registrarse como presentada.
- **Historial** por empresa con período, tipo, estado, número, fecha,
  resultado y descargas **PDF** (pdfkit) y **CSV**.
- Nota visible de que es un **borrador preliminar sujeto a revisión del
  contador**; los casilleros oficiales del SRI se validarán antes del envío
  automático.
- Permisos: solo `CONTADOR` (página, acciones y descargas PDF/CSV); el cliente
  recibe 404 y no ve el ítem en el menú. Requiere plan `CONTABILIDAD`.
- Verificado con E2E Playwright: 54 checks ✓ (cálculo, borrador, actualizar,
  presentar, PDF/CSV, sustitutiva, descartar, permisos de cliente y 0 errores
  de consola).

**Pendiente:** Formulario 103 (retenciones de renta), DIMM, envío automático al
SRI en Línea, mapeo validado de casilleros oficiales y tasas por documento
(hoy la venta no guarda tarifa de IVA por línea, se infiere por IVA > 0).

---

## 8. Nómina 🔒 🚧

**Para qué sirve (Contafácil):** administrar al personal y procesar los roles
de pago mensuales con los rubros de ley ecuatorianos (IESS, décimos, fondos de
reserva, vacaciones) y su contabilización.

| Item | Slug | Para qué sirve |
|---|---|---|
| Empleados | `nomina/empleados` | Ficha del empleado: datos personales, cédula, cargo, departamento, sueldo, fecha de ingreso, cargas familiares, banco. |
| Rol de pagos | `nomina/roles` | Roles mensuales: ingresos (sueldo, horas extra, comisiones), descuentos (aporte personal IESS 9,45 %, préstamos, anticipos, retención de renta), aporte patronal (12,15 % + SEC), décimos, fondos de reserva y vacaciones; contabilización del rol. |
| Préstamos / ant. | `nomina/prestamos` | Préstamos y anticipos a empleados con su tabla de amortización que se descuenta en los roles. |
| Anticipos / Lotes | `nomina/anticipos-lotes` | Lotes de anticipos y su liquidación. |
| Liquidaciones | `nomina/liquidaciones` | Liquidación de préstamos y beneficios sociales (finiquitos). |
| Cargos | `nomina/cargos` | Cargos y sueldos base de la empresa. |
| Departamentos | `nomina/departamentos` | Departamentos de la empresa. |
| Rubros | `nomina/rubros` | Rubros de ingreso y descuento configurables, con fórmulas. |

**Estado:** los 8 items son cascarón. No hay todavía modelos de nómina en
Prisma.

---

## 9. Firmador PDF 🔒 🚧

| Item | Slug | Para qué sirve |
|---|---|---|
| Firmar | `firmador` | Firmar electrónicamente documentos PDF con el certificado `.p12` del usuario (archivo de firma + contraseña), para comprobantes y declaraciones. |
| Validar | `firmador/validar` | Validar firmas electrónicas: comprobar certificado, integridad y vigencia del documento firmado. |

**Pendiente:** además del firmador, el README menciona los **web services SOAP
del SRI** (recepción y autorización de comprobantes electrónicos) como parte
del alcance futuro.

### 9.1 Firma electrónica (certificado .p12, credenciales SRI y carga XML) 🔒 ✅

| | |
|---|---|
| **Ruta** | `/empresa/{id}/firma-electronica` (entrada de menú «Firma electrónica») |
| **Rol** | Solo contador (`CLIENTE` recibe 404 y no ve el menú) |
| **Estado** | ✅ Funcional (26-12-2026): certificado `.p12` cifrado, credenciales de SRI en Línea cifradas + verificación de acceso, carga XML/CSV y descarga automática de **emitidos** del portal (30-12-2026); firmado de PDF y descarga automática de **recibidos** (captcha) pendientes |
| **Código** | `app/(app)/empresa/[empresa]/firma-electronica/page.tsx`, `components/firma-electronica.tsx`, `components/credenciales-sri.tsx`, `app/actions/certificado-empresa.ts`, `app/actions/sri-credenciales.ts`, `lib/certificado-p12.ts`, `lib/sri-en-linea.ts`, `lib/cifrado-secretos.ts` |
| **Modelo** | `CertificadoEmpresa` y `CredencialSri` (uno a uno con `Empresa`) — migraciones `20261224195049_certificado_empresa` y `20261226000000_credenciales_sri` |

- **Subida de certificado:** el contador elige el `.p12`/`.pfx` y escribe su
  contraseña. El servidor valida el PKCS#12 con `node-forge` (contraseña,
  certificado y clave privada, vigencia, extensión y tamaño ≤5 MB) y extrae
  titular, RUC/cédula, emisor, serie, huella SHA-256 y fechas de vigencia.
- **Almacenamiento seguro:** archivo y contraseña se guardan cifrados con
  AES-256-GCM (`lib/cifrado-secretos.ts`, clave derivada de `AUTH_SECRET`);
  nunca se exponen a la UI. Se puede reemplazar o eliminar; la ficha muestra
  estado (vigente / vence pronto / vencido) y avisa si la identificación del
  certificado no coincide con el RUC de la empresa.
- **Credenciales de SRI en Línea:** sección `#credenciales-sri` con usuario
  (RUC/cédula/pasaporte), C.I. adicional opcional y clave. La clave se guarda
  cifrada con AES-256-GCM (`CredencialSri`); solo el contador puede guardar,
  actualizar, probar o eliminar. El botón **Probar conexión** inicia sesión en
  el portal oficial de SRI en Línea desde el servidor (flujo OpenID Connect de
  Keycloak, con la transformación MD5+SHA-512 que usa el formulario del SRI) y
  registra la última conexión o el error sin exponer la clave.
- **Carga XML/CSV:** la misma página incluye el formulario de importación de
  comprobantes del SRI (`#cargar-xml`), que alimenta la bandeja de
  Comprobantes SRI con el mismo parser, deduplicación y flujo existentes.
- **Nota sobre descarga automática:** el `.p12` es la firma electrónica (para
  firmar documentos) y no autentica en SRI en Línea. La consulta de
  comprobantes **emitidos** no usa captcha y se automatizó desde el servidor
  (login Keycloak + portal JSF, día por día, ver §12). La de **recibidos** sí
  usa un reCAPTCHA invisible que exige un navegador real; para esos se mantiene
  la carga de XML/CSV/TXT descargados del portal.
- **Botón «Sincronizar con SRI»:** en el encabezado de **Comprobantes SRI**
  (solo contador) abre el modal **Traer comprobantes del SRI**: rango de fechas
  y tipo para descargar automáticamente los **emitidos** (hasta ayer, día por
  día, con avance y opción Detener), y una guía desplegable para los recibidos
  (abrir SRI en Línea, bajar el reporte/XML y cargarlos en la bandeja).
- **Verificación:** e2e `firma-electronica-e2e.mjs` (subida, cifrado,
  reemplazo, aviso de RUC, carga XML, eliminación, permisos de cliente y 0
  errores de consola).

---

## 9.2 Facturación electrónica — SaaS Facturador (MVP) 🚧

- **Rutas:** landing pública `/facturador` (en el host
  `facturador.labsproductivity.com` el `/` se reescribe a `/facturador`) y
  módulo por empresa `/empresa/{id}/facturacion`, `/facturacion/nueva`,
  descargas `.../facturacion/{facturaId}/ride` y `.../xml`.
- **Planes:** `Empresa.plan` = `FACTURADOR` (por defecto en registro desde el
  landing) o `CONTABILIDAD` (empresas existentes y plan superior). El plan
  Facturador oculta los módulos contables en el sidebar y las páginas/acciones
  contables redirigen o rechazan; `Clientes`, `Firma electrónica`, `Parámetros`
  y `Facturación` siguen disponibles.
- **Backend:** `@betalyx/facturacion-ec` (MIT) para XML SRI, firma XAdES-BES con
  el `.p12` cifrado, envío/autorización SOAP y diagnósticos; RIDE PDF con QR;
  secuencial atómico por empresa/ambiente/establecimiento/punto (`SecuenciaSri`);
  `FacturaElectronica` + `FacturaElectronicaDetalle` guardan estado SRI, XML y
  mensaje. Configuración SRI en `Empresa` (`ambienteSri`, `establecimientoSri`,
  `puntoEmisionSri`, `direccionEstablecimiento`). Despliegue: `FACTURADOR_HOST`,
  bloque de subdominio en `Caddyfile` y variables en `docker-compose*.yml`.
- **Contabilidad:** si la empresa está en plan `CONTABILIDAD` y la factura se
  autoriza, se crea la Venta PENDIENTE y el ComprobanteSri EMITIDO en fase
  PROCESADO para revisión/contabilización.
- **Pendiente:** upgrade/cobro de planes, NC/ND/retenciones/guías en UI,
  anulación, envío por correo/WhatsApp, RUC real de proveedor del sistema
  (`SRI_RUC_PROVEEDOR_SISTEMA`) y publicar DNS/Caddy del subdominio.

---

## 10. Informes (2 de 8 funcionales)

**Para qué sirve (Contafácil):** reportes de salida para el contador y el
cliente, casi todos con filtro por periodo y exportación a Excel/PDF. Ya están
funcionales **Retención ventas** y **Retención compras** (R2, con filtros por
texto/fechas, resumen por tipo y detalle); los demás son cascarón y los
balances/libros dependen del núcleo contable.

| Item | Slug | Para qué sirve | Depende de |
|---|---|---|---|
| Listado facturación | `informes/listado-facturacion` | Listado de ventas por periodo con totales y filtros. | Ventas (datos ya existen) |
| Listado compras | `informes/listado-compras` | Listado de compras por periodo con totales y filtros. | Compras (datos ya existen) |
| Gastos deducibles | `informes/gastos-deducibles` | Gastos deducibles y no deducibles del periodo para renta. | Gastos (datos ya existen) |
| Balances | `informes/balances` | Balance general y estado de resultados. | Libro diario |
| Evol. patrimonio | `informes/evolucion-patrimonio` | Evolución del patrimonio periodo a periodo. | Libro diario |
| Libros diarios | `informes/libros-diarios` | Libro diario consolidado del periodo. | Libro diario |
| Retención ventas ✅ | `informes/retenciones-ventas` | Retenciones de renta e IVA aplicadas en ventas por tipo, con filtros y totales que cuadran con los valores guardados. | Retenciones (R2) |
| Retención compras ✅ | `informes/retenciones-compras` | Retenciones de renta e IVA aplicadas en compras por tipo, con filtros y totales que cuadran con los valores guardados. | Retenciones (R2) |

---

## 11. Soporte 🚧

| | |
|---|---|
| **Ruta** | `/empresa/{id}/soporte` |
| **Estado** | 🚧 Cascarón |

**Para qué sirve:** centro de ayuda, tutoriales y contacto con soporte. Sin
lógica de negocio; puede abordarse al final o enlazarse a documentación externa.

---

## 12. Comprobantes SRI — bandeja de recibidos y emitidos (R4) ✅

> Requerimiento de L. Almeida: «Hacer una ventana, donde se carguen todos los
> comprobantes recibidos y emitidos por tipos que se automatice desde el SRI
> donde indique el estado / Anulado / Nota de Crédito, y luego pase por la
> siguiente fase a procesar y la siguiente a contabilizado».
> Detalle completo en [`requerimientos-cliente.md`](./requerimientos-cliente.md) R4.

| | |
|---|---|
| **Ruta** | `/empresa/{id}/comprobantes-sri` (entrada de menú «Comprobantes SRI», visible para contador y cliente) |
| **Rol** | Contador (carga, procesa, contabiliza, anula, reactiva, elimina) y cliente (solo lectura + «Ver») |
| **Estado** | ✅ Funcional (22-12-2026) — base R4; **descarga automática de emitidos desde el portal SRI por rango de fechas (30-12-2026)**; **recibidos mediante extensión de navegador con token/API (31-12-2026)** y carga XML/CSV/TXT; envío SOAP en Fase 6. La carga XML/CSV también está disponible en `firma-electronica` |
| **Código** | `app/(app)/empresa/[empresa]/comprobantes-sri/page.tsx`, `components/importar-comprobantes-sri.tsx`, `components/sincronizar-sri.tsx`, `components/extension-sri.tsx`, `components/acciones-comprobante-sri.tsx`, `app/api/extension/`, `lib/extension/token.ts`, `extension/` (Chrome/Edge MV3), `components/indicador-plazo-retencion.tsx`, `app/actions/comprobantes-sri.ts`, `app/actions/sri-emitidos.ts`, `lib/comprobantes-sri.ts`, `lib/comprobantes-sri-importar.ts`, `lib/sri-xml.ts`, `lib/sri-emitidos.ts`, `lib/sri-en-linea.ts`, `lib/plazo-retencion.ts` |
| **Modelos** | `ComprobanteSri` + enums `DireccionComprobante`, `TipoComprobanteSri`, `EstadoSri`, `FaseComprobante` — migración `20261222220904_comprobantes_sri`; `TokenExtension` (hash del token de la extensión) — migración `20261231135609_token_extension` |

**Para qué sirve (Contafácil):** centralizar en una sola ventana todos los
comprobantes electrónicos **recibidos y emitidos** por la empresa, clasificados
por tipo (factura, nota de crédito, nota de débito, comprobante de retención,
guía de remisión, liquidación de compra, nota de venta) y con su estado del SRI
(autorizado, **anulado**, **nota de crédito**). Cada comprobante avanza por tres
fases: **Recibido** (importado desde XML/CSV), **Procesado** (validado y
clasificado: se identifica el proveedor/cliente, se crea o vincula la
Compra/Venta con retenciones R2) y **Contabilizado** (se genera el asiento; queda
bloqueado y consultable con «Ver»).

**Qué hay implementado:**

- **Importación (fase Recibido):** `lib/sri-xml.ts` parsea XML del SRI (con o
  sin namespaces; factura, nota de crédito/débito, comprobante de retención,
  guía de remisión, liquidación de compra, nota de venta), CSV con encabezados
  y el reporte **TXT de recibidos del SRI** (columnas separadas por tabulador:
  `RUC_EMISOR`, `RAZON_SOCIAL_EMISOR`, `TIPO_COMPROBANTE`, `SERIE_COMPROBANTE`,
  `CLAVE_ACCESO`, `FECHA_EMISION`, `IDENTIFICACION_RECEPTOR`,
  `VALOR_SIN_IMPUESTOS`, `IVA`, `IMPORTE_TOTAL`, etc.). El tipo de archivo se
  detecta también por contenido (un reporte tabular con extensión `.xml` o un
  XML renombrado `.txt` se procesan correctamente). `importarComprobantesAction`
  acepta varios archivos XML/CSV/TXT o XML pegado, clasifica cada comprobante
  como **RECIBIDO** o **EMITIDO** según el RUC de la empresa (emisor = empresa →
  emitido; receptor = empresa → recibido; si no coincide lo rechaza), normaliza
  la cédula de 10 dígitos al RUC de persona natural `cédula + 001` cuando
  corresponde a la empresa, omite duplicados (misma clave de acceso o mismo
  emisor+número+tipo+dirección) y devuelve el resumen (importados, omitidos,
  errores por archivo/fila). El XML original se guarda en `ComprobanteSri.xml`;
  las importaciones CSV/TXT quedan sin XML. Tamaño máximo 2 MB por archivo.
- **Descarga automática de emitidos (30-12-2026):** el modal **Traer
  comprobantes del SRI** (botón «Sincronizar con SRI» de la bandeja) permite
  elegir un rango desde/hasta (hasta ayer, en hora de Ecuador) y tipo de
  comprobante (Facturas por defecto, liquidaciones, notas de crédito/débito,
  guías, retenciones o todos). El cliente recorre el rango día a día llamando a
  `sincronizarEmitidosDiaAction` y muestra avance, importados/omitidos, avisos y
  botón Detener. En el servidor (`lib/sri-emitidos.ts`) inicia sesión en SRI en
  Línea con las credenciales cifradas, mantiene la sesión del portal en memoria
  por empresa, consulta la pantalla JSF de **Comprobantes electrónicos
  emitidos**, recorre todas las páginas, abre el detalle de cada comprobante
  para descargar su **XML original firmado** mediante el cuadro oculto «Archivo
  XML» (válido para comprobantes antiguos, sin límite de ~52 días del web
  service), omite las claves que ya existen y guarda las nuevas en fase
  Recibido con el mismo parser/deduplicación que la importación manual
  (`lib/comprobantes-sri-importar.ts`). Si la sesión del SRI expira, vuelve a
  iniciar sesión y reintenta el día una vez. No requiere migración. Los
  **recibidos** siguen por XML/CSV/TXT porque el portal les exige un captcha
  invisible.
- **Extensión de navegador para recibidos (31-12-2026):** sección «Extensión
  de navegador · Recibidos del SRI» en la bandeja para generar/copiar/revocar
  tokens (solo contador; hash SHA-256 en `TokenExtension`). La API
  `GET /api/extension/ping` y `POST /api/extension/sri/comprobantes` autentica
  con `Bearer`, valida empresa contador y guarda los XML con el mismo parser y
  deduplicación. La extensión `extension/` (Manifest V3) usa la sesión abierta
  del SRI: recorre rango Desde/Hasta (mes completo con día 0; parcial día por
  día), pagina, descarga cada XML, filtra por fecha, reanuda con checkpoint y
  claves procesadas, espera captcha si aparece y envía lotes automáticamente;
  no lee ni guarda credenciales del SRI. Ver `extension/README.md` y
  `docs/extension-sri-pasos.md`.
- **Bandeja:** tarjetas de resumen (en bandeja con desglose recibidos /
  emitidos / anulados, y conteo por fase), pestañas **Recibidos / Emitidos /
  Todos** con contadores, filtros GET por texto (número, clave, RUC, razón
  social, documento relacionado), tipo, estado SRI y fase; tabla con fecha, tipo
  (badge) + número + clave de acceso + documento relacionado («Modifica: …»),
  proveedor/cliente (según dirección), montos (total + base/IVA), estado SRI
  (Autorizado / Anulado / No autorizado) y badge extra «Nota de crédito», fase
  (Recibido / Procesado / Contabilizado) con el documento vinculado
  (`Compra … (Pendiente)` / `(Contabilizada)` o «Archivado (sin asiento)»), y
  columna «Ver»/«Acciones».
- **Procesar (Recibido → Procesado):** modal con identificación automática del
  proveedor/cliente por RUC (vincula si existe o lo crea con razón social e
  identificación), forma de pago, tipo de ingreso en ventas, sustento/deducible
  en compras, y **retenciones R2** (tipo de renta sobre la base imponible y de
  IVA sobre el IVA, con sugerencia automática `base × %`, monto editable y neto
  del comprobante). Crea la Compra/Venta en estado **PENDIENTE** (o vincula una
  existente con el mismo número) guardando tipo, porcentaje y monto de
  retención; valida que el comprobante esté AUTORIZADO, que la base sea > 0 y
  que total = base + IVA. Las guías de remisión y comprobantes de retención no
  generan Compra/Venta: se archivan como PROCESADO.
- **Indicador de plazo de retención:** aplica para **todas las empresas** (no
  exige estar marcada como agente de retención). La bandeja (vistas Recibidos y
  Todos) muestra un resumen con semáforo de las compras recibidas autorizadas
  pendientes de procesar con **prioridad alta** (vencidas, rojo), **prioridad
  media** (por vencer, ámbar: quedan 2 días hábiles o menos o vence hoy) y
  **prioridad baja** (a tiempo, verde), con el conteo de cada grupo. Cada fila
  elegible muestra su badge **Prioridad alta / media / baja**, los días hábiles
  restantes o los días vencidos y un tooltip con la fecha límite. El plazo se
  calcula como **5 días hábiles desde `fechaEmision`** (lunes a viernes; no
  descuenta feriados nacionales y usa la fecha de emisión porque el modelo aún
  no guarda la fecha de autorización, criterio conservador). Aplica a
  comprobantes que generan Compra (factura, notas de crédito/débito,
  liquidación de compra); quedan fuera guías de remisión, comprobantes de
  retención y comprobantes ya procesados. Lógica en `lib/plazo-retencion.ts`
  (`calcularPlazoRetencion`, `esPendienteRetencion`) y UI en
  `components/indicador-plazo-retencion.tsx`.
- **Contabilizar (Procesado → Contabilizado):** contabiliza la Compra/Venta
  vinculada y genera su asiento en la misma transacción; si el asiento falla
  (p. ej. cuenta por defecto inactiva) hace rollback, muestra el error y el
  comprobante permanece PROCESADO con su compra pendiente. El contabilizado
  queda bloqueado (sin Procesar/Anular/Eliminar).
- **Revisar y contabilizar (ajuste antes de contabilizar, sesión 7):** un
  comprobante PROCESADO con Compra/Venta PENDIENTE muestra el botón «Revisar»
  (lápiz) que abre el modal `Revisar y contabilizar` con el borrador
  precargado y editable: proveedor/cliente, subtotal, IVA, tipo y monto de
  retención de renta e IVA (sugerencia automática y monto editable), forma de
  pago, sustento/deducible (compra) o tipo de ingreso (venta). Botones
  **Guardar ajustes** (actualiza el borrador y mantiene PROCESADO) y
  **Guardar y contabilizar** (actualiza y contabiliza en la misma transacción;
  rollback si falla el asiento). Los datos del comprobante SRI original no
  cambian; se ajusta la Compra/Venta vinculada. Acción
  `revisarComprobanteAction`; el botón rápido «Contabilizar» sigue disponible.
- **Reversiones y estados:** «Volver a recibido» revierte un PROCESADO:
  elimina la Compra/Venta si la creó el procesamiento (debe estar Pendiente) o
  la desvincula si ya existía. «Anular» marca ANULADO y devuelve a RECIBIDO
  limpiando el vínculo (los anulados no se procesan ni contabilizan);
  «Reactivar» vuelve a AUTORIZADO; «Eliminar» solo aplica en fase RECIBIDO.
- **Notas de crédito:** se procesan como Compra/Venta con
  `tipoComprobante = NOTA_CREDITO`; el generador invierte debe/haber (reverso
  del documento original) y se muestra el badge «Nota de crédito» y el documento
  relacionado (`numDocModificado`) en la bandeja y en «Ver». `FormCompra` también
  ofrece Nota de crédito/débito.
- **Ver (R3 ampliada):** `vistaComprobanteSri` reutiliza la ventana modal de
  `components/ver-documento.tsx`. Al abrir el ojito, la pestaña principal muestra
  el **PDF/RIDE del comprobante** (generado en
  `/empresa/{id}/comprobantes-sri/{id}/pdf`): para facturas usa el RIDE oficial
  con QR de `@betalyx/facturacion-ec/ride` (`lib/comprobantes-sri-pdf.ts`), y si
  el origen es el TXT/CSV sin detalle de ítems muestra una línea resumen; para
  otros tipos o claves no válidas genera una representación gráfica equivalente.
  La pestaña **Datos y asiento** conserva tipo, número, clave de acceso, fecha,
  emisor/receptor con RUC, estado SRI, fase, documento relacionado y vinculado,
  origen, montos y el asiento del documento vinculado (con badge «Cuadra») o un
  texto explicativo según la fase (recibido / procesado / archivado / anulado).
  El modal incluye un enlace **Abrir PDF** en una pestaña nueva.
- **Seed demo:** 10 comprobantes SRI por empresa (6 recibidos y 4 emitidos:
  facturas, notas de crédito con documento relacionado, comprobante de retención,
  guía de remisión y factura anulada), todos en fase RECIBIDO. No consumen el
  PRNG ni alteran los conteos demo previos.
- **Verificación:** e2e R4 `r4-e2e.mjs` con **116 comprobaciones ✓** (bandeja y
  filtros, importación XML/CSV, duplicados, XML inválido/RUC ajeno, flujo
  completo con retenciones, **revisar/ajustar borrador con «Guardar ajustes» y
  «Guardar y contabilizar»**, rollback por cuenta inactiva, notas de crédito
  emitida y recibida con asiento invertido, guía archivada, volver a
  recibido/anular/reactivar, contabilizado bloqueado, modal «Ver», cliente en
  solo lectura y 0 errores de consola); regresiones R2 (109 ✓) y núcleo
  contable (135 ✓). Ver [`bitacora.md`](./bitacora.md) sesiones 6 y 7.

**Pendiente (Fase 6 / siguientes iteraciones):** descarga automática de
comprobantes **recibidos** (el portal usa captcha invisible; se mantiene
XML/CSV/TXT) y web services SOAP de envío/autorización con el `.p12` ya
cargable; comprobantes de retención como documento contable propio; ajustes
finos de notas de crédito/débito; exportación/descarga masiva. La descarga
automática de **emitidos** ya está implementada (30-12-2026; falta probarla en
vivo con credenciales reales).

---

## 13. Transversales (no están en el menú)

| Pieza | Dónde | Estado | Para qué sirve |
|---|---|---|---|
| Login | `/login`, `app/actions/auth.ts`, `components/login-form.tsx` | ✅ | Correo + clave (bcrypt), botón «Entrar al modo demo», enlace «Crear cuenta», sesión JWT (`jose`) en cookie `httpOnly` de 7 días, logout. |
| Registro abierto | `/registro`, `components/registro-form.tsx`, `app/actions/auth.ts` (`registroAction`) | ✅ | Crea cuenta propia (nombres, identificación, correo, clave con confirmación), valida duplicados, inicia sesión y lleva a `/empresas?nueva=1`; la cuenta empieza vacía y sin datos demo. |
| Protección optimista | `proxy.ts` | ✅ | Redirige a `/login` si no hay cookie de sesión; `/login` y `/registro` son públicos. |
| Auth y aislamiento | `lib/auth.ts` | ✅ | `requireUsuario()`, `requireEmpresa()`: valida membresía a la empresa de la URL y expone `esContador`. Toda acción y consulta filtra por `empresaId`. |
| Selector de empresa | `/empresas` | ✅ | Lista las empresas del usuario con su rol y enlaza al dashboard. |
| AppShell | `components/app-shell.tsx` | ✅ | Sidebar colapsable con el menú completo, buscador `Ctrl+K`, breadcrumb, tema claro/oscuro, selector de empresa y usuario. |
| Base de datos | `prisma/schema.prisma` | ✅ | `Empresa` (con `planCuentas` y flags tributarios), `Usuario`, `Membresia` (rol + activo), `CertificadoEmpresa` (`.p12` y contraseña cifrados), `Cliente`, `Proveedor`, `Venta`, `Compra`, `Gasto`, `CuentaContable`, `ParametroCuenta`, `TipoRetencion`, `ComprobanteSri`, `CentroCosto`, `Asiento`, `AsientoDetalle`. PostgreSQL 16 + Prisma 6. Migraciones: `init`, `plan_cuentas_scvs`, `nucleo_contable`, `retenciones`, `comprobantes_sri`, `plan_simplificado`, `parametros_usuarios`, `casillero_retenciones`, `proveedor_datos_tributarios`, `certificado_empresa`. |
| Datos demo | `prisma/seed.ts` | ✅ | Resiembra determinista: 2 empresas (cada una con la **plantilla simplificada de 81 cuentas**, 13 cuentas por defecto, 9 tipos de retención base y 10 comprobantes SRI demo; obligado a llevar contabilidad y agente de retención activos), 2 usuarios, 309 ventas, 254 compras, 96 gastos, sin asientos (se generan desde «Generar diarios» o al contabilizar). Limpia también comprobantes SRI, asientos, detalles y centros de costo al resembrar. |
| Reglas contables | `lib/reglas-contables.ts` | ✅ | Client-safe: labels de origen/estado/forma de pago, `formatearNumeroAsiento`, categorías de gasto y `CUENTA_GASTO_POR_CATEGORIA`, usos de cuentas por defecto. |
| Generador de asientos | `lib/contabilidad/generador.ts` | ✅ | Reglas venta/compra/gasto, validación de cuentas/centros, inserción transaccional, generación por lote, pendientes, revisión de configuración y conteo de documentos sin asiento. |
| Vistas de documentos | `lib/documentos.ts` + `components/ver-documento.tsx` | ✅ | View-models de solo lectura (`vistaVenta`, `vistaCompra`, `vistaGasto`, `vistaComprobanteSri`, `vistaAsiento`) y ventana modal «Ver» (R3/R4) con comprobante, montos y asiento. |
| Comprobantes SRI | `lib/comprobantes-sri.ts`, `lib/sri-xml.ts`, `app/actions/comprobantes-sri.ts` | ✅ | Etiquetas y destino contable de comprobantes electrónicos; parser XML/CSV del SRI; importación, procesamiento, contabilización, anulación y reversión a Recibido. |
| Firma electrónica | `lib/certificado-p12.ts`, `lib/cifrado-secretos.ts`, `app/actions/certificado-empresa.ts`, `components/firma-electronica.tsx` | ✅ | Valida el `.p12` con `node-forge`, cifra archivo/contraseña con AES-256-GCM derivado de `AUTH_SECRET`, guarda metadatos por empresa y permite subir/reemplazar/eliminar el certificado; incluye carga XML/CSV. |
| Consulta SRI | `app/actions/sri.ts`, `lib/sri-consulta.ts`, `components/consulta-sri.tsx` | ✅ | Consulta desde el servidor la ficha pública del contribuyente (RUC o cédula como `…001`); autocompleta Proveedores y Clientes y muestra estado, régimen, contabilidad, agente de retención y actividad. |
| Provisión plan de cuentas | `prisma/provisionar-plan-cuentas.ts` (`npm run db:plan-cuentas`) | ✅ | Copia idempotente del catálogo SCVS y de las cuentas por defecto para empresas ya existentes. |
| Alta de usuarios reales | `prisma/crear-usuario.ts` | ✅ | CLI para crear empresa + usuario + membresía (contador o cliente) en producción. |
| Despliegue | `Dockerfile`, `docker-compose*.yml`, `Caddyfile`, `deploy*.sh` | ✅ | VPS con Docker Compose, Caddy (HTTPS automático), backups `pg_dump` diarios y modo «compartido» para convivir con otro proyecto en el mismo VPS. |
| Validación | Zod en `app/actions/*.ts` | ✅ | Esquemas por formulario con mensajes en español. |
| Zona horaria | `lib/tiempo.ts`, `lib/format.ts` | ✅ | El mes contable se calcula en `America/Guayaquil`; formato de moneda/fechas de Ecuador. |
