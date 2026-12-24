# Roadmap — completar las funcionalidades (siguiendo Contafácil)

Orden pensado por **dependencias**: cada fase habilita la siguiente. El detalle
de qué hace cada módulo está en [`modulos.md`](./modulos.md).

> **Actualización 22-12-2026:** incorporados los requerimientos de L. Almeida
> ([`requerimientos-cliente.md`](./requerimientos-cliente.md)): plan de cuentas
> en base a la Superintendencia de Compañías + configuración de cuentas (R1),
> porcentajes de retención (R2), icono «Ver» en contabilizados (R3) y bandeja
> de comprobantes recibidos/emitidos desde el SRI con flujo Recibido →
> Procesado → Contabilizado (R4).
>
> **R1 implementado el 22-12-2026** (Fase 2.1): catálogo oficial completo SCVS
> (445 cuentas) + cuentas por defecto (14 usos). Ver [`bitacora.md`](./bitacora.md)
> y [`modulos.md`](./modulos.md).
>
> **R3 y núcleo contable Fase 2.2–2.4 implementados el 22-12-2026:** centros de
> costo, libro diario + libro mayor, generador de diarios que consume
> `ParametroCuenta` (conectado a «Contabilizar» de Ventas/Compras y al alta de
> Gastos), asiento manual con anulación, ventana «Ver» con el comprobante y su
> asiento real, y «Asientos mayorizados» real en el dashboard. Con esto quedan
> cerrados los criterios de aceptación de R1 y R3. Ver [`bitacora.md`](./bitacora.md).
>
> **R2 implementado el 22-12-2026 (Fase 3.1):** catálogo configurable de tipos
> de retención (9 tipos base SRI + CRUD, vigencias y estado), cálculo
> automático en Ventas y Compras con porcentaje aplicado guardado en cada
> documento, y reportes de retención de ventas/compras que reconcilian con los
> valores guardados. Ver [`bitacora.md`](./bitacora.md) sesión 5 y
> [`requerimientos-cliente.md`](./requerimientos-cliente.md) R2.
>
> **R4 (base) implementado el 22-12-2026 (Fase 3.3):** bandeja de comprobantes
> electrónicos «Comprobantes SRI» con modelo `ComprobanteSri`, importación
> XML/CSV (clasificación recibido/emitido por RUC, deduplicación y reporte de
> errores), filtros por vista/tipo/estado SRI/fase, flujo Recibido → Procesado
> (crea/vincula Compra/Venta con retenciones R2) → Contabilizado (asiento en la
> misma transacción), notas de crédito como asiento de reverso, anulados
> bloqueados y ventana «Ver» con el asiento. La descarga automática SOAP del
> SRI queda para la Fase 6. Ver [`bitacora.md`](./bitacora.md) sesión 6.
>
> **Ajustes por respuestas de L. Almeida (22-12-2026, sesión 7):**
> (1) el plan de cuentas por defecto pasa a ser **simplificado** (81 cuentas
> base derivadas del SCVS, editables; el catálogo SCVS completo de 445 queda
> como opción ampliable desde la UI o por CLI `--plan COMPLETO_SCVS`);
> (2) las retenciones precargadas y configurables ya cumplían R2;
> (3) «Ver» con comprobante y asiento ya estaba;
> (4) se confirma que tienen certificado `.p12`: la descarga SOAP queda para
> Fase 6 a la espera de coordinar archivo/clave/ambiente;
> (5) se agrega el modal **Revisar y contabilizar** para ajustar el borrador
> de Compra/Venta cuando ya está listo para contabilizar. Ver
> [`bitacora.md`](./bitacora.md) sesión 7.
>
> **Fase 1.1–1.2 implementada el 22-12-2026 (sesión 8):** parámetros de la
> empresa (datos generales, contacto/logo y flags tributarios, solo contador),
> gestión de usuarios de la empresa (listado, invitar/crear o vincular por
> correo, cambiar rol, activar/desactivar acceso, quitar miembro) y alta de
> empresas desde `/empresas` con provisioning transaccional. Ver
> [`bitacora.md`](./bitacora.md) sesión 8.
>
> **Autocompletado SRI y firma electrónica (24-12-2026, sesiones 10–14):**
> autocompletado de proveedores/clientes/empresa por RUC o cédula, registro
> público con empresa vacía y **apartado «Firma electrónica»** para subir el
> `.p12` de la empresa (cifrado) y cargar comprobantes XML/CSV. Ver
> [`bitacora.md`](./bitacora.md) y [`modulos.md`](./modulos.md) §9.1.

