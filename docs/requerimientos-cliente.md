# Requerimientos del cliente / socia

Fuente: mensajes de **L. Almeida** (WhatsApp, 22-12-2026). Estos requerimientos
priorizan y amplían el roadmap.

**Estado (22-12-2026):** **R1** (plan de cuentas SCVS + configuración de
cuentas), **R2** (porcentajes de retención configurables + cálculo automático
en ventas/compras + reportes), **R3** (icono «Ver» + detalle del comprobante y
su asiento) y **R4** (bandeja de comprobantes del SRI con importación XML/CSV y
flujo Recibido → Procesado → Contabilizado) están **implementados**, y el
**núcleo contable** (Fase 2.2–2.4: centros de costo, libro diario/mayor,
generador de diarios y asiento manual) quedó operativo — ver el detalle en cada
sección y en [`bitacora.md`](./bitacora.md). La descarga automática de
comprobantes **emitidos** del portal SRI por rango de fechas quedó implementada
el 30-12-2026 (día por día, hasta ayer, XML original firmado, usando las
credenciales de SRI en Línea); los **recibidos** siguen por XML/CSV/TXT por el
captcha invisible del portal y el envío/autorización SOAP queda para Fase 6.

## Resumen

| # | Requerimiento | Módulo(s) donde impacta | Fase del roadmap | Estado |
|---|---|---|---|---|
| R1 | Plan de cuentas en base a la Superintendencia de Compañías + configurar cuentas | Contabilidad → Plan de cuentas · Administración → Parámetros | Fase 2 | ✅ Implementado (22-12-2026) |
| R2 | Porcentajes de retención configurables | Contabilidad → Retenciones · Compras / Ventas | Fase 3 | ✅ Implementado (22-12-2026) |
| R3 | Icono «Ver» en documentos contabilizados para confirmar el registro | Ventas, Compras, Gastos · Libro diario | Fase 2 (rápido) | ✅ Implementado (22-12-2026) |
| R4 | Ventana de comprobantes recibidos y emitidos desde el SRI, por tipo, con estados (Anulado / Nota de Crédito) y flujo Recibido → Procesado → Contabilizado | Nuevo módulo «Comprobantes SRI» | Fases 2–3 (base) y 6 (integración SRI) | ✅ Base implementada (22-12-2026); descarga automática de emitidos (30-12-2026); recibidos por XML/CSV/TXT y SOAP de envío pendientes |

### Respuestas de L. Almeida (22-12-2026) y qué se hizo

| Pregunta | Respuesta | Decisión / implementación |
|---|---|---|
| 1. ¿Catálogo completo SCVS (NIIF) o simplificado? ¿RIMPE usa otro? | «Simplificado para que se pueda modificar o agregar cuentas» | **Plan simplificado** por defecto (81 cuentas base derivadas del SCVS, incluidas las 13 cuentas por defecto y las cuentas de gasto del generador; editable, con subcuentas propias). El **catálogo SCVS completo (445 cuentas)** queda como plantilla opcional: se puede cargar desde el Plan de cuentas con «Cargar plan completo SCVS» (agrega solo las que faltan, conserva cuentas propias/configuración) o al crear empresa con `--plan COMPLETO_SCVS`. **Pendiente confirmar** si RIMPE usa el mismo plan simplificado. |
| 2. ¿Porcentajes precargados y editables o totalmente configurables? ¿Vigencia por año? | «Precargados y configurables para crear nuevos por cambios tributarios» | **Ya cumplía R2**: 9 tipos base precargados, editables y desactivables, con vigencia desde/hasta y creación de tipos propios. Sin cambios de fondo; validar con ella los códigos/porcentajes base. |
| 3. ¿El «Ver» muestra solo el comprobante o también el asiento? | «Comprobante y Asiento» | **Ya implementado (R3/R4)**: la ventana «Ver» muestra comprobante, montos, retenciones y el asiento contable con badge «Cuadra». Sin cambios. |
| 4. ¿Descarga automática desde el SRI o XML/CSV primero? ¿Tienen certificado `.p12`? | «Sí» | La bandeja ya carga XML/CSV (también desde **Firma electrónica**) y se agregó la subida del certificado `.p12` cifrado por empresa. Se aclaró que el `.p12` es la firma electrónica y que la descarga automática usa credenciales de **SRI en Línea**; queda en Fase 6 a la espera de coordenar usuario/clave y ambiente (pruebas/producción). |
| 5. ¿«Procesado» crea automáticamente la compra/venta o lo revisa el contador? | «Se ajusta cuando ya esté para contabilizar» | Implementado el **ajuste del borrador antes de contabilizar**: en la bandeja, un comprobante PROCESADO tiene «Revisar» (modal *Revisar y contabilizar*) con tercero, subtotal, IVA, retenciones R2, forma de pago, sustento/deducible o tipo de ingreso precargados y editables, y botones **Guardar ajustes** (sigue PROCESADO) o **Guardar y contabilizar** (guardar + asiento en una transacción). El borrador nace al procesar y se ajusta cuando está listo para contabilizar. |

---

## R1 — Plan de cuentas en base a la Super y configuración de cuentas

> «Con esta presentación ya la podremos promocionar a mi cliente, solo hay q
> darle el desarrollo de la funcionalidad, por ejemplo crear el plan de cuentas
> en base a la Super q es muy necesario, configurar las cuentas»

