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
| Administración 🔒 | 3 | 🚧 (selector de empresas ✅) |
| Ventas | 3 | ✅ Ventas (con asiento y «Ver») y Clientes · 🚧 Anulados |
| Compras | 2 | ✅ (con asiento y «Ver») |
| Gastos | 1 | ✅ (con asiento y «Ver») |
| Contabilidad 🔒 | 8 | ✅ 4 (Plan de cuentas, Centros de costo, Libro diario, Generar diarios) · 🚧 4 |
| Declaraciones SRI 🔒 | 1 | 🚧 |
| Nómina 🔒 | 8 | 🚧 |
| Firmador PDF 🔒 | 2 | 🚧 |
| Informes | 8 | 🚧 |
| Soporte | 1 | 🚧 |
| Comprobantes SRI (nuevo, requerimiento R4) | — | 🚧 Por construir |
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

## 2. Administración 🔒

**Para qué sirve:** configuración de la firma contable: datos de cada empresa,
usuarios con acceso y sus roles.

### 2.1 Parámetros (`parametros-empresa`) 🚧

- **Para qué sirve:** editar la ficha de la empresa (RUC, razón social, nombre
  comercial, régimen `GENERAL`/`RIMPE`, dirección, teléfono, correo, logo) y
  las **cuentas contables por defecto** que usará el generador de asientos.
- **Hoy:** el modelo `Empresa` ya tiene esos campos y el seed los llena, pero
  no hay pantalla de edición. Los datos se muestran en el AppShell (selector de
  empresa) y en `/empresas`. Las **cuentas por defecto** ya se configuran en
  Contabilidad → Plan de cuentas → pestaña «Cuentas por defecto»
  (`ParametroCuenta`), no aquí.

### 2.2 Empresas (`/empresas`) ✅

- **Para qué sirve:** selector de las empresas que administra o consulta el
  usuario; desde aquí entra al dashboard de cada una.
- **Hoy:** `app/(app)/empresas/page.tsx` lista las membresías con su rol
  (Contador / Cliente solo lectura) y datos de la empresa. En Contafácil
  además se pueden crear empresas nuevas desde la app; hoy la creación se hace
  con `prisma/crear-usuario.ts`.
- **Pendiente:** alta/edición de empresas desde la UI (hoy solo CLI).

### 2.3 Usuarios (`usuarios`) 🚧

- **Para qué sirve:** gestionar qué usuarios tienen acceso a la empresa y con
  qué rol (`CONTADOR` administra, `CLIENTE` solo lectura), invitar clientes,
  desactivar usuarios.
- **Hoy:** modelo `Usuario` + `Membresia` (rol por empresa) y el script CLI
  `prisma/crear-usuario.ts` para crear usuarios reales en producción. No hay
  pantalla de administración ni invitaciones.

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
    y editable, retención en renta, retención de IVA, estado inicial y
    observación. Valida duplicados por comprobante y que el cliente pertenezca a
    la empresa.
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
    cliente (hoy solo se guardan valores `retRenta`/`retIva`).
  - Secuenciales automáticos por tipo de comprobante (hoy es texto libre).
  - Anulación con motivo (hoy solo cambio de estado a `ANULADA` desde el flujo
    de contabilización; ver §3.3).

### 3.2 Clientes (`clientes`) 🔒 ✅

- **Para qué sirve:** catálogo de clientes con tipo y número de identificación,
  razón social, correo, teléfono y dirección.
- **Implementado:** listado + alta (solo contador) con validación de
  identificación duplicada por empresa. Tipos: `RUC`, `CEDULA`, `PASAPORTE`,
  `CONSUMIDOR_FINAL`.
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
    `NOTA_VENTA`, `LIQUIDACION_COMPRA`, `OTRO`), sustento tributario, fecha,
    subtotal, IVA 15 % editable, retención en renta, retención de IVA,
    **forma de pago** (`CREDITO` → proveedores, `CAJA`, `BANCO`), deducible,
    estado y observación. Valida duplicados y proveedor de la empresa.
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
  - Edición, paginación, exportación, **retenciones emitidas** (comprobante de
    retención al proveedor, con los porcentajes configurables del requerimiento
    R2), importación de compras desde Excel/XML del SRI.
  - ATS: clasificación por tipo de sustento y forma de pago.

### 4.2 Proveedores (`proveedores`) 🔒 ✅

- **Para qué sirve:** catálogo de proveedores con identificación, contacto,
  **sustento tributario** y si es **deducible**.
- **Implementado:** listado + alta con validación de duplicados.
- **Pendiente:** edición, eliminación lógica, búsqueda, importación.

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

## 6. Contabilidad 🔒 (4 de 8 items funcionales)

