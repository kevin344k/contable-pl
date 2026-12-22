# Requerimientos del cliente / socia

Fuente: mensajes de **L. Almeida** (WhatsApp, 22-12-2026). Estos requerimientos
priorizan y amplían el roadmap.

**Estado (22-12-2026):** **R1** (plan de cuentas SCVS + configuración de
cuentas) y **R3** (icono «Ver» + detalle del comprobante y su asiento) están
**implementados**, y el **núcleo contable** (Fase 2.2–2.4: centros de costo,
libro diario/mayor, generador de diarios y asiento manual) quedó operativo — ver
el detalle en cada sección y en [`bitacora.md`](./bitacora.md). **R2 y R4**
siguen pendientes de implementar y conservan sus preguntas abiertas.

## Resumen

| # | Requerimiento | Módulo(s) donde impacta | Fase del roadmap | Estado |
|---|---|---|---|---|
| R1 | Plan de cuentas en base a la Superintendencia de Compañías + configurar cuentas | Contabilidad → Plan de cuentas · Administración → Parámetros | Fase 2 | ✅ Implementado (22-12-2026) |
| R2 | Porcentajes de retención configurables | Contabilidad → Retenciones · Compras / Ventas | Fase 3 | 📝 Pendiente |
| R3 | Icono «Ver» en documentos contabilizados para confirmar el registro | Ventas, Compras, Gastos · Libro diario | Fase 2 (rápido) | ✅ Implementado (22-12-2026) |
| R4 | Ventana de comprobantes recibidos y emitidos desde el SRI, por tipo, con estados (Anulado / Nota de Crédito) y flujo Recibido → Procesado → Contabilizado | Nuevo módulo «Comprobantes SRI» | Fases 2–3 (base) y 6 (integración SRI) | 📝 Pendiente |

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

---

## R2 — Porcentajes de retención

> «Los porcentajes de Retención»

**Interpretación:** el sistema debe tener una tabla/configuración de
**porcentajes de retención de renta e IVA** (por tipo de bien o servicio,
según la tabla del SRI) que alimente el cálculo automático al registrar compras
y ventas y al emitir comprobantes de retención.

**Alcance propuesto:**

1. **Catálogo de tipos de retención** configurable (solo contador):
   - Código, descripción, impuesto (`RENTA` / `IVA`), porcentaje, vigencia
     desde/hasta, activo.
   - Valores iniciales precargados según la tabla vigente del SRI (por
     ejemplo, renta: bienes, servicios, honorarios profesionales,
     arrendamiento; IVA: 10 %, 20 %, 30 %, 70 %, 100 % según el tipo de
     contribuyente).
2. **Cálculo automático** de la retención en Compras (retención que emite la
   empresa al proveedor) y en Ventas (retención que le practican a la
   empresa), usando base × porcentaje, con opción de editarla.
3. **Vigencia**: si cambia un porcentaje, los documentos anteriores conservan
   el porcentaje con el que se registraron.
4. Base para los **comprobantes de retención** (emitidos/recibidos) y para
   ATS, 103 y 104.

**Dependencias:** Plan de cuentas (R1) para contabilizar las retenciones.

**Criterios de aceptación propuestos:**

- El contador puede ver, crear y editar tipos de retención con su porcentaje.
- Al registrar una compra/venta el sistema sugiere la retención correcta y
  guarda el porcentaje aplicado.
- Los reportes de retenciones cuadran con los valores guardados.

**Preguntas para confirmar con L. Almeida:**

- ¿Los porcentajes se **precargan del SRI** y solo se editan, o el contador
  los administra por completo?
- ¿Necesitan manejar **vigencias por año** (los porcentajes cambian con
  frecuencia)?
- ¿Qué tipos de retención usan en su operación habitual?
- ¿La retención de IVA depende del tipo de contribuyente del proveedor
  (10/20/30/70/100 %)?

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

## R4 — Ventana de comprobantes recibidos y emitidos desde el SRI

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
     recibidos y emitidos) usando el certificado de firma electrónica `.p12`
     del contribuyente + su clave.
   - Alternativa mientras tanto: carga de XML/CSV descargados del portal del
     SRI (misma bandeja).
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

**Criterios de aceptación propuestos:**

- Los comprobantes recibidos y emitidos aparecen en la bandeja agrupados por
  tipo, con su estado del SRI.
- Un comprobante avanza Recibido → Procesado → Contabilizado y en cada fase se
  ve en qué estado está.
- Anulados y notas de crédito se muestran con su estado y no se contabilizan
  como una compra/venta normal.
- Un comprobante contabilizado se puede revisar con el icono «Ver».

**Preguntas para confirmar con L. Almeida:**

- ¿La carga debe ser **automática desde el SRI** (web services con
  certificado `.p12`) desde el inicio, o se acepta primero importar XML/CSV y
  automatizar después?
- ¿Ya cuentan con certificado de firma electrónica y credenciales del SRI para
  hacer la consulta?
- «Emitidos»: ¿la empresa emite sus propios comprobantes electrónicos
  (facturación electrónica) o solo se consultan los ya emitidos?
- En la fase **Procesado**, ¿el sistema debe crear automáticamente la
  Compra/Venta y los datos del proveedor/cliente, o es una revisión manual del
  contador?
- ¿Los **anulados** se excluyen por completo y las **notas de crédito**
  revierten el asiento del documento original?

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
4. **R2 — Porcentajes de retención** (tabla configurable + cálculo).
5. **R4 — Bandeja de comprobantes SRI**: primero modelo + bandeja + importación
   XML y flujo de 3 fases; la descarga automática SOAP del SRI cuando esté la
   Fase 6 (firmador/certificado).
6. **Fase 1.1–1.2** (Parámetros de la empresa y Usuarios) y resto de la Fase 2
   (asiento de cierre, índices financieros).