**Interpretación:** el plan de cuentas de cada empresa debe partir del
**catálogo oficial de la Superintendencia de Compañías, Valores y Seguros
(SCVS)**, no de un catálogo genérico inventado. Además, el contador debe poder
**configurar las cuentas** (personalizarlas y definir cuáles usa el sistema
para contabilizar automáticamente).

**Alcance propuesto:**

1. **Catálogo base SCVS precargado** con la estructura jerárquica oficial
   (grupo → subgrupo → cuenta → subcuenta), código, nombre y naturaleza
   (activo, pasivo, patrimonio, ingreso, gasto).
2. Al crear una empresa (o al activar contabilidad) se **copia el catálogo
   base** a su plan de cuentas editable; no se comparte entre empresas.
3. **Configurar cuentas:**
   - Activar/desactivar cuentas, crear subcuentas, editar nombres (respetando
     códigos únicos por empresa).
   - **Mapeo de cuentas por defecto** para el generador de asientos: cuentas de
     ventas, IVA en ventas, compras, IVA en compras, retenciones, cuentas por
     cobrar/pagar, caja/bancos, gastos, etc. (se guarda en Parámetros de la
     empresa).
4. Validaciones: cuentas imputables vs. de agrupación, cuentas de movimiento
   obligatorias al contabilizar.

**Dependencias:** ninguna; es la base de todo el núcleo contable.

**Criterios de aceptación propuestos:**

- Una empresa nueva nace con el plan de cuentas de la Super cargado.
- El contador puede configurar las cuentas por defecto y el generador de
  asientos las respeta.
- No se puede contabilizar contra una cuenta inactiva o de agrupación.

**Preguntas para confirmar con L. Almeida:**

- ~~¿Se carga el catálogo **completo** de la Super (NIIF) o una versión
  simplificada/resumida?~~ **Resuelto:** se usa el **catálogo completo oficial
  de la SCVS (NIIF)** — ver estado de implementación.
- ¿Las empresas RIMPE usan el mismo catálogo u otro? *(abierta)*
- ¿Se necesita exportar el plan de cuentas en el formato de la Super? *(abierta)*
- «Configurar las cuentas»: ¿es solo el mapeo de cuentas por defecto o también
  quieren una pantalla de parámetros contables por empresa? *(abierta)*

### Estado de implementación (22-12-2026) ✅

**Decisión confirmada:** se usa el **catálogo completo oficial de la SCVS
(NIIF)**, no una versión simplificada.

- **Fuente:** PDF oficial «PLAN DE CUENTAS» de la Superintendencia de
  Compañías, Valores y Seguros:
  `https://appscvsmovil.supercias.gob.ec/guiasUsuarios/images/guias/info_fin/otros/PLAN%20DE%20CUENTAS.pdf`.
- **Catálogo extraído:** **445 cuentas reales** en `lib/catalogo-scvs.ts`
  (se excluyeron 10 filas de relleno del PDF llamadas literalmente
  `ELIMINADO`: 1020501, 30403, 30404, 520120, 52012302–52012305, 520127,
  520211). Códigos solo numéricos, ordenados en pre-orden de árbol, hasta 5
  niveles; 33 raíces; 259 cuentas de movimiento (imputables).
  - Secciones: Situación financiera 169, Resultado integral 177, Flujo de
    efectivo 83, Cambios en el patrimonio 16.
  - Tipos: Orden 99, Gasto 93, Activo 92, Pasivo 50, Resultado 31, Costo 29,
    Patrimonio 27, Ingreso 24. Los tipos `RESULTADO` y `ORDEN` son cuentas
    informativas (no imputables) de los estados de flujo y cambios en el
    patrimonio.
- **Modelo Prisma** (migración `20261222154627_plan_cuentas_scvs`):
  - `CuentaContable`: `empresaId`, `codigo` (único por empresa), `nombre`,
    `tipo` (`TipoCuenta`), `naturaleza` (`DEUDORA`/`ACREEDORA`), `seccion`
    (`SeccionScvs`), `nivel`, jerarquía `padreId`/`hijas`, `imputable`,
    `activa`, `esBase` (cuenta del catálogo SCVS) y columnas de trazabilidad
    `signoScvs`/`tipoScvs`.
  - `ParametroCuenta`: mapeo de cuentas por defecto, único por
    `[empresaId, uso]` (`UsoCuenta`, 14 usos).
- **Provisión:** al crear una empresa se copian las 445 cuentas y se crean las
  asignaciones por defecto (`lib/catalogo-cuentas.ts`, usado por
  `prisma/seed.ts` y `prisma/crear-usuario.ts`). Para empresas ya existentes:
  `npm run db:plan-cuentas` (idempotente; en local se ejecutó y ambas empresas
  demo quedaron con 445 cuentas y 13 asignaciones).
- **Reglas de configuración:**
  - Las cuentas del catálogo SCVS (`esBase = true`) no se eliminan; se pueden
    editar (nombre e imputable) y desactivar.
  - Las subcuentas propias se crean bajo una cuenta padre activa, heredan
    tipo, naturaleza y sección, y su código (solo dígitos) debe empezar con el
    código del padre. El sistema sugiere el siguiente código libre
    (`siguienteCodigoHijo`: 10101 → 1010101; 5101 → 510113).
  - Al crear la primera subcuenta, el padre pasa automáticamente a agrupación
    (`imputable = false`).
  - Validaciones de servidor: código duplicado, código que es prefijo de una
    cuenta existente, código cuyo prefijo existente más largo no es el padre
    elegido; no se puede desactivar con subcuentas activas ni si está asignada
    en cuentas por defecto; no se puede activar si el padre está inactivo; no
    se puede eliminar una cuenta con hijas o asignada; no se puede quitar
    «imputable» si está asignada.