## Fase 0 — Puesta en marcha ✅ (2026-12-22)

- Repo clonado, entorno local levantado (Postgres en Docker + Next en :3055),
  migración aplicada, datos demo sembrados y rutas verificadas.
- Documentación base creada (`docs/`).
- Ver [`bitacora.md`](./bitacora.md).

## Fase 1 — Administración ✅ (2026-12-22, sesión 8)

**Objetivo:** que el contador pueda configurar su empresa sin tocar la base.

1. **Parámetros de la empresa** (`parametros-empresa`) ✅:
   - `Empresa` ampliada con `obligadoContabilidad`, `contribuyenteEspecial` y
     `agenteRetencion` (migración `20261222234630_parametros_usuarios`), además
     de razón social, nombre comercial, régimen, contacto y logo.
   - Página y formulario controlado (solo contador, 404 al cliente) con Zod +
     server action `actualizarParametrosEmpresaAction`, validaciones (correo,
     URL de logo) y resumen de configuración contable con enlaces.
2. **Usuarios** (`usuarios`) ✅:
   - `Membresia.activo` + listado de miembros de la empresa, invitación/alta de
     usuario nuevo (bcrypt, mínimo 8) o vinculación de usuario existente por
     correo sin cambiarle la clave, cambio de rol, activar/desactivar acceso y
     quitar de la empresa; guardas para no cambiarse a sí mismo ni dejar la
     empresa sin contador activo.
3. **Empresas** (`/empresas`) ✅:
   - Alta desde la UI (modal «Nueva empresa») con RUC único, razón social,
     nombre comercial, régimen y plantilla de plan de cuentas; provisioning
     transaccional del plan (81 o 445), 13 cuentas por defecto, 9 tipos de
     retención y membresía CONTADOR; redirige al dashboard. Edición de datos
     básicos en Parámetros. La CLI `prisma/crear-usuario.ts` sigue disponible
     para producción (`--plan SIMPLIFICADO|COMPLETO_SCVS`).

**Criterio de terminado — cumplido (22-12-2026):** un contador nuevo puede
crear su empresa, editar sus parámetros y dar acceso de solo lectura a su
cliente (y luego desactivarlo) sin usar la CLI. Verificado con
`fase1-e2e.mjs` (67 ✓, 0 errores de consola) y el resto de regresiones.

## Fase 2 — Núcleo contable (2.1–2.4 ✅ · 2.5–2.6 pendientes)

**Objetivo:** que «Contabilizar» en ventas/compras/gastos genere asientos
reales y que existan libros y saldos.