**Para qué sirve:** es el corazón del sistema. Convierte ventas, compras,
gastos y nómina en **asientos contables** y produce los libros y saldos que
alimentan balances, declaraciones e informes. Ya están funcionales el **Plan de
cuentas**, los **Centros de costo**, el **Libro diario/mayor** (con asiento
manual) y **Generar diarios** (generador conectado a documentos). Los otros 4
items siguen en cascarón.

| Item | Slug | Estado | Para qué sirve (Contafácil) | Depende de |
|---|---|---|---|---|
| Retenciones | `contabilidad/retenciones` | 🚧 | Emitir y registrar comprobantes de retención de renta e IVA (como agente de retención en compras y como sujeto retenido en ventas), con **porcentajes de retención configurables** (requerimiento R2) y exportación. | Plan de cuentas, Compras/Ventas |
| Plan de cuentas | `contabilidad/cuentas-contables` | ✅ | Catálogo jerárquico de cuentas de la empresa **basado en el catálogo oficial completo de la SCVS** (requerimiento R1): código, nombre, tipo, naturaleza, sección, si es imputable y **configuración de cuentas por defecto**. Base de todo asiento y balance. | — |
| Centros de costo | `contabilidad/centros-costos` | ✅ | Dimensiones opcionales para imputar ingresos y gastos por área, sucursal o proyecto. | Plan de cuentas |
| Libro diario | `contabilidad/libros-diarios` | ✅ | Asientos contables (fecha, número, concepto, detalle debe/haber cuadrado, estado) y su mayorización; libro mayor por cuenta; asiento manual y anulación. | Plan de cuentas |
| Asiento de cierre | `contabilidad/asientos-cierre` | 🚧 | Cierre del ejercicio: cancelar cuentas de resultado contra utilidad/pérdida acumulada y dejar el patrimonio listo para el siguiente periodo. | Libro diario |
| Índices financieros | `contabilidad/indicadores-financieros` | 🚧 | Indicadores configurables (liquidez, endeudamiento, rentabilidad) calculados sobre los saldos. | Libro diario, Balances |
| Generar diarios | `contabilidad/generador-diarios` | ✅ | Generar automáticamente los asientos a partir de ventas, compras, gastos y nómina, usando las cuentas por defecto de `ParametroCuenta`. | Plan de cuentas |
| ATS | `contabilidad/anexo-transaccional` | 🚧 | Anexo Transaccional Simplificado en XML: compras, ventas, retenciones y anulados del periodo, listo para subir al SRI. | Ventas, Compras, Retenciones, Anulados |

**Orden recomendado de construcción:** Plan de cuentas ✅ → Centros de costo ✅
→ Libro diario ✅ → Generar diarios ✅ → Retenciones (R2) → ATS.

### 6.1 Plan de cuentas (`contabilidad/cuentas-contables`) ✅

| | |
|---|---|
| **Ruta** | `/empresa/{id}/contabilidad/cuentas-contables` |
| **Rol** | Solo contador 🔒 (el rol `CLIENTE` recibe 404) |
| **Estado** | ✅ Funcional (22-12-2026) — requerimiento R1 |
| **Código** | `app/(app)/empresa/[empresa]/contabilidad/cuentas-contables/page.tsx`, `components/plan-cuentas.tsx`, `app/actions/cuentas-contables.ts`, `lib/catalogo-scvs.ts`, `lib/cuentas.ts`, `lib/catalogo-cuentas.ts`, `prisma/provisionar-plan-cuentas.ts` |
| **Modelos** | `CuentaContable`, `ParametroCuenta` (+ enums `TipoCuenta`, `NaturalezaCuenta`, `SeccionScvs`, `UsoCuenta`) — migración `20261222154627_plan_cuentas_scvs` |

**Para qué sirve (Contafácil):** es el catálogo de cuentas contables de la
empresa. Todo asiento, balance y declaración se construye sobre estas cuentas.
En Contafácil el contador administra el árbol de cuentas (crear/editar/eliminar
subcuentas, activar/inactivar) y define en parámetros las cuentas por defecto
que usan ventas, compras, IVA y retenciones.

**Qué hay implementado:**

- **Catálogo oficial SCVS completo (NIIF)** — 445 cuentas reales extraídas del
  PDF oficial de la Superintendencia de Compañías (se excluyeron 10 filas de
  relleno `ELIMINADO`). Cada empresa recibe su propia copia editable (no se
  comparte entre empresas):
  - 33 cuentas raíz, hasta 5 niveles, códigos solo numéricos.
  - 259 cuentas de movimiento (imputables) y 186 de agrupación/informativas.
  - Secciones: situación financiera (169), resultado integral (177), flujo de
    efectivo (83) y cambios en el patrimonio (16).
  - Tipos: Activo, Pasivo, Patrimonio, Ingreso, Costo, Gasto, Resultado y
    Orden (estos dos últimos son informativos y nunca imputables).