- **Cuentas por defecto (14 usos, 13 precargadas):**

  | Uso | Cuenta SCVS sugerida |
  |---|---|
  | Cuentas por cobrar clientes | 101020502 |
  | Cuentas por pagar proveedores | 2010301 |
  | Caja general | 10101 |
  | Bancos locales | 10101 |
  | Ingresos por venta de bienes | 4101 |
  | Ingresos por prestación de servicios | 4102 |
  | IVA en ventas por pagar | 2010701 |
  | IVA en compras (crédito tributario) | 1010501 |
  | Retención de IVA a clientes | 1010501 |
  | Retención de renta a clientes | 1010502 |
  | Retención de IVA a proveedores | 2010701 |
  | Retención de renta a proveedores | 2010701 |
  | Inventario de mercadería | 1010306 |
  | Costo de ventas | — (crear subcuenta bajo 5101, p. ej. 510113) |

  El catálogo SCVS no trae una cuenta única de costo de ventas: la pestaña
  «Cuentas por defecto» ofrece el atajo «Crear subcuenta bajo 5101» y luego
  permite asignarla. Si una asignación guardada queda obsoleta (cuenta
  inactiva, no imputable o de tipo incorrecto), la pantalla lo advierte y el
  guardado la rechaza hasta corregirla.
- **Pantalla:** `app/(app)/empresa/[empresa]/contabilidad/cuentas-contables`
  (solo contador; el rol `CLIENTE` recibe 404) con `components/plan-cuentas.tsx`:
  - Pestaña **Plan de cuentas**: árbol expandible/contraíble, búsqueda sin
    tildes por código o descripción, filtros por tipo/sección/estado/imputable,
    tarjetas de resumen, alta/edición en panel lateral, activar/desactivar y
    eliminar con confirmación.
  - Pestaña **Cuentas por defecto**: selectores agrupados, sugerencia SCVS,
    «Usar sugerida», avisos de asignaciones obsoletas y contador de
    configuradas.
- **Verificación:** `tsc`, `lint`, `build` y pruebas e2e con Playwright sobre
  la empresa demo 4 (crear/editar/desactivar/eliminar subcuentas, validaciones
  de código, guardas, mapeo de cuentas por defecto y restauración del estado).
  HTTP: contadora 200, cliente 404, sin sesión 307 a `/login`.

**Criterios de aceptación — cerrados (22-12-2026):**

- Una empresa nueva nace con el plan de cuentas de la Super cargado (445
  cuentas + 13 cuentas por defecto; probado con `prisma/crear-usuario.ts`).
- El generador de asientos **lee `ParametroCuenta`** para ventas (clientes,
  caja/banco, ventas de bienes/servicios, IVA ventas, retenciones) y compras
  (proveedores, caja/banco, inventario, IVA compras, retenciones), y usa las
  cuentas SCVS de gasto por categoría. Se verificó con el lote de 334 asientos
  de la empresa demo 4 y 318 de la empresa 3.
- **No se puede contabilizar contra una cuenta inactiva o de agrupación:** el
  generador valida cada cuenta por defecto (activa, imputable y del tipo
  correcto) y `insertarAsiento` revalida cada línea del asiento (cuenta de la
  empresa, activa, imputable y centro de costo activo). Probado desactivando
  «Caja general» (10101): contabilizar una venta devuelve error claro, hace
  rollback (la venta no se crea) y sugiere guardarla como Pendiente; al
  reactivarla se contabiliza correctamente. Lo mismo aplica al asiento manual.
- La configuración también se valida al guardar «Cuentas por defecto» (una
  asignación obsoleta se rechaza en la pantalla).

Ver detalle del generador en [`modulos.md`](./modulos.md) §6.4 y la jornada de
verificación en [`bitacora.md`](./bitacora.md).

**Ajuste por respuesta de L. Almeida (22-12-2026): plan simplificado por
defecto.** Se agregó `Empresa.planCuentas` (enum `SIMPLIFICADO` |
`COMPLETO_SCVS`, migración `20261222225706_plan_simplificado`) y la plantilla
`lib/plan-simplificado.ts` con **81 cuentas base** derivadas del catálogo SCVS
(incluye las 13 cuentas por defecto, las 7 cuentas de gasto del generador y la
cuenta base `510113 COSTO DE VENTAS`). Empresas nuevas y demo nacen con el plan
simplificado (editable: renombrar, desactivar, crear subcuentas propias). Desde
Contabilidad → Plan de cuentas se muestra la plantilla actual y, si es
simplificada, el botón **«Cargar plan completo SCVS»** amplía al catálogo
oficial de 445 cuentas agregando solo las faltantes (conserva cuentas propias,
nombres editados, estados y `ParametroCuenta`); por CLI se elige al crear la
empresa con `--plan SIMPLIFICADO|COMPLETO_SCVS`. Verificado con `plan-e2e.mjs`
(32 ✓) y con el generador de asientos sobre el plan simplificado (e2e R4 116 ✓,
R2 109 ✓, núcleo 135 ✓). **Pendiente confirmar con ella:** si RIMPE usa el mismo
plan simplificado y si el plan completo debe quedar como opción o solo como
ampliación.

---

## R2 — Porcentajes de retención ✅ (implementado 22-12-2026)

> «Los porcentajes de Retención»