1. **Plan de cuentas** (`contabilidad/cuentas-contables`) — **R1** ✅
   **Implementado el 22-12-2026; plan simplificado por defecto desde el
   22-12-2026 (sesión 7)**:
   - Plantilla **simplificada** por defecto (`lib/plan-simplificado.ts`, 81
     cuentas base derivadas del SCVS, incluye las 13 cuentas por defecto, las
     cuentas de gasto del generador y `510113 COSTO DE VENTAS`), editable con
     subcuentas propias. El catálogo SCVS completo (445) es opcional: botón
     «Cargar plan completo SCVS» en la página (agrega solo las faltantes, sin
     tocar cuentas propias/parámetros) o `prisma/crear-usuario.ts --plan
     COMPLETO_SCVS`. Campo `Empresa.planCuentas` (migración
     `20261222225706_plan_simplificado`).
   - Catálogo base **oficial completo de la Superintendencia de Compañías
     (SCVS, NIIF)** en `lib/catalogo-scvs.ts`: 445 cuentas reales (se
     excluyeron 10 filas de relleno `ELIMINADO` del PDF oficial), 33 raíces,
     259 imputables, hasta 5 niveles, códigos numéricos.
   - Modelos `CuentaContable` (`empresaId`, `codigo`, `nombre`, `tipo` [ACTIVO,
     PASIVO, PATRIMONIO, INGRESO, COSTO, GASTO, RESULTADO, ORDEN],
     `naturaleza` deudora/acreedora, `seccion`, `nivel`, `padreId`, `imputable`,
     `activa`, `esBase`) y `ParametroCuenta` (`[empresaId, uso]`, 14 usos) en
     la migración `20261222154627_plan_cuentas_scvs`.
   - Provisión por empresa en `lib/catalogo-cuentas.ts` (la usa `prisma/seed.ts`
     al crear empresas; `npm run db:plan-cuentas` completa empresas existentes
     de forma idempotente): copia el catálogo y precarga 13 cuentas por defecto.
   - Reglas: las cuentas base no se eliminan (solo desactivar); subcuentas
     propias heredan tipo/naturaleza/sección, código numérico con prefijo del
     padre y sugerencia automática (`siguienteCodigoHijo`); el padre pasa a
     agrupación al recibir la primera hija; guardas por hijas activas y por
     asignaciones en cuentas por defecto.
   - Server actions en `app/actions/cuentas-contables.ts` (Zod +
     `requireEmpresa`, solo `CONTADOR`) y pantalla en
     `contabilidad/cuentas-contables` (`components/plan-cuentas.tsx`) con
     pestañas **Plan de cuentas** (árbol, búsqueda sin tildes, filtros,
     alta/edición lateral, activar/desactivar, eliminar) y **Cuentas por
     defecto** (14 usos; costo de ventas se crea como subcuenta de 5101).
   - Criterios de aceptación cerrados con el generador de asientos (punto 4):
     lee `ParametroCuenta` y bloquea cuentas inactivas o de agrupación al
     contabilizar. Ver detalle en [`requerimientos-cliente.md`](./requerimientos-cliente.md).
2. **Centros de costo** (`contabilidad/centros-costos`) — ✅ **Implementado el
   22-12-2026**:
   - Modelo `CentroCosto` (`empresaId`, `codigo`, `nombre`, `activo`; único
     `[empresaId, codigo]`) en la migración `20261222174849_nucleo_contable`.
   - CRUD (crear, editar, activar/desactivar, eliminar) en
     `app/actions/centros-costos.ts` + `components/centros-costo.tsx`, solo
     contador (cliente 404). Código normalizado a mayúsculas y único por
     empresa (case-insensitive); no se elimina si tiene movimientos contables
     (sugiere desactivar); se puede desactivar aunque tenga movimientos.
3. **Libro diario y libro mayor** (`contabilidad/libros-diarios`) — ✅
   **Implementado el 22-12-2026**:
   - Modelos `Asiento` (`empresaId`, `numero` correlativo por empresa, `fecha`,
     `concepto`, `estado` CONTABILIZADO/ANULADO, `origen`
     MANUAL/VENTA/COMPRA/GASTO, `origenId?`; únicos `[empresaId, numero]` y
     `[empresaId, origen, origenId]`) y `AsientoDetalle` (`cuentaId`,
     `centroCostoId?`, `debe`, `haber`, `tercero?`, `documento?`).
   - Validación de partida doble (mínimo 2 líneas, una sola columna por línea,
     debe = haber) y de cuentas/centros (de la empresa, activos, imputables).
   - Pantalla con pestañas **Libro diario** (filtros por texto, estado y origen;
     totales; detalle en modal con líneas y badge de cuadre) y **Libro mayor**
     (selector de cuenta, movimientos contabilizados, saldo acumulado por
     naturaleza, totales y saldo final; excluye asientos anulados).
   - **Asiento manual** (`/contabilidad/libros-diarios/nuevo`): formulario con
     líneas dinámicas (cuenta, centro de costo, tercero, documento, debe,
     haber), totales y cuadre en vivo, numeración automática; el servidor
     rechaza descuadres y cuentas inactivas/de agrupación. Solo los asientos
     manuales se pueden **anular** (los automáticos se revierten desde su
     documento de origen).