- **Provisión automática:** al crear una empresa (`prisma/seed.ts`,
  `prisma/crear-usuario.ts` o el alta desde la UI cuando exista) se copian las
  445 cuentas y se precargan 13 de las 14 cuentas por defecto.
  `npm run db:plan-cuentas` completa empresas existentes de forma idempotente.
- **Pestaña «Plan de cuentas»:**
  - Tarjetas de resumen (total, movimiento, agrupación, inactivas).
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
- Preguntas abiertas con L. Almeida: catálogo para RIMPE, exportación en
  formato Super y si «configurar cuentas» incluye más parámetros contables.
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
  proveedores.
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

---

## 7. Declaraciones SRI 🔒 🚧

| | |
|---|---|
| **Ruta** | `/empresa/{id}/declaraciones-sri` |
| **Estado** | 🚧 Cascarón |
| **Código** | `lib/sri.ts` (solo calendario de vencimientos) |

**Para qué sirve (Contafácil):** preparar y presentar las obligaciones
mensuales y anuales del SRI a partir de los datos contables del periodo:

- **Formulario 104 (IVA):** IVA ventas, IVA compras (crédito tributario),
  retenciones de IVA, impuesto a pagar o crédito a favor.
- **Formulario 103 (Retenciones en la fuente de renta):** retenciones
  practicadas por la empresa.
- **DIMM:** declaración de impuesto a la renta de personas naturales y
  establecimientos permanentes.
- **Declaraciones sustitutivas** y control de fechas de vencimiento (hoy ya se
  calcula el vencimiento por 9.º dígito del RUC en el dashboard).

**Pendiente:** todo el cálculo a partir de ventas/compras/retenciones y la
exportación de los formularios.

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

---

## 10. Informes 🚧

**Para qué sirve (Contafácil):** reportes de salida para el contador y el
cliente, casi todos con filtro por periodo y exportación a Excel/PDF. Todos son
cascarón; los balances y libros dependen del núcleo contable.

| Item | Slug | Para qué sirve | Depende de |
|---|---|---|---|
| Listado facturación | `informes/listado-facturacion` | Listado de ventas por periodo con totales y filtros. | Ventas (datos ya existen) |
| Listado compras | `informes/listado-compras` | Listado de compras por periodo con totales y filtros. | Compras (datos ya existen) |
| Gastos deducibles | `informes/gastos-deducibles` | Gastos deducibles y no deducibles del periodo para renta. | Gastos (datos ya existen) |
| Balances | `informes/balances` | Balance general y estado de resultados. | Libro diario |
| Evol. patrimonio | `informes/evolucion-patrimonio` | Evolución del patrimonio periodo a periodo. | Libro diario |
| Libros diarios | `informes/libros-diarios` | Libro diario consolidado del periodo. | Libro diario |
| Retención ventas | `informes/retenciones-ventas` | Retenciones aplicadas en ventas. | Retenciones |
| Retención compras | `informes/retenciones-compras` | Retenciones aplicadas en compras. | Retenciones |

---

## 11. Soporte 🚧

| | |
|---|---|
| **Ruta** | `/empresa/{id}/soporte` |
| **Estado** | 🚧 Cascarón |

**Para qué sirve:** centro de ayuda, tutoriales y contacto con soporte. Sin
lógica de negocio; puede abordarse al final o enlazarse a documentación externa.

---

## 12. Comprobantes SRI — bandeja de recibidos y emitidos (NUEVO, requerimiento R4)

> Requerimiento de L. Almeida: «Hacer una ventana, donde se carguen todos los
> comprobantes recibidos y emitidos por tipos que se automatice desde el SRI
> donde indique el estado / Anulado / Nota de Crédito, y luego pase por la
> siguiente fase a procesar y la siguiente a contabilizado».
> Detalle completo en [`requerimientos-cliente.md`](./requerimientos-cliente.md).

| | |
|---|---|
| **Ruta propuesta** | `/empresa/{id}/comprobantes-sri` (nueva entrada de menú; no está aún en `lib/menu.ts`) |
| **Rol** | Contador (procesar/contabilizar) y cliente (lectura) |
| **Estado** | 🚧 Por construir (hoy no existe modelo ni pantalla) |