**Interpretación:** el sistema debe tener una tabla/configuración de
**porcentajes de retención de renta e IVA** (por tipo de bien o servicio,
según la tabla del SRI) que alimente el cálculo automático al registrar compras
y ventas y al emitir comprobantes de retención.

**Alcance implementado:**

1. **Catálogo de tipos de retención** configurable (solo contador) en
   `contabilidad/retenciones`:
   - Modelo `TipoRetencion` (migración `20261222213557_retenciones` y
     `20261224000233_casillero_retenciones`): `empresaId`, `codigo` (casillero),
     `descripcion`, `ImpuestoRetencion` (`RENTA` / `IVA`, opcional),
     `porcentaje` (Decimal 5,2 opcional), `vigenciaDesde`, `vigenciaHasta`,
     `activo`, `esBase`; único `[empresaId, codigo]`.
   - **32 casilleros base precargados por empresa** (listado oficial enviado
     por la contadora, editables): `302`, `303`, `303A`, `304`, `304A`, `307`,
     `308`, `309`, `310`, `311`, `312`, `312A`, `312C`, `314`, `319`, `320`,
     `322`, `323`, `323Q`, `324`, `332`, `332B`, `333`, `334`, `343`, `343B`,
     `344`, `3440`, `346`, `501`, `349` y `3481`. El impuesto queda vacío
     (`null`) para asignarlo luego y los casilleros sin porcentaje se muestran
     como «Por definir». La provisión es idempotente
     (`lib/catalogo-retenciones.ts`), se ejecuta al crear empresas (seed /
     `crear-usuario.ts`) y para empresas existentes con
     `npm run db:retenciones` (también la corre `db:plan-cuentas`).
   - CRUD en `app/actions/retenciones.ts` (Zod + `requireEmpresa`, solo
     `CONTADOR`): crear, editar, activar/desactivar, eliminar; casillero en
     mayúsculas y único por empresa (case-insensitive); porcentaje `>= 0` y
     `<= 100` (o vacío); vigencia `desde <= hasta`; el impuesto no se puede
     cambiar si ya estaba asignado y el tipo ya se usó en documentos; **los
     tipos base no se eliminan** (solo editar/desactivar) y un tipo usado
     tampoco se elimina (se sugiere desactivar).
   - Pantalla `contabilidad/retenciones` (`components/tipos-retencion.tsx`):
     pestañas **Catálogo de tipos**, **Retenciones en ventas** y
     **Retenciones en compras**, con modal de alta/edición, estado, vigencia y
     contador de usos. El rol `CLIENTE` recibe 404 en la página (es
     `soloContador`), pero sí puede leer los informes de su empresa.
2. **Cálculo automático** en Compras y Ventas:
   - `FormVenta` y `FormCompra` muestran selectores de **tipo de retención de
     renta** (base = subtotal) y **de IVA** (base = IVA) con los tipos activos
     de la empresa. Al elegir un tipo se sugiere `base × porcentaje`
     redondeado a 2 decimales; si cambia la base (subtotal/IVA) la sugerencia
     se recalcula mientras el monto no se haya editado a mano. El usuario
     puede **editar el monto**; el resumen muestra porcentajes, retenciones y
     neto a cobrar/pagar.
   - El servidor **revalida** el tipo (`lib/catalogo-retenciones.ts`):
     pertenece a la empresa, corresponde al impuesto, está activo y está
     vigente a la fecha del comprobante (si no, error claro y no guarda).
     Guarda en `Venta`/`Compra`: `retRentaTipoId` / `retIvaTipoId` (FK
     `SetNull`) y la «foto» del porcentaje aplicado `retRentaPct` /
     `retIvaPct`. Editar o desactivar el tipo después **no altera** los
     documentos ya registrados.
3. **Vigencia histórica:** los documentos conservan su porcentaje aplicado
   aunque el catálogo cambie; la ventana «Ver» (R3) muestra el tipo y el
   porcentaje (`Retención en la fuente (renta) (303 · 10%)`).
4. **Reportes de retenciones** (`components/reporte-retenciones.tsx`),
   disponibles en las pestañas de Retenciones y en `informes/retenciones-ventas`
   e `informes/retenciones-compras` (también para el cliente):
   - Tarjetas de documentos con retención, retención de renta, retención de
     IVA y total retenido; filtros por comprobante/tercero y rango de fechas;
     **resumen por tipo de retención** (código, descripción, %, documentos,
     base y monto) y detalle por documento con subtotal, IVA, montos retenidos,
     porcentaje y tipo.
   - Todos los totales se calculan sobre `retRenta`, `retIva`, `retRentaPct`
     e `retIvaPct` guardados en cada documento (y los tipos enlazados), por lo
     que **reconcilian** con el histórico aunque el catálogo se edite.
   - El seed demo asigna tipos y porcentajes coherentes a los documentos con
     retención (ventas: 307 1 % y 725 30 %; compras: 304 2 % y 725 30 %).
5. Base para los **comprobantes de retención** (emitidos/recibidos), ATS, 103
   y 104: el catálogo, los porcentajes guardados y los reportes ya están; el
   comprobante de retención como documento y su XML quedan para la siguiente
   iteración de Fase 3.

**Dependencias:** Plan de cuentas (R1) para contabilizar las retenciones (el
generador ya usa `retRenta`/`retIva` de cada documento sin cambios).

**Criterios de aceptación — cerrados (22-12-2026):**