4. **Generador de diarios** (`contabilidad/generador-diarios`) — ✅
   **Implementado el 22-12-2026**:
   - `lib/contabilidad/generador.ts` + `lib/reglas-contables.ts`: reglas de
     negocio para traducir venta, compra y gasto a asiento usando
     `ParametroCuenta` y las cuentas SCVS de gasto por categoría.
     - **Venta:** Debe Clientes/Caja/Banco (neto a cobrar) + retenciones
       recibidas; Haber Ventas de bienes/servicios (subtotal) + IVA ventas. Las
       notas de crédito invierten debe y haber.
     - **Compra:** Debe Inventario (subtotal; si no es deducible, el IVA va al
       inventario) + IVA compras si es deducible; Haber Proveedores/Caja/Banco
       (neto a pagar) + retenciones emitidas.
     - **Gasto:** Debe la cuenta SCVS de la categoría (Arrendamiento,
       Servicios, Transporte, Suministros, Honorarios, Marketing, Otros); el
       IVA va a IVA compras si es deducible o al gasto si no lo es; Haber
       Caja/Banco.
   - Idempotencia: un documento contabilizado no se duplica (único por
     `[empresaId, origen, origenId]`); al volver a Pendiente/Anulado o
     eliminar el documento se elimina su asiento.
   - **Conectado a «Contabilizar»** de Ventas y Compras y al alta de Gastos:
     el asiento se genera en la misma transacción; si falla (cuenta inactiva,
     de agrupación, sin configurar), la acción devuelve un error claro, hace
     rollback y sugiere guardar como Pendiente. Formularios con tipo de ingreso
     y forma de pago (ventas), forma de pago (compras y gastos) y deducible.
   - Pantalla **Generar diarios**: revisión de configuración (13 cuentas por
     defecto + 7 categorías de gasto), tarjetas de pendientes, listado de
     documentos contabilizados sin asiento y botón para generar el lote en una
     transacción. Enlace directo a Cuentas por defecto, Libro diario y Nuevo
     asiento manual.
   - **Dashboard:** «Asientos mayorizados» ahora es real
     (`contarDocumentosSinAsientoEnRango`): documentos contabilizados del mes
     anterior que aún no tienen asiento.
   - **Icono «Ver» (R3):** ventana de solo lectura con el comprobante, montos,
     retenciones y su asiento contable real (badge «Cuadra»), en Ventas,
     Compras y Gastos, para contador y cliente. Detalle en
     [`requerimientos-cliente.md`](./requerimientos-cliente.md).
5. **Asiento de cierre** (`contabilidad/asientos-cierre`): cierre de cuentas de
   resultado y determinación de utilidad/pérdida del ejercicio. *(Pendiente)*
6. **Índices financieros** (`contabilidad/indicadores-financieros`):
   indicadores configurables sobre los saldos. *(Pendiente)*

**Criterio de terminado:** al contabilizar una venta con IVA 15 % se genera
asiento balanceado (caja/por cobrar, ventas, IVA por pagar); el libro diario y
el mayor cuadran. ✅ **Cumplido el 22-12-2026** para ventas, compras y gastos
(lote demo: 334 asientos en la empresa 4 y 318 en la empresa 3, todos
cuadrados). Queda pendiente el balance de comprobación como informe (Fase 4).

## Fase 3 — Retenciones, Comprobantes SRI y Declaraciones SRI

**Objetivo:** cumplir con las obligaciones tributarias desde los datos ya
registrados y automatizar la carga de comprobantes electrónicos.

1. **Porcentajes de retención** (`contabilidad/retenciones`) — **R2** ✅
   **Implementado el 22-12-2026**:
   - Modelo `TipoRetencion` (migración `20261222213557_retenciones`) con
     código, descripción, impuesto (`RENTA` / `IVA`), porcentaje Decimal(5,2),
     vigencia desde/hasta, activo y `esBase`; único `[empresaId, codigo]`.
   - Provisión idempotente de **9 tipos base** referenciales del SRI
     (`lib/catalogo-retenciones.ts`): renta 303 Honorarios 10 %, 304 Servicios
     2 %, 307 Bienes 1 %, 309 Arrendamiento inmuebles 10 %; IVA 721/723/725/
     727/729 con 10/20/30/70/100 %. Se ejecuta al crear empresas y con
     `npm run db:retenciones` (o `db:plan-cuentas`) para las existentes.
   - CRUD en `app/actions/retenciones.ts` + pantalla
     `contabilidad/retenciones` (`components/tipos-retencion.tsx`): crear,
     editar, activar/desactivar, eliminar; base no eliminable, usado no
     eliminable, impuesto bloqueado si tiene usos, código único por empresa.
   - `FormVenta` y `FormCompra` con selectores de tipo de retención de renta
     (base subtotal) y de IVA (base IVA), cálculo automático `base × %`
     editable, validación de pertenencia/impuesto/estado/vigencia en servidor
     y snapshot de `retRentaTipoId`/`retIvaTipoId` + `retRentaPct`/`retIvaPct`
     en `Venta` y `Compra` (los documentos históricos no cambian si se edita
     el catálogo).
   - Reportes de retenciones de ventas y compras (`components/reporte-retenciones.tsx`)
     en las pestañas de Retenciones y en `informes/retenciones-ventas` /
     `informes/retenciones-compras`: tarjetas, filtros por texto y fechas,
     resumen por tipo y detalle; totales calculados sobre los valores guardados.
   - Verificación: e2e R2 109 checks ✓, regresión 135 checks ✓, `tsc`, `lint`
     y `build` OK. Ver [`bitacora.md`](./bitacora.md) sesión 5.