**Para qué sirve:** centralizar en una sola ventana todos los comprobantes
electrónicos **recibidos y emitidos** por la empresa, cargados automáticamente
desde el SRI (o por importación de XML mientras se integra el SRI),
clasificados por tipo (factura, nota de crédito, nota de débito, retención,
guía de remisión, liquidación de compra, nota de venta) y con su estado del
SRI (vigente, **anulado**, **nota de crédito**). Cada comprobante avanza por
tres fases:

1. **Recibido** — llegó desde el SRI / se importó el XML.
2. **Procesado** — validado y clasificado: se identifica el proveedor/cliente,
   se vincula o crea la Compra/Venta, se calculan retenciones y queda listo.
3. **Contabilizado** — se generó el asiento contable; queda bloqueado y
   consultable con el icono «Ver» (R3).

**Pendiente:** todo (modelo de datos del comprobante SRI con clave de acceso,
tipo, estado SRI y fase del flujo; bandeja con filtros; importación XML;
integración con los web services SOAP del SRI con certificado `.p12`; manejo
de anulados y notas de crédito como ajuste/reverso).

---

## 13. Transversales (no están en el menú)

| Pieza | Dónde | Estado | Para qué sirve |
|---|---|---|---|
| Login | `/login`, `app/actions/auth.ts`, `components/login-form.tsx` | ✅ | Correo + clave (bcrypt), botón «Entrar al modo demo», sesión JWT (`jose`) en cookie `httpOnly` de 7 días, logout. |
| Protección optimista | `proxy.ts` | ✅ | Redirige a `/login` si no hay cookie de sesión. |
| Auth y aislamiento | `lib/auth.ts` | ✅ | `requireUsuario()`, `requireEmpresa()`: valida membresía a la empresa de la URL y expone `esContador`. Toda acción y consulta filtra por `empresaId`. |
| Selector de empresa | `/empresas` | ✅ | Lista las empresas del usuario con su rol y enlaza al dashboard. |
| AppShell | `components/app-shell.tsx` | ✅ | Sidebar colapsable con el menú completo, buscador `Ctrl+K`, breadcrumb, tema claro/oscuro, selector de empresa y usuario. |
| Base de datos | `prisma/schema.prisma` | ✅ | `Empresa`, `Usuario`, `Membresia`, `Cliente`, `Proveedor`, `Venta`, `Compra`, `Gasto`, `CuentaContable`, `ParametroCuenta`, `CentroCosto`, `Asiento`, `AsientoDetalle`. PostgreSQL 16 + Prisma 6. Migraciones: `init`, `plan_cuentas_scvs`, `nucleo_contable`. |
| Datos demo | `prisma/seed.ts` | ✅ | Resiembra determinista: 2 empresas (cada una con las 445 cuentas SCVS y 13 cuentas por defecto), 2 usuarios, 309 ventas, 254 compras, 96 gastos, sin asientos (se generan desde «Generar diarios» o al contabilizar). Limpia también asientos, detalles y centros de costo al resembrar. |
| Reglas contables | `lib/reglas-contables.ts` | ✅ | Client-safe: labels de origen/estado/forma de pago, `formatearNumeroAsiento`, categorías de gasto y `CUENTA_GASTO_POR_CATEGORIA`, usos de cuentas por defecto. |
| Generador de asientos | `lib/contabilidad/generador.ts` | ✅ | Reglas venta/compra/gasto, validación de cuentas/centros, inserción transaccional, generación por lote, pendientes, revisión de configuración y conteo de documentos sin asiento. |
| Vistas de documentos | `lib/documentos.ts` + `components/ver-documento.tsx` | ✅ | View-models de solo lectura (`vistaVenta`, `vistaCompra`, `vistaGasto`, `vistaAsiento`) y ventana modal «Ver» (R3) con comprobante, montos y asiento. |
| Provisión plan de cuentas | `prisma/provisionar-plan-cuentas.ts` (`npm run db:plan-cuentas`) | ✅ | Copia idempotente del catálogo SCVS y de las cuentas por defecto para empresas ya existentes. |
| Alta de usuarios reales | `prisma/crear-usuario.ts` | ✅ | CLI para crear empresa + usuario + membresía (contador o cliente) en producción. |
| Despliegue | `Dockerfile`, `docker-compose*.yml`, `Caddyfile`, `deploy*.sh` | ✅ | VPS con Docker Compose, Caddy (HTTPS automático), backups `pg_dump` diarios y modo «compartido» para convivir con otro proyecto en el mismo VPS. |
| Validación | Zod en `app/actions/*.ts` | ✅ | Esquemas por formulario con mensajes en español. |
| Zona horaria | `lib/tiempo.ts`, `lib/format.ts` | ✅ | El mes contable se calcula en `America/Guayaquil`; formato de moneda/fechas de Ecuador. |