- El contador **ve, crea y edita** tipos de retención con su porcentaje (y
  vigencia/estado); se verificó el catálogo base de 9 tipos y el CRUD completo
  con validaciones (código duplicado, vigencia inválida, base no eliminable,
  tipo usado no eliminable, impuesto bloqueado si tiene usos).
- Al registrar una **venta o compra** el sistema sugiere la retención correcta
  (`1000 × 10 % = 100.00`; `150 × 30 % = 45.00`; `1000 × 2 % = 20.00`;
  `150 × 15 % = 22.50`), permite editarla (`99.99`) y **guarda el porcentaje
  aplicado** junto con el tipo; rechaza tipos inactivos, vencidos o de otro
  impuesto. Cambiar el porcentaje del catálogo después no modifica los
  documentos ni los reportes históricos.
- Los **reportes de retenciones** de ventas y compras cuadran con los valores
  guardados en base (`retRenta`, `retIva`, `retRentaPct`, `retIvaPct`): se
  contrastaron tarjetas, resumen por tipo, detalle y totales contra consultas
  SQL, incluidos filtros por comprobante y fecha.
- **Verificación:** `npx tsc --noEmit`, `npm run lint` y `npm run build` OK;
  e2e R2 `r2-e2e.mjs`: **109 comprobaciones ✓, 0 errores de consola**; la
  regresión `nucleo-e2e.mjs` sigue en **135 ✓**. Detalle en
  [`bitacora.md`](./bitacora.md) sesión 5 y [`entorno-local.md`](./entorno-local.md).

**Respuesta de L. Almeida (22-12-2026):** «Precargados y configurables para
crear nuevos por cambios tributarios». Coincide con lo implementado (9 tipos
base precargados y editables/desactivables + creación de tipos propios +
vigencias desde/hasta). Queda validar con ella los códigos y porcentajes base
cargados (son referenciales) y si la retención de IVA depende del tipo de
contribuyente del proveedor (hoy se elige entre 10/20/30/70/100 %).

---

## R3 — Icono «Ver» en «Contabilizado»

> «Aqui donde dice contabilizado : agregar el icono de ver para confirmar que
> este bien registrado»

**Interpretación:** en las tablas donde hoy aparece el estado
**«Contabilizada»** (Ventas, Compras y también Gastos), agregar un icono de
**ojo («Ver»)** que abra el detalle del documento para que el contador
confirme que quedó bien registrado (comprobante, montos, retenciones y, cuando
exista, el asiento contable generado).

**Alcance propuesto:**

1. Icono «Ver» (ojo) en la columna de acciones, visible al menos cuando el
   estado es `CONTABILIZADA` (y idealmente también en `PENDIENTE`/`ANULADA`
   para consultar sin editar).
2. Abre una **ventana/modal o página de detalle** (solo lectura) con:
   - Datos del comprobante: tipo, número, fecha, cliente/proveedor,
     observación.
   - Montos: subtotal, IVA, retenciones, total.
   - Si está contabilizada: **asiento contable** asociado (fecha, cuentas,
     debe, haber, total, cuadre).
3. Desde el detalle no se modifica nada; confirma y cierra.

**Dependencias:** el detalle del comprobante se puede hacer ya; la parte del
asiento contable se completa con el Libro diario / generador de diarios
(Fase 2).

**Criterios de aceptación propuestos:**

- En estado «Contabilizada» aparece el icono «Ver» junto a las acciones
  existentes.
- El detalle muestra el comprobante y su asiento, y el asiento cuadra
  (debe = haber).
- El cliente (solo lectura) también puede ver el detalle, sin acciones.

**Preguntas para confirmar con L. Almeida:**

- ~~¿El «Ver» debe mostrar solo el comprobante o también el asiento contable?~~
  **Resuelto:** muestra el comprobante y, cuando existe, el asiento contable.
- ~~¿Debe estar disponible en todos los estados o solo en «Contabilizado»?~~
  **Resuelto:** el icono está disponible en todos los estados (resaltado en
  Contabilizada); en Pendiente/Anulada muestra el comprobante sin asiento.
- ¿Debe permitir imprimir/exportar (PDF) desde esa ventana? *(abierta)*

### Estado de implementación (22-12-2026) ✅

- **Modelo de vista** en `lib/documentos.ts`: `vistaVenta`, `vistaCompra`,
  `vistaGasto` y `vistaAsiento` construyen en servidor los datos de solo
  lectura (incluye `tipoIngreso`/`formaPago` en ventas, `formaPago` en compras
  y gastos, `deducible`, y las líneas del asiento con cuenta, nombre, centro de
  costo, tercero, documento, debe y haber, totales y si cuadra).
- **Componente** `components/ver-documento.tsx` (`VerDocumento`): icono de ojo
  que abre una ventana modal centrada de solo lectura. Accesible:
  `role="dialog"`, `aria-modal`, cierre con Escape, clic en el fondo o botón
  «Cerrar», bloqueo del scroll del fondo, foco devuelto al disparador y foco
  inicial en el botón de cerrar. Secciones:
  1. **Comprobante:** tipo, número, fecha, cliente/proveedor, identificación,
     contacto, tipo de ingreso/forma de pago, deducible, observación,
     registrado.
  2. **Montos:** subtotal, IVA, total del comprobante, retenciones en renta e
     IVA (como importes negativos) y neto a cobrar/pagar.
  3. **Asiento contable:** tabla con las líneas del asiento y badge «Cuadra» /
     «No cuadra»; si el documento está contabilizado pero su asiento aún no se
     ha generado, indica cómo generarlo desde Contabilidad → Generar diarios;
     si está Pendiente o Anulada, explica que no tiene asiento.