2. **Retenciones** (`contabilidad/retenciones`):
   - Modelos de comprobante de retención (emitidas a proveedores y recibidas
     de clientes), con numeración y estado.
   - Generar retención desde una compra/venta y su asiento contable.
   - Reportes de retenciones (ventas y compras) ✅ **ya implementados con R2**
     (pantalla de Retenciones + informes de ventas/compras).
3. **Bandeja de Comprobantes SRI** (`comprobantes-sri`, nuevo) — **R4** ✅
   **Base implementada el 22-12-2026** (falta descarga automática SOAP, Fase 6):
   - Modelo `ComprobanteSri` (migración `20261222220904_comprobantes_sri`):
     clave de acceso única por empresa, tipo (factura, nota de crédito, nota de
     débito, retención, guía, liquidación, nota de venta), número, fecha,
     emisor/receptor, base, IVA, total, enum `EstadoSri` (autorizado /
     **anulado** / no autorizado), XML original, `documentoRelacionado`,
     `compraId`/`ventaId` y fase interna
     (`RECIBIDO` → `PROCESADO` → `CONTABILIZADO`).
   - Pantalla `comprobantes-sri` (nueva entrada de menú; contador y cliente en
     solo lectura): tarjetas por fase, pestañas Recibidos/Emitidos/Todos con
     contadores, filtros por texto, tipo, estado SRI y fase; tabla con badges de
     estado SRI, «Nota de crédito», fase y documento vinculado; icono «Ver».
   - **Recibido:** importación de XML/CSV del SRI (`lib/sri-xml.ts`,
     `components/importar-comprobantes-sri.tsx`): clasifica recibido/emitido
     por RUC, omite duplicados y reporta errores por archivo/fila; XML pegado.
     Incluye seed demo con 10 comprobantes por empresa. La descarga automática
     por web services SOAP del SRI queda para la Fase 6.
   - **Procesado:** modal con identificación/creación automática del
     proveedor/cliente por RUC, forma de pago, tipo de ingreso/sustento/
     deducible y retenciones R2 con cálculo automático editable; crea o vincula
     la Compra/Venta en estado Pendiente. Guías y comprobantes de retención se
     archivan como procesados sin asiento.
   - **Revisar y contabilizar (sesión 7):** el contador puede ajustar el
     borrador cuando ya está para contabilizar (tercero, subtotal, IVA,
     retenciones, forma de pago, sustento/deducible, tipo de ingreso) con
     «Guardar ajustes» o «Guardar y contabilizar» en una transacción; los datos
     del comprobante SRI original no cambian.
   - **Contabilizado:** contabiliza la Compra/Venta y genera el asiento en la
     misma transacción (rollback si falla); queda bloqueado y consultable con
     «Ver». Volver a Recibido revierte/elimina el documento pendiente creado;
     Anular y Reactivar gestionan el estado SRI. Las notas de crédito se
     procesan como Compra/Venta `NOTA_CREDITO` con asiento invertido (reverso).
   - Verificación: e2e R4 116 checks ✓, plan simplificado 32 checks ✓;
     regresiones R2 109 ✓ y núcleo 135 ✓.
4. **ATS** (`contabilidad/anexo-transaccional`): generar el XML del Anexo
   Transaccional Simplificado del periodo (compras, ventas, retenciones y
   anulados) con validación de estructura.
