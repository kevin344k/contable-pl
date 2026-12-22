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

## Fase 0 — Puesta en marcha ✅ (2026-12-22)

- Repo clonado, entorno local levantado (Postgres en Docker + Next en :3055),
  migración aplicada, datos demo sembrados y rutas verificadas.
- Documentación base creada (`docs/`).
- Ver [`bitacora.md`](./bitacora.md).

## Fase 1 — Administración (base para contabilidad)

**Objetivo:** que el contador pueda configurar su empresa sin tocar la base.

1. **Parámetros de la empresa** (`parametros-empresa`):
   - Modelo: ampliar `Empresa` con datos tributarios (obligado a llevar
     contabilidad, contribuyente especial, agente de retención, logo).
   - Página de edición (solo contador) con Zod + server action.
   - Nota: el **mapeo de cuentas por defecto** ya quedó implementado en
     `ParametroCuenta` y se configura desde Contabilidad → Plan de cuentas →
     pestaña «Cuentas por defecto» (R1).
2. **Usuarios** (`usuarios`):
   - Listado de usuarios y membresías de la empresa, invitar/crear usuario
     `CLIENTE` o `CONTADOR`, activar/desactivar, cambiar rol.
   - Reutilizar la lógica de `prisma/crear-usuario.ts` (hash bcrypt, upsert de
     membresía).
3. **Empresas** (`/empresas`):
   - Alta de empresa desde la UI y edición de datos básicos.

**Criterio de terminado:** un contador nuevo puede crear su empresa, editar sus
parámetros y dar acceso de solo lectura a su cliente sin usar la CLI.

## Fase 2 — Núcleo contable (2.1–2.4 ✅ · 2.5–2.6 pendientes)

**Objetivo:** que «Contabilizar» en ventas/compras/gastos genere asientos
reales y que existan libros y saldos.

1. **Plan de cuentas** (`contabilidad/cuentas-contables`) — **R1** ✅
   **Implementado el 22-12-2026**:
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

1. **Porcentajes de retención** (`contabilidad/retenciones`) — **R2**:
   - Catálogo configurable (solo contador) de tipos de retención: código,
     descripción, impuesto (`RENTA` / `IVA`), porcentaje, vigencia
     desde/hasta, activo.
   - Valores iniciales precargados según la tabla del SRI (bienes, servicios,
     honorarios, arrendamiento; IVA 10/20/30/70/100 % según contribuyente).
   - Cálculo automático en Compras y Ventas (base × porcentaje) guardando el
     porcentaje aplicado en cada documento.
2. **Retenciones** (`contabilidad/retenciones`):
   - Modelos de comprobante de retención (emitidas a proveedores y recibidas
     de clientes), con numeración y estado.
   - Generar retención desde una compra/venta y su asiento contable.
   - Reportes de retenciones (ventas y compras).
3. **Bandeja de Comprobantes SRI** (`comprobantes-sri`, nuevo) — **R4**:
   - Modelo del comprobante electrónico: clave de acceso, tipo (factura, nota
     de crédito, nota de débito, retención, guía, liquidación, nota de venta),
     número, fecha, emisor/receptor, base, IVA, total, estado SRI
     (autorizado / **anulado** / **nota de crédito**), XML y fase interna
     (`RECIBIDO` → `PROCESADO` → `CONTABILIZADO`).
   - Ventana con pestañas/filtros: recibidos y emitidos, por tipo, por estado
     del SRI y por fase.
   - **Recibido:** carga desde XML/CSV descargados del SRI (primera etapa) y
     luego descarga automática por web services SOAP del SRI (Fase 6).
   - **Procesado:** validación, identificación de proveedor/cliente, creación o
     vínculo con la Compra/Venta, cálculo de retenciones.
   - **Contabilizado:** genera el asiento y queda bloqueado/consultable con
     «Ver». Anulados no se contabilizan; notas de crédito ajustan/revierten el
     documento original.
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
  `evolucion-patrimonio`, `libros-diarios`, `retenciones-ventas`,
  `retenciones-compras`.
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
  services SOAP del SRI usando el certificado `.p12` (completa la fase
  «Recibido» de R4).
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

**R1, R3 y el núcleo contable Fase 2.2–2.4 ya están implementados** (plan de
cuentas SCVS + cuentas por defecto, centros de costo, libro diario/mayor,
generador de diarios conectado a documentos, asiento manual y ventana «Ver»).
El orden recomendado a partir de aquí:

1. **R2 — Porcentajes de retención** (catálogo configurable + cálculo
   automático en compras y ventas).
2. **R4 — Bandeja de Comprobantes SRI** (modelo + ventana + flujo de 3 fases;
   importación XML primero, descarga automática SOAP con la Fase 6).
3. **Fase 1.1 y 1.2** (Parámetros de la empresa y Usuarios) en paralelo cuando
   se necesite para la demo comercial.
4. **Resto de Fase 2**: asiento de cierre e índices financieros; luego informes
   (balances, libros, listados) en Fase 4.

Cada avance se registra en `bitacora.md` y se actualiza `modulos.md`.