- **Dónde aparece:**
  - **Ventas** y **Compras:** última columna «Acciones» (contador) o «Ver»
    (cliente); icono de ojo en todas las filas (primario en Contabilizada,
    atenuado en el resto).
  - **Gastos:** columna «Ver».
  - Las páginas consultan el asiento `CONTABILIZADO` por `origen`/`origenId`
    (VENTA, COMPRA, GASTO) y lo pasan a la vista (`vistaAsiento`).
  - El rol `CLIENTE` ve el mismo detalle en modo lectura, sin acciones de
    escritura.
- **Verificación:** `tsc`, `lint`, `build` y e2e Playwright (R3 y núcleo
  contable). En la venta demo `001-001-000000152` el modal muestra el asiento
  real que cuadra: Debe Clientes $4,051.34 + retenciones $37.00 / $166.49;
  Haber Venta de bienes $3,699.85 + IVA ventas $554.98; total $4,254.83. Se
  verificó también el estado «sin asiento» antes de generar y el mensaje de
  documento pendiente.

**Pendiente:** imprimir/exportar a PDF desde la ventana (pregunta abierta con
L. Almeida).

## R4 — Ventana de comprobantes recibidos y emitidos desde el SRI ✅ (base implementada 22-12-2026)

> «Hacer una ventana , donde se cargen todos los comprobantes recibidos y
> emitidos por tipos que se automatice desde el SRI donde indique el estado /
> Anulado/Nota de Crédito , y luego pase por la siguiente fase a procesar y la
> siguiente a contabilizado»

**Interpretación:** una **bandeja única de comprobantes electrónicos** que se
alimenta automáticamente desde el SRI (recibidos y emitidos), clasificada por
tipo, con el estado del SRI (vigente, **anulado**, **nota de crédito**) y un
flujo interno de tres fases: **Recibido → Procesado → Contabilizado**.

**Alcance propuesto:**

1. **Origen de los comprobantes:**
   - Descarga automática desde los servicios web del SRI (comprobantes
     recibidos y emitidos) usando credenciales de **SRI en Línea**
     (usuario/clave). El certificado `.p12` es la firma electrónica (se usa
     para firmar documentos) y ya se puede subir cifrado por empresa en el
     apartado **Firma electrónica**.
   - Alternativa mientras tanto: carga de XML/CSV descargados del portal del
     SRI (misma bandeja, disponible también desde **Firma electrónica**).
2. **Datos del comprobante:** clave de acceso, tipo (factura, nota de crédito,
   nota de débito, comprobante de retención, guía de remisión, liquidación de
   compra, nota de venta), número, fecha de emisión, RUC emisor y receptor,
   razón social, base imponible, IVA, total, estado del SRI y XML original.
3. **Estados del SRI visibles:** Autorizado/Vigente, **Anulado**, **Nota de
   Crédito** (con su documento relacionado). Los anulados no pasan a
   contabilizado; las notas de crédito se manejan como ajuste/reverso del
   documento original.
4. **Bandeja («ventana») con filtros y pestañas:**
   - Recibidos / Emitidos.
   - Por tipo de comprobante.
   - Por estado del SRI y por fase del flujo.
5. **Flujo de 3 fases:**
   - **Recibido:** el comprobante llegó desde el SRI (o se importó el XML).
     Aún sin validar.
   - **Procesado:** se validó y clasificó: se identifica proveedor/cliente, se
     vincula o crea el documento de Compra/Venta, se calculan retenciones
     (R2) y queda listo para contabilizar.
   - **Contabilizado:** se generó el asiento contable (con las cuentas del
     plan R1 y el mapeo de Parámetros); queda bloqueado y consultable con el
     icono «Ver» (R3).

**Dependencias:** Plan de cuentas y mapeo (R1), porcentajes de retención (R2),
libro diario/generador de diarios (Fase 2) y servicios web del SRI (Fase 6).
La bandeja y su modelo de datos se pueden construir en paralelo con Fase 2
usando importación de XML; la descarga automática SOAP llega con la Fase 6.

**Criterios de aceptación — cerrados (22-12-2026):**

- Los comprobantes recibidos y emitidos aparecen en la bandeja agrupados por
  tipo, con su estado del SRI y filtros por vista (Recibidos / Emitidos /
  Todos), tipo, estado SRI, fase y búsqueda por número/RUC/razón social/clave.
- Un comprobante avanza **Recibido → Procesado → Contabilizado** y en cada
  fase se ve su estado, su documento vinculado y su asiento.
- Anulados y notas de crédito se muestran con su estado: los anulados no se
  pueden procesar ni contabilizar (y si se anula uno procesado se revierte su
  compra/venta pendiente); las notas de crédito se procesan como Compra/Venta
  `NOTA_CREDITO` y su asiento se genera invertido (ajuste/reverso), no como una
  compra/venta normal.
- Un comprobante contabilizado queda bloqueado y se revisa con el icono «Ver»
  (comprobante + documento vinculado + asiento que cuadra).

**Estado de implementación (22-12-2026) ✅**