5. **Declaraciones SRI** (`declaraciones-sri`):
   - Formulario **104 (IVA)** a partir de ventas, compras y retenciones.
   - Formulario **103 (renta)** con las retenciones practicadas.
   - **DIMM** y sustitutivas.
   - Apoyarse en `lib/sri.ts` (vencimientos por 9.º dígito del RUC).
6. **Anulados** (`documentos-anulados`): acción de anular con motivo, listado y
   efecto en ATS.

**Criterio de terminado:** para un mes demo, el 104 y el 103 cuadran con los
totales de ventas/compras/retenciones y el ATS valida contra el esquema del
SRI; los comprobantes cargados del SRI avanzan por las tres fases y los
anulados/notas de crédito se reflejan correctamente.

## Fase 4 — Informes y exportaciones

- Informes que solo dependen de datos existentes (se pueden adelantar):
  `listado-facturacion`, `listado-compras`, `gastos-deducibles`.
- Informes contables: `balances` (balance general y estado de resultados),
  `evolucion-patrimonio`, `libros-diarios`. (`retenciones-ventas` y
  `retenciones-compras` ✅ ya quedaron implementados con R2.)
- Exportación a Excel/PDF, filtros por periodo y RIDE.

## Fase 5 — Nómina

1. Catálogos: `cargos`, `departamentos`, `rubros` (con fórmulas).
2. `empleados`: ficha completa.
3. `roles`: rol de pago mensual (ingresos, descuentos, aportes IESS, décimos,
   fondos de reserva, vacaciones) y su contabilización.
4. `prestamos`, `anticipos-lotes`, `liquidaciones`.
5. Integración con el generador de diarios y el ATS (si aplica).

## Fase 6 — Firmador PDF, facturación electrónica y descarga automática del SRI

- `firmador`: firma de PDF con certificado `.p12`.
- `firmador/validar`: validación de firma.
- **Descarga automática de comprobantes recibidos y emitidos** desde los web
  services SOAP del SRI usando credenciales de **SRI en Línea** (usuario y
  clave; completa la fase «Recibido» de R4). El certificado `.p12` es la firma
  electrónica y ya puede subirse cifrado por empresa en `firma-electronica`.
- Web services SOAP del SRI (recepción/autorización de comprobantes) y RIDE.

## Fase 7 — Endurecimiento y extras

- Importación de Excel/CSV (clientes, proveedores, ventas, compras, gastos).
- Portal público de registro, recuperación de contraseña, invitaciones.
- Auditoría de cambios (quién creó/modificó/anuló cada documento).
- Tests automatizados (unitarios de cálculo IVA/retenciones/vencimientos y e2e
  de flujos críticos), paginación real en listados.
- Soporte (`soporte`): centro de ayuda/tutoriales.

---

## Siguiente paso inmediato recomendado

**R1, R2, R3, R4 (base), Fase 1.1–1.2 y el núcleo contable Fase 2.2–2.4 ya
están implementados** (plan de cuentas simplificado/SCVS ampliable, porcentajes
de retención + cálculo en ventas/compras + reportes, bandeja de comprobantes SRI
con flujo de 3 fases y ajuste previo a contabilizar, parámetros de la empresa,
usuarios y alta de empresas desde la UI, centros de costo, libro diario/mayor,
generador de diarios, asiento manual y ventana «Ver»). El orden recomendado a
partir de aquí:

1. **Resto de Fase 3**: comprobante de retención como documento
   (emitido/recibido) y su asiento, ATS XML, formularios 103/104 y anulados con
   motivo. Confirmar con L. Almeida si RIMPE usa el mismo plan simplificado y
   validar los códigos/porcentajes base de retención.
2. **Descarga automática SOAP del SRI** (Fase 6): el certificado `.p12` ya se
   sube cifrado en `firma-electronica`; falta coordinar/integrar credenciales
   de **SRI en Línea** (usuario/clave) y el ambiente (pruebas/producción) para
   implementarla.
3. **Resto de Fase 2**: asiento de cierre e índices financieros; luego informes
   (balances, libros, listados) en Fase 4; extras de administración (invitación
   por correo, recuperación de clave, auditoría).

Cada avance se registra en `bitacora.md` y se actualiza `modulos.md`.