- **Modelo y migración `20261222220904_comprobantes_sri`:** `ComprobanteSri`
  (`empresaId`, `direccion` RECIBIDO/EMITIDO, enum `TipoComprobanteSri` con
  FACTURA, NOTA_CREDITO, NOTA_DEBITO, COMPROBANTE_RETENCION, GUIA_REMISION,
  LIQUIDACION_COMPRA, NOTA_VENTA; `claveAcceso` único por empresa, `numero`,
  `fechaEmision`, RUC y razón social de emisor/receptor, `baseImponible`, `iva`,
  `total`, enum `EstadoSri` AUTORIZADO/ANULADO/NO_AUTORIZADO, enum
  `FaseComprobante` RECIBIDO/PROCESADO/CONTABILIZADO, `documentoRelacionado`,
  `xml` original, `compraId`/`ventaId` únicos opcionales, `creoDocumento`).
  Relaciones opuestas en `Empresa`, `Venta` y `Compra`.
- **Importación (Fase Recibido):** `lib/sri-xml.ts` parsea XML del SRI
  (factura, nota de crédito/débito, comprobante de retención, guía de remisión,
  liquidación de compra, nota de venta; tolera namespaces, fechas dd/mm/aaaa o
  ISO, totales con `totalImpuesto` de IVA, `numDocModificado` como documento
  relacionado, estado ANULADO/NO AUTORIZADO si viene en el XML) y CSV con
  encabezados (coma o punto y coma). La acción
  `importarComprobantesAction` (`app/actions/comprobantes-sri.ts`) acepta varios
  archivos XML/CSV o XML pegado, clasifica cada comprobante como RECIBIDO o
  EMITIDO comparando emisor/receptor con el RUC de la empresa, rechaza los que
  no corresponden, omite duplicados (misma clave de acceso o mismo
  emisor+número+tipo+dirección) y reporta importados/omitidos/errores por
  archivo o fila. UI: `components/importar-comprobantes-sri.tsx`.
- **Bandeja (`/empresa/{id}/comprobantes-sri`):** nueva entrada de menú
  «Comprobantes SRI» (visible para contador y cliente). Tarjetas de resumen (en
  bandeja con desglose recibidos/emitidos/anulados y conteo por fase), pestañas
  Recibidos/Emitidos/Todos con contadores, filtros GET (texto, tipo, estado SRI,
  fase), tabla con fecha, tipo y número + clave + documento relacionado,
  proveedor/cliente, montos (total + base/IVA), badges de estado SRI y «Nota de
  crédito», badge de fase con el documento vinculado, e icono «Ver». El cliente
  ve la bandeja en solo lectura (sin carga ni acciones).
- **Procesar (Fase Recibido → Procesado):** modal `Procesar comprobante`
  (`components/acciones-comprobante-sri.tsx`) con identificación automática del
  proveedor/cliente por RUC (se vincula si existe o se crea), forma de pago,
  tipo de ingreso en ventas, sustento/deducible en compras y **retenciones R2**
  (tipo de renta sobre la base imponible y de IVA sobre el IVA, con sugerencia
  automática `base × %` y monto editable). Crea la Compra o Venta en estado
  PENDIENTE (o vincula una existente con el mismo número) guardando tipo y
  porcentaje de retención; si el comprobante es guía de remisión o comprobante
  de retención solo se archiva como PROCESADO (sin Compra/Venta ni asiento).
  Valida comprobante autorizado, no anulado, base > 0, total = base + IVA y
  tipos de retención activos/vigentes.
- **Revisar y ajustar antes de contabilizar (respuesta de L. Almeida,
  «se ajusta cuando ya esté para contabilizar»):** los comprobantes en fase
  PROCESADO con Compra/Venta PENDIENTE muestran el botón «Revisar» (icono
  lápiz) que abre el modal **Revisar y contabilizar** con los datos del
  borrador precargados y editables: proveedor/cliente, subtotal, IVA, tipo y
  monto de retención de renta e IVA (con sugerencia automática y monto
  editable), forma de pago, sustento y deducible (compra) o tipo de ingreso
  (venta). Dos acciones: **Guardar ajustes** (actualiza el borrador y mantiene
  PROCESADO) o **Guardar y contabilizar** (actualiza y contabiliza en la misma
  transacción, con rollback si el asiento falla). Los datos del comprobante SRI
  original (base/IVA/total/clave) no se modifican; solo el borrador de la
  Compra/Venta vinculada. También se mantiene el botón rápido «Contabilizar»
  cuando no hace falta ajustar.
- **Contabilizar (Fase Procesado → Contabilizado):** contabiliza la
  Compra/Venta vinculada y genera su asiento en la misma transacción (rollback
  si falla: el comprobante queda PROCESADO y la compra pendiente). El
  comprobante contabilizado queda bloqueado (sin Procesar/Anular/Eliminar).
  «Volver a recibido» revierte un PROCESADO: elimina la Compra/Venta si la creó
  el procesamiento (y está Pendiente) o la desvincula si ya existía. «Anular»
  marca ANULADO y devuelve a RECIBIDO limpiando el vínculo; «Reactivar» vuelve
  a AUTORIZADO; «Eliminar» solo en fase RECIBIDO.
- **Notas de crédito:** se procesan como Compra/Venta con
  `tipoComprobante = NOTA_CREDITO` y el generador invierte debe/haber (se
  extendió `borradorCompra` en `lib/contabilidad/generador.ts`, igual que ya
  hacía `borradorVenta`); `FormCompra` también ofrece Nota de crédito/débito.
  Su asiento queda como reverso del documento original y se muestra con badge
  «Nota de crédito»; el documento relacionado (`numDocModificado`) se guarda y
  se muestra en la bandeja y en la ventana «Ver».
- **Ventana «Ver» (R3 ampliada):** `vistaComprobanteSri` en `lib/documentos.ts`
  reutiliza `VerDocumento` mostrando tipo, número, clave de acceso, emisor y
  receptor, estado SRI, fase, documento relacionado, documento vinculado,
  origen (XML/CSV), montos y el asiento del documento vinculado (con badge
  «Cuadra») o un texto propio según la fase («recibido en la bandeja», «al
  contabilizarlo», «archivado»).
- **Seed demo:** 10 comprobantes SRI por empresa (6 recibidos y 4 emitidos,
  incluyendo factura, nota de crédito con documento relacionado, comprobante de
  retención, guía de remisión y una factura anulada), todos en fase RECIBIDO y
  sin consumir el PRNG (los conteos demo anteriores no cambian).
- **Verificación:** e2e R4 `r4-e2e.mjs`: **116 comprobaciones ✓, `TODO OK`, 0
  errores de consola** (incluye revisar/ajustar borrador con «Guardar ajustes»
  y «Guardar y contabilizar»); e2e de plan `plan-e2e.mjs`: **32 ✓**;
  regresiones R2 (109 ✓) y núcleo contable (135 ✓) OK; `tsc`, `lint` y `build`
  OK. Detalle en [`bitacora.md`](./bitacora.md) sesiones 6 y 7.

**Preguntas para confirmar con L. Almeida (abiertas, no bloquean):**

- ¿La carga debe ser **automática desde el SRI** desde el inicio, o se acepta
  primero importar XML/CSV y automatizar después? — L. Almeida respondió «Sí»,
  tienen certificado `.p12` y credenciales. Se implementó primero **XML/CSV** y
  la subida cifrada del `.p12` (apartado **Firma electrónica**); la descarga
  automática SOAP queda para la Fase 6 con credenciales de SRI en Línea y
  ambiente (pruebas/producción).
- ¿Ya cuentan con certificado de firma electrónica y credenciales del SRI para
  hacer la consulta? — Respuesta: «Sí». Implementado (26-12-2026): el `.p12`
  se sube cifrado y las credenciales de SRI en Línea (usuario, C.I. adicional
  y clave) se guardan cifradas por empresa en **Firma electrónica**, con
  verificación de acceso contra el portal oficial. La descarga masiva
  automática de comprobantes **emitidos** quedó implementada el 30-12-2026
  (rango de fechas, día por día hasta ayer, XML original desde el portal, sin
  captcha). La de **recibidos** sigue pendiente porque el portal del SRI usa un
  captcha invisible que requiere navegador real y no existe un web service
  público para listarlos; se mantiene la carga XML/CSV/TXT mientras se define
  un flujo asistido (extensión/navegador) o proveedor.
- «Emitidos»: ¿la empresa emite sus propios comprobantes electrónicos
  (facturación electrónica) o solo se consultan los ya emitidos? — La bandeja
  soporta ambos (emitidos/recibidos) por importación; falta confirmar el origen.
- En la fase **Procesado**, ¿el sistema debe crear automáticamente la
  Compra/Venta y los datos del proveedor/cliente, o es una revisión manual del
  contador? — Respuesta: «Se ajusta cuando ya esté para contabilizar».
  Implementado: al procesar se identifica/crea el tercero y se genera el
  borrador PENDIENTE; el contador lo revisa y ajusta en el modal **Revisar y
  contabilizar** (tercero, subtotal, IVA, retenciones, forma de pago, sustento,
  deducible, tipo de ingreso) y luego guarda o contabiliza.
- ¿Los **anulados** se excluyen por completo y las **notas de crédito**
  revierten el asiento del documento original? — Implementado: anulados
  bloqueados; notas de crédito generan asiento invertido (reverso) como
  Compra/Venta `NOTA_CREDITO`. Confirmar si además deben modificar el documento
  original en lugar de crear un reverso.

---

## Prioridad sugerida (orden de desarrollo)

1. ~~**R1 — Plan de cuentas Super + configurar cuentas**~~ ✅ **Implementado el
   22-12-2026**; criterios de aceptación cerrados con el generador de asientos.
2. ~~**R3 — Icono «Ver»**~~ ✅ **Implementado el 22-12-2026** (detalle del
   comprobante + asiento contable real; ventana accesible; cliente en solo
   lectura).
3. ~~**Núcleo contable (Fase 2.2–2.4)**: centros de costo, libro diario/mayor,
   generador de diarios y asiento manual~~ ✅ **Implementado el 22-12-2026**
   (ver [`roadmap.md`](./roadmap.md) Fase 2).
4. ~~**R2 — Porcentajes de retención**~~ ✅ **Implementado el 22-12-2026**
   (catálogo configurable con 9 tipos base, cálculo automático en Ventas y
   Compras con porcentaje guardado, y reportes de retención de ventas/compras;
   ver [`modulos.md`](./modulos.md) §6.5).
5. ~~**R4 — Bandeja de comprobantes SRI**~~ ✅ **Base implementada el
   22-12-2026** (modelo + bandeja + importación XML/CSV + flujo de 3 fases +
   notas de crédito como reverso); el certificado `.p12` ya se sube cifrado en
   **Firma electrónica** (24-12-2026) y la descarga automática SOAP del SRI
   queda para la Fase 6 con credenciales de SRI en Línea.
6. **Fase 1.1–1.2** (Parámetros de la empresa y Usuarios) y resto de la Fase 2
   (asiento de cierre, índices financieros); resto de Fase 3 (comprobante de
   retención como documento, ATS, 103/104, anulados con motivo).
