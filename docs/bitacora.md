# Bitácora de avances

Registro cronológico de lo que se hace en el proyecto, los problemas
encontrados y cómo se resolvieron.

---

## 2026-12-22 — Sesión 1: clonado, puesta en marcha y documentación

### 1. Clonado del repositorio

- Se intentó `git clone git@github.com:kevin344k/contable-pl.git` →
  falló con `Permission denied (publickey)` porque esta máquina no tiene llave
  SSH registrada en GitHub.
- Se clonó por HTTPS y se dejó el `origin` apuntando a la URL SSH pedida.
- Ubicación final: `/Users/macmini/Documents/proys/contable-pl`.
- Único commit existente: `ec439a2 feat: MVP sistema contable multiempresa para Ecuador`.

### 2. Revisión del código

- Stack: Next.js 16.5 (App Router, Server Actions) + React 19 + TypeScript,
  Tailwind 4, Prisma 6 + PostgreSQL 16, auth propia con JWT (`jose`) + bcrypt,
  Zod para validación.
- **Funcional (fase 1):** login, multiempresa con roles `CONTADOR`/`CLIENTE`,
  dashboard (KPIs, serie de 12 meses, vencimiento SRI, cierre del mes
  anterior), ventas, compras, gastos, clientes, proveedores, selector de
  empresas.
- **Cascarón** (ruta + permisos + página «Módulo en construcción»):
  Contabilidad (8 items), Declaraciones SRI, Nómina (8 items), Firmador PDF
  (2 items), Informes (8 items), Administración (parámetros y usuarios) y
  Soporte. El menú de `lib/menu.ts` replica la navegación de Contafácil.
- Se documentó todo en [`modulos.md`](./modulos.md).

### 3. Puesta en marcha local

| Paso | Resultado |
|---|---|
| Docker Desktop | Estaba apagado; se encendió con `open -a Docker`. |
| `npm install` | OK (aviso de `allow-scripts` de npm 11; Prisma y esbuild quedaron operativos). |
| Imagen `postgres:16-alpine` | La descarga se quedó colgada; se usó la imagen `postgres:16` ya cacheada en la máquina mediante un override temporal fuera del repo. El `docker-compose.dev.yml` del repo no se modificó. |
| Contenedor `contable-db` | Arriba y `healthy` en el puerto local `5433`. |
| `.env` | Creado desde `.env.example`; `AUTH_SECRET` generado con `openssl rand -base64 32`. |
| `npx prisma migrate deploy` | Aplicada la migración `20261222012030_init`. |
| `npm run db:seed` | **Falló**: `Environment variable not found: DATABASE_URL` porque `tsx prisma/seed.ts` no carga `.env`. Se corrigió el script en `package.json` a `tsx --env-file-if-exists=.env prisma/seed.ts` y se re-ejecutó con éxito: 2 empresas, 2 usuarios, 309 ventas, 254 compras, 96 gastos. |
| Servidor de desarrollo | Puertos `3000` y `3010` ocupados por otros proyectos de la máquina; se levantó en `http://localhost:3055` (`npm run dev -- -p 3055`). |

### 4. Verificación funcional

Se firmó una cookie de sesión de prueba (JWT HS256 con el `AUTH_SECRET` local)
para probar cada rol por HTTP:

- **Sin sesión:** `/` y `/empresa/1/dashboard` redirigen (307) a `/login`;
  `/login` responde 200.
- **Contadora (usuario 1):** 200 en `/empresas`, dashboard, ventas,
  ventas/crear, compras, compras/crear, gastos, clientes, proveedores y todos
  los cascarones (contabilidad, nómina, firmador, declaraciones, informes,
  soporte, parámetros).
- **Cliente (usuario 2):** 200 en dashboard, ventas y gastos; **404** en
  módulos solo contador (contabilidad, declaraciones) y en empresas ajenas →
  aislamiento multiempresa y permisos por rol funcionando.

### 5. Documentación creada

- `docs/README.md` — índice y reglas del proyecto.
- `docs/entorno-local.md` — cómo está levantado y cómo reproducirlo.
- `docs/modulos.md` — catálogo de módulos (para qué sirve cada uno, qué hace
  Contafácil, estado y pendientes).
- `docs/roadmap.md` — plan por fases para completar las funcionalidades.
- `docs/bitacora.md` — este archivo.

### 6. Hallazgos y deuda técnica observada (para tener en cuenta)

1. **`db:seed` sin `.env`** — corregido en `package.json`. Aplica igual a
   `prisma/crear-usuario.ts` si se ejecuta en local (usar
   `npx tsx --env-file-if-exists=.env ...`).
2. **«Contabilizar» es solo cambio de estado** — en ventas y compras el botón
   pasa `PENDIENTE ↔ CONTABILIZADA` sin generar asiento; es lo esperado para
   fase 1, se conecta en la fase 2 (generador de diarios).
3. **Dashboard con dato fijo** — `asientosNoMayorizados: 0` en
   `lib/dashboard.ts`; se calculará cuando exista el libro diario.
4. **Gastos** — se crea directo como `CONTABILIZADA`; sin filtros, edición ni
   eliminación; el formulario está fijo a la derecha (solo contador).
5. **Anulados** — existe el estado `ANULADA` en el enum y en el filtro de
   ventas, pero no hay acción de anular con motivo ni pantalla propia.
6. **Sin paginación real** — los listados traen `take: 100` y avisan «Mostrando
   los últimos 100 documentos».
7. **Sin tests automatizados** ni CI.
8. **`Empresa.regimen`** es texto libre (`GENERAL` por defecto) en lugar de
   enum; conviene tiparlo al implementar Parámetros.
9. **Retenciones** — ventas y compras guardan montos `retRenta`/`retIva`, pero
   no hay comprobante de retención ni porcentajes por tipo de bien/servicio.
10. **Sitio de Contafácil** — `contafacil.com` respondió 503 y el archivo web
    estaba limitado; la referencia funcional se tomó de `lib/menu.ts` y del
    README del repo (que declara el menú calcado de Contafácil). Cuando el
    sitio esté disponible, conviene contrastar flujos y capturas.

### 7. Próximo paso

Implementar la **Fase 2.1 — Plan de cuentas** (`contabilidad/cuentas-contables`)
junto con **Parámetros de la empresa**: modelo `CuentaContable` + migración,
catálogo base ecuatoriano, CRUD y reemplazo del cascarón. Ver
[`roadmap.md`](./roadmap.md).

---

## 2026-12-22 — Sesión 2: feedback de L. Almeida (solo documentación)

L. Almeida envió por WhatsApp sus observaciones para poder promocionar la
presentación al cliente y completar el desarrollo. **No se escribió código** en
esta sesión; se registraron los requerimientos y se ajustó el plan.

### Mensajes recibidos

1. «Con esta presentación ya la podremos promocionar a mi cliente, solo hay q
   darle el desarrollo de la funcionalidad, por ejemplo crear el plan de
   cuentas en base a la Super q es muy necesario, configurar las cuentas»
2. «Los porcentajes de Retención»
3. «Aqui donde dice contabilizado : agregar el icono de ver para confirmar que
   este bien registrado»
4. «Hacer una ventana , donde se cargen todos los comprobantes recibidos y
   emitidos por tipos que se automatice desde el SRI donde indique el estado /
   Anulado/Nota de Crédito , y luego pase por la siguiente fase a procesar y la
   siguiente a contabilizado»

### Cómo se interpretaron y dónde quedaron

| # | Requerimiento | Documento |
|---|---|---|
| R1 | Plan de cuentas basado en el catálogo de la Superintendencia de Compañías + configuración de cuentas (mapeo de cuentas por defecto). | `requerimientos-cliente.md` (R1), `modulos.md` (Contabilidad → Plan de cuentas), `roadmap.md` Fase 2.1 y Fase 1.1 |
| R2 | Tabla configurable de porcentajes de retención de renta e IVA (vigencia, cálculo automático en compras/ventas, base para comprobantes de retención). | `requerimientos-cliente.md` (R2), `modulos.md` (Retenciones), `roadmap.md` Fase 3.1 |
| R3 | Icono «Ver» (ojo) en documentos «Contabilizado» para abrir el detalle del comprobante y su asiento y confirmar el registro. | `requerimientos-cliente.md` (R3), `modulos.md` (Ventas, Compras, Gastos), `roadmap.md` Fase 2.4 |
| R4 | Nueva ventana/bandeja de comprobantes recibidos y emitidos desde el SRI, por tipo, con estados Anulado / Nota de Crédito y flujo **Recibido → Procesado → Contabilizado**. | `requerimientos-cliente.md` (R4), `modulos.md` (nueva sección 12), `roadmap.md` Fase 3.3 y Fase 6 |

### Documentos actualizados

- **Nuevo:** `docs/requerimientos-cliente.md` — mensaje original de cada punto,
  interpretación, alcance propuesto, dependencias, criterios de aceptación y
  preguntas abiertas para confirmar con L. Almeida.
- `docs/roadmap.md` — fases 2, 3 y 6 ajustadas; nuevo orden de prioridad.
- `docs/modulos.md` — notas R1/R2/R3 en los módulos existentes y nueva sección
  «Comprobantes SRI».
- `docs/README.md` — índice actualizado.

### Preguntas abiertas (para confirmar antes de programar)

- **R1:** ¿catálogo completo de la Super (NIIF) o versión simplificada? ¿Qué
  versión/resolución? ¿RIMPE usa otro catálogo? ¿Se requiere exportar en el
  formato de la Super?
- **R2:** ¿porcentajes precargados del SRI y editables, o 100 % configurables?
  ¿Vigencias por año? ¿Qué tipos usan?
- **R3:** ¿el detalle muestra solo el comprobante o también el asiento? ¿Debe
  estar disponible en todos los estados?
- **R4:** ¿descarga automática SOAP desde el inicio o primero importación de
  XML/CSV? ¿Tienen certificado `.p12` y credenciales del SRI? ¿«Emitidos»
  incluye facturación electrónica propia? ¿«Procesado» crea automáticamente la
  compra/venta o es revisión manual? ¿Anulados se excluyen y notas de crédito
  revierten el asiento?

### Prioridad sugerida

1. R1 — Plan de cuentas Super + configurar cuentas.
2. R3 — Icono «Ver» en contabilizados.
3. R2 — Porcentajes de retención.
4. R4 — Bandeja de Comprobantes SRI (importación XML primero; descarga
   automática del SRI con la Fase 6).

---

## 2026-12-22 — Sesión 3: R1 implementado — Plan de cuentas SCVS y cuentas por defecto

Se implementó el requerimiento **R1** completo (catálogo + configuración de
cuentas) y se verificó de punta a punta. **No se hizo commit ni push**: los
cambios quedan en el árbol de trabajo.

### 1. Decisiones tomadas

- **Catálogo:** el cliente confirmó usar el **catálogo completo oficial de la
  Superintendencia de Compañías (SCVS, NIIF)**, no una versión simplificada.
  Fuente: PDF «PLAN DE CUENTAS» de
  `appscvsmovil.supercias.gob.ec/guiasUsuarios/images/guias/info_fin/otros/PLAN%20DE%20CUENTAS.pdf`.
- **Extracción:** 445 cuentas reales (se descartaron 10 filas de relleno del
  PDF llamadas literalmente `ELIMINADO`: 1020501, 30403, 30404, 520120,
  52012302–52012305, 520127, 520211). Estadísticas: 33 raíces, 259 imputables,
  hasta 5 niveles; secciones 169/177/83/16; tipos ORDEN 99, GASTO 93, ACTIVO
  92, PASIVO 50, RESULTADO 31, COSTO 29, PATRIMONIO 27, INGRESO 24.
- **Clasificación:** `tipo` de 8 valores (se agregaron `COSTO`, `RESULTADO` y
  `ORDEN`); `RESULTADO`/`ORDEN` son informativos y nunca imputables.
  `naturaleza` deudora/acreedora según grupo (se invierte en contra-cuentas con
  signo N del PDF). `imputable` = hoja con tipo contable real. `esBase = true`
  para las cuentas SCVS.
- **Cuentas por defecto:** modelo `ParametroCuenta` único por `[empresaId, uso]`
  con 14 usos (`UsoCuenta`), en lugar de columnas en `Empresa`/página de
  Parámetros. 13 se precargan; `COSTO_VENTAS` no tiene hoja clara en el
  catálogo SCVS y se sugiere crear una subcuenta bajo 5101 (p. ej. 510113)
  desde un atajo en la propia pestaña. `CAJA` y `BANCOS` apuntan ambos a 10101
  porque el catálogo no separa caja/bancos; la UI sugiere crear subcuentas por
  banco.
- **Reglas de negocio:** las cuentas base no se eliminan (solo desactivar); las
  subcuentas propias heredan tipo/naturaleza/sección, código numérico con
  prefijo del padre y sugerencia automática `siguienteCodigoHijo` (dos dígitos
  adicionales); al crear la primera hija el padre pasa a `imputable = false`;
  guardas por hijas activas, padre inactivo, asignaciones por defecto, etc.
  (detalle en `requerimientos-cliente.md`).
- **UI:** página `contabilidad/cuentas-contables` (solo contador) con dos
  pestañas: «Plan de cuentas» y «Cuentas por defecto». Las acciones de
  crear/editar devuelven `{ ok, codigo }` (sin redirect) para cerrar el panel,
  mostrar aviso, expandir ancestros y resaltar la fila nueva.

### 2. Archivos creados / modificados

| Archivo | Qué hace |
|---|---|
| `lib/catalogo-scvs.ts` | Catálogo SCVS extraído del PDF oficial (445 entradas + metadatos). |
| `lib/cuentas.ts` | Enums/labels, `CUENTAS_POR_DEFECTO` (14 usos + sugerencias), `siguienteCodigoHijo`, `normalizarTexto`. |
| `lib/catalogo-cuentas.ts` | `copiarCatalogoScvs`, `crearParametrosCuentaPorDefecto`, `provisionarPlanCuentas` (idempotentes). |
| `prisma/schema.prisma` + migración `20261222154627_plan_cuentas_scvs` | Modelos `CuentaContable`, `ParametroCuenta` y enums; relaciones en `Empresa`. |
| `prisma/seed.ts` | Provisiona el plan de cuentas al crear cada empresa; limpia las tablas nuevas al resembrar. |
| `prisma/crear-usuario.ts` | Además de crear el usuario/empresa, ahora llama a `provisionarPlanCuentas(empresa.id)` (idempotente) para que toda empresa nueva tenga el plan SCVS. |
| `prisma/provisionar-plan-cuentas.ts` + script `db:plan-cuentas` | Backfill idempotente para empresas existentes. |
| `app/actions/cuentas-contables.ts` | `crearCuentaAction`, `editarCuentaAction`, `cambiarEstadoCuentaAction`, `eliminarCuentaAction`, `guardarCuentasPorDefectoAction`. |
| `components/plan-cuentas.tsx` | UI completa: pestañas, árbol, filtros, panel lateral, confirmación de borrado y mapeo por defecto. |
| `app/(app)/empresa/[empresa]/contabilidad/cuentas-contables/page.tsx` | Página servidor (solo contador, consulta por `empresaId`, 404 para cliente). |

### 3. Verificación

- `npx tsc --noEmit` ✅, `npm run lint` ✅, `npm run build` ✅.
- HTTP en `:3055`: contadora → 200 (empresas 3 y 4); cliente → 404; sin sesión
  → 307 a `/login`.
- **Playwright (Chrome headless) sobre la empresa 4**, con limpieza y
  restauración del estado al final:
  - Crear subcuenta 1010101 bajo 10101 (código sugerido, padre pasa a
    agrupación, aviso y resaltado).
  - Editar nombre con código bloqueado.
  - Activar/desactivar; bloqueo al desactivar 10101 con hija activa.
  - Validaciones de código: prefijo incorrecto, prefijo de cuentas existentes
    (101020), dependencia de otra cuenta (101010101), duplicado (10101).
  - Cuentas por defecto: aviso de asignaciones obsoletas (CAJA/BANCOS → 10101
    agrupación), rechazo al guardar con BANCOS aún inválido, guardado correcto
    tras corregir; badge «Por defecto» y botón eliminar deshabilitado en la
    cuenta asignada; bloqueo al desmarcar «imputable» si está asignada.
  - Atajo «Crear subcuenta bajo 5101» → 510113, asignación de COSTO_VENTAS →
    14/14, bloqueo de desactivación por estar asignada.
  - Limpieza: desasignar, eliminar cuentas propias, restaurar 10101 imputable
    y cuentas por defecto → estado 445 cuentas / 0 propias / 13/14.
  - Búsqueda y filtros: «credito» encuentra «CRÉDITO» (sin tildes), 3
    coincidencias con 5 ancestros; filtro ORDEN 99; estado vacío; expandir (445
    filas) / contraer (33 raíces); cuenta ORDEN con checkbox imputable
    deshabilitado.
  - Sin errores de consola ni de hidratación en las corridas finales.
- **Datos demo:** ambas empresas (3 y 4) tienen 445 cuentas, 259 de movimiento,
  0 propias y 13 parámetros. No se volvió a ejecutar `db:seed` para no cambiar
  los IDs de demo; la provisión es la misma que ya se probó con
  `npm run db:plan-cuentas`.
- **Alta de empresa real:** se probó `prisma/crear-usuario.ts` con una empresa
  temporal (RUC 9999999999999) → creó 445 cuentas (259 imputables) y 13
  parámetros; luego se eliminó la empresa y el usuario de prueba. La base quedó
  solo con las empresas demo 3 y 4.

### 4. Problemas encontrados y correcciones

1. **Falta de `name="id"` en el formulario de edición** → la edición fallaba
   con error de validación; se agregó el input oculto y se probó de nuevo.
2. **Hidratación en la primera carga** (mismatch de atributos en dev): no se
   reprodujo en corridas posteriores; probablemente artefacto de compilación en
   caliente de Turbopack. Las corridas finales no reportaron errores.
3. **Contador de coincidencias en filtros** mostraba el total de filas
   incluyendo ancestros; se separó en «N coincidencias · M filas visibles con
   sus agrupaciones».
4. **Guardar cuentas por defecto con una asignación obsoleta** es rechazado
   (comportamiento intencional): si un padre pasa a agrupación, hay que
   reasignar todos los usos que apuntaban a él. En la prueba, CAJA y BANCOS
   apuntaban a 10101 y ambos debieron moverse antes de guardar.
5. **Retirar una subcuenta heredada:** al eliminar la última hija, el padre no
   recupera automáticamente `imputable`; el contador debe marcarlo de nuevo en
   «Editar» (probado en la limpieza). Es coherente con el catálogo, pero conviene
   confirmar con el cliente si prefiere restauración automática.

### 5. Preguntas abiertas (sin cambios, no bloquean)

- **R1:** ¿RIMPE usa el mismo catálogo? ¿Exportar plan de cuentas en formato
  Super? ¿«Configurar cuentas» incluye más parámetros contables?
- **R2:** ¿porcentajes precargados del SRI y editables o 100 % configurables?
  ¿Vigencias por año? ¿Tipos usados?
- **R3:** ¿el detalle muestra solo el comprobante o también el asiento? ¿En
  todos los estados?
- **R4:** ¿SOAP automático desde el inicio o XML/CSV primero? ¿Certificado
  `.p12` disponible? ¿Alcance de «Emitidos»? ¿«Procesado» automático o manual?
  ¿Anulados excluidos y notas de crédito revierten el asiento?

### 6. Próximo paso

Seguir con **R3 (icono «Ver» en contabilizados)** y luego el **núcleo contable
(libro diario + generador de diarios)** que consuma `ParametroCuenta` y cierre
los criterios de aceptación de R1. Después R2 y R4. Actualizar `docs/` en cada
avance.

---

## 2026-12-22 — Sesión 4: R3 (icono «Ver») + núcleo contable Fase 2.2–2.4

Se implementó el requerimiento **R3** y todo el **núcleo contable** que faltaba
de la Fase 2: centros de costo, libro diario + libro mayor, asiento manual,
generador de diarios conectado a los documentos y «Asientos mayorizados» real
en el dashboard. Con esto el generador consume `ParametroCuenta` y se cierran
los criterios de aceptación de **R1** y **R3**. **No se hizo commit ni push**.

### 1. Decisiones tomadas

- **Esquema contable** (migración `20261222174849_nucleo_contable`):
  - `CentroCosto` (`empresaId`, `codigo`, `nombre`, `activo`; único
    `[empresaId, codigo]`).
  - `Asiento` (`empresaId`, `numero` correlativo por empresa, `fecha`,
    `concepto`, `estado` `CONTABILIZADO`/`ANULADO`, `origen`
    `MANUAL`/`VENTA`/`COMPRA`/`GASTO`, `origenId?`; únicos `[empresaId, numero]`
    y `[empresaId, origen, origenId]`).
  - `AsientoDetalle` (`asientoId` con `onDelete: Cascade`, `cuentaId` con
    `Restrict`, `centroCostoId?` con `SetNull`, `debe`/`haber` `Decimal(14,2)`,
    `tercero?`, `documento?`).
  - `Venta` gana `tipoIngreso` (`BIENES`/`SERVICIOS`, por defecto `BIENES`) y
    `formaPago` (`CREDITO`/`CAJA`/`BANCO`, por defecto `CREDITO`); `Compra` y
    `Gasto` ganan `formaPago` (por defecto `CREDITO` y `CAJA`).
- **Reglas del generador** (en `lib/contabilidad/generador.ts`; labels y
  constantes client-safe en `lib/reglas-contables.ts`):
  - **Venta:** Debe Clientes/Caja/Banco por el **neto a cobrar** (total −
    retenciones) + retenciones recibidas (renta e IVA); Haber Ventas de
    bienes/servicios (subtotal) + IVA ventas. `NOTA_CREDITO` invierte debe y
    haber.
  - **Compra:** Debe Inventario (subtotal; si `deducible = false` el IVA se
    suma al inventario en vez de ir a IVA compras) + IVA compras si es
    deducible; Haber Proveedores/Caja/Banco por el neto a pagar + retenciones
    emitidas.
  - **Gasto:** Debe la cuenta SCVS de la categoría
    (`CUENTA_GASTO_POR_CATEGORIA`: Arrendamiento 520109, Servicios 520118,
    Transporte 520115, Suministros 520128, Honorarios 520105, Marketing
    520111, Otros 520128); IVA al gasto si no es deducible o a IVA compras si
    lo es; Haber Caja/Banco por el total.
  - **Validación:** `exigirUso` (cuenta configurada, activa, imputable y del
    tipo correcto), `exigirCuentaGasto` (existe, activa, imputable, tipo
    GASTO), `validarLineas` (≥2 líneas, una sola columna por línea, debe =
    haber) y `validarCuentasYCentros` dentro de `insertarAsiento` (cuenta de
    la empresa, activa, imputable; centro de la empresa y activo).
  - **Idempotencia y reversión:** único `[empresaId, origen, origenId]`;
    `eliminarAsientosDeOrigen` elimina el asiento cuando el documento vuelve a
    Pendiente/Anulado o se elimina.
- **Integración transaccional:** «Contabilizar» en Ventas y Compras y el alta
  de Gastos generan el asiento en la misma transacción; si falla, la acción
  devuelve un error claro (toast), hace rollback y sugiere guardar como
  Pendiente. `AccionesDocumento` muestra el error en un aviso fijo abajo a la
  derecha (`role="alert"`, cerrable).
- **Asiento manual y anulación:** formulario con líneas dinámicas (cuenta,
  centro de costo, tercero, documento, debe, haber), totales y cuadre en vivo.
  El servidor valida todo y `insertarAsiento` revalida. Solo los asientos
  `MANUAL` se pueden anular desde el libro diario (pasan a `ANULADO`); los
  automáticos se revierten desde su documento. El libro mayor excluye los
  anulados.
- **R3 — icono «Ver»:** visible en todos los estados (primario en
  Contabilizada, atenuado en el resto) para contador y cliente. En Ventas y
  Compras la última columna se llama «Acciones» para el contador y «Ver» para
  el cliente; Gastos tiene columna «Ver». El modal muestra comprobante, montos
  (retenciones como importes negativos y neto), y el asiento contable con
  badge «Cuadra»/«No cuadra». Si está contabilizado sin asiento, indica cómo
  generarlo; si está Pendiente/Anulado, explica que no tiene asiento. Las
  páginas consultan el asiento `CONTABILIZADO` por `origen`/`origenId` y lo
  pasan como `vistaAsiento`.
- **Generar diarios:** pantalla con revisión de configuración (13 usos + 7
  categorías de gasto), tarjetas de pendientes, listado de documentos
  contabilizados sin asiento y botón para generar el lote en una transacción
  (timeout 120 s). Enlaces a Cuentas por defecto, Libro diario y Nuevo asiento
  manual. Tras generar muestra resultado y errores; estado vacío si todo está
  contabilizado.
- **Dashboard:** «Asientos mayorizados» es real (`contarDocumentosSinAsientoEn
  Rango`): documentos `CONTABILIZADA` del mes anterior sin asiento
  `CONTABILIZADO`; suma al badge de pendientes del cierre.

### 2. Archivos creados / modificados

| Archivo | Qué hace |
|---|---|
| `prisma/schema.prisma` + migración `20261222174849_nucleo_contable` | Modelos `CentroCosto`, `Asiento`, `AsientoDetalle` y enums `EstadoAsiento`/`OrigenAsiento`; campos `tipoIngreso`/`formaPago` en `Venta`, `Compra`, `Gasto`. |
| `lib/reglas-contables.ts` | Labels de origen/estado/forma de pago, `formatearNumeroAsiento`, `CUENTA_GASTO_POR_CATEGORIA`, `CATEGORIAS_GASTO`, `cuentaGastoPorCategoria` (client-safe). |
| `lib/contabilidad/generador.ts` | Reglas venta/compra/gasto, validaciones, `insertarAsiento`, `crearAsientoManual`, `generarAsientoVenta/Compra/Gasto`, `eliminarAsientosDeOrigen`, `generarPendientes`, `contarPendientes`, `obtenerPendientesGenerador`, `contarDocumentosSinAsientoEnRango`, `revisarConfiguracionGenerador`. |
| `app/actions/asientos.ts` | `crearAsientoManualAction`, `anularAsientoAction`, `generarPendientesAction` (Zod + `requireEmpresa`). |
| `app/actions/ventas.ts`, `compras.ts`, `catalogos.ts` | Generación/reversión transaccional del asiento; `formaPago`/`tipoIngreso`; corrección del parseo de checkbox `deducible` (`casilla` con `z.preprocess`). |
| `components/form-venta.tsx`, `form-compra.tsx`, `forms-catalogo.tsx` | Campos nuevos (tipo de ingreso, forma de pago, deducible) y `role="alert"` en los errores. |
| `components/acciones-documento.tsx` | Toast de error al contabilizar/revertir/eliminar. |
| `app/actions/centros-costos.ts`, `components/centros-costo.tsx`, `.../contabilidad/centros-costos/page.tsx` | CRUD de centros de costo (código en mayúsculas, único por empresa, eliminar bloqueado con movimientos). |
| `components/libro-diario.tsx`, `.../contabilidad/libros-diarios/page.tsx` | Libro diario (filtros, detalle modal, anular manual) y libro mayor (selector de cuenta, saldo acumulado, excluye anulados). |
| `components/form-asiento-manual.tsx`, `.../libros-diarios/nuevo/page.tsx` | Formulario de asiento manual con líneas dinámicas, totales/cuadre en vivo y validación de servidor. |
| `components/generador-diarios.tsx`, `.../contabilidad/generador-diarios/page.tsx` | Pantalla de configuración + generación en lote de asientos pendientes. |
| `lib/documentos.ts`, `components/ver-documento.tsx` | View-models de solo lectura (`vistaVenta`, `vistaCompra`, `vistaGasto`, `vistaAsiento`) y ventana modal «Ver» (R3) accesible. |
| `.../ventas/page.tsx`, `.../compras/page.tsx`, `.../gastos/page.tsx` | Adjuntan el asiento contabilizado y pasan `vistaAsiento` al modal «Ver»; encabezados «Acciones»/«Ver». |
| `lib/dashboard.ts`, `.../dashboard/page.tsx` | `asientosNoMayorizados` real (mes anterior) y badge de cierre. |
| `components/plan-cuentas.tsx`, `.../cuentas-contables/page.tsx` | `tabInicial` y soporte `?tab=defecto` para abrir directo «Cuentas por defecto». |
| `prisma/seed.ts` | Limpia `AsientoDetalle`, `Asiento` y `CentroCosto` antes de resembrar (el seed deja las empresas sin asientos para probar el generador). |
| `app/layout.tsx`, `components/app-shell.tsx` | Tema sin script inline: la cookie `tema` se lee en el layout raíz (server component) y aplica la clase `dark` en `<html>`; el botón de tema actualiza la clase y la cookie. |

### 3. Verificación

- `npx tsc --noEmit` ✅, `npm run lint` ✅, `npm run build` ✅ (build de
  producción con todas las rutas nuevas).
- **Playwright (Chrome headless) — `nucleo-e2e.mjs`**, partiendo de la base
  demo resembrada (empresas 3 y 4 con IDs preservados; usuarios 3 y 4):
  - Dashboard antes de generar: tarjeta «Cierre de Nov 2026», fila «Asientos
    mayorizados» con 19 pendientes reales (documentos de noviembre sin asiento).
  - Centros de costo: estado vacío, alta ADMIN/VENTAS, duplicado rechazado
    (case-insensitive), edición, desactivar/reactivar.
  - Generar diarios (empresa 4): 13/13 cuentas por defecto y 7/7 categorías de
    gasto correctas; 154 ventas + 132 compras + 48 gastos pendientes; botón
    «Generar 334 asientos» → 334 generados sin errores; estado vacío; botón
    deshabilitado. **BD: 334 asientos contabilizados, 0 descuadrados, 0 con
    menos de 2 líneas; 154 VENTA + 132 COMPRA + 48 GASTO.**
  - R3 con asiento real: venta `001-001-000000152` muestra asiento 000NNN que
    cuadra, líneas 101020502, 1010502, 1010501, 4101, 2010701 y montos
    $4,051.34 / $37.00 / $166.49 / $3,699.85 / $554.98 / total $4,254.83;
    campos tipo de ingreso y forma de pago.
  - Asiento manual: diferencia $10.00 visible en vivo, servidor rechaza
    descuadre con mensaje `debe $100.00 y haber $90.00`; al corregir se crea
    el asiento 000335 con centro de costo, tercero y documento; búsqueda por
    concepto; modal con badge «Cuadra»; anulación desde el modal y fila
    «Anulado»; el mayor de 10101 no lo incluye.
  - Asiento automático: el modal avisa que se genera automáticamente y no
    ofrece «Anular asiento».
  - Libro mayor: selector de cuenta, tarjetas de totales y saldo final,
    columna de saldo acumulado, movimientos contabilizados.
  - Centros de costo: eliminar ADMIN bloqueado (1 movimiento, sugiere
    desactivar), desactivar permitido; VENTAS sin movimientos se elimina.
  - Venta pendiente `001-001-000000151`: contabilizar genera asiento y el modal
    lo muestra cuadrado; volver a pendiente elimina el asiento y el modal
    vuelve a mostrar el mensaje de pendiente.
  - Cuenta por defecto inactiva: se desactiva 10101; al crear una venta
    `CONTABILIZADA` por caja el servidor responde «No se pudo contabilizar la
    venta: La cuenta por defecto «Caja general» (10101 …) está inactiva…»,
    sugiere guardar como Pendiente, no crea la venta (rollback); se guarda como
    Pendiente; al reactivar 10101 se contabiliza y el asiento cuadra
    (CAJA 115 / VENTAS_BIENES 100 / IVA_VENTAS 15); al eliminarla se elimina
    su asiento en cascada.
  - Nota de crédito de servicios pagada por banco: invierte debe/haber, usa
    4102, 2010701 y 10101, montos 200/30/230, no usa 4101; se elimina con su
    asiento.
  - Compra no deducible: el IVA va al inventario (1010306 por $115.00 contra
    2010301), no usa IVA compras (1010501); se elimina con su asiento.
  - Gasto no deducible pagado por banco: debe 520118 y haber 10101 por
    $115.00, sin IVA compras; el gasto de prueba se limpió en BD.
  - Dashboard después: «Cierre de Nov 2026» con badge «Completo», «Sin
    pendientes» y sin los 19 pendientes. BD final empresa 4: 334 asientos
    contabilizados + 1 manual anulado.
  - Generar diarios empresa 3: 149 ventas + 121 compras + 48 gastos → botón
    «Generar 318 asientos» → 318 contabilizados; empresa 4 intacta (334).
  - Cliente (empresa 3): 404 en centros de costo, libro diario, nuevo asiento,
    generar diarios y cuentas contables; dashboard 200; en Ventas ve el asiento
    real en la ventana «Ver» sin acciones de escritura.
  - **Resultado final:** 135 comprobaciones ✓, `✅ TODO OK`, `EXIT=0` y **0
    errores de consola** (tras eliminar el script de tema).
- Capturas revisadas: `nucleo-generador-antes.png`,
  `nucleo-generador-despues.png`, `nucleo-r3-venta-asiento.png`,
  `nucleo-libro-diario.png`, `nucleo-libro-mayor.png`, `nucleo-centros.png`,
  `nucleo-cliente-venta-asiento.png`.

### 4. Problemas encontrados y correcciones

1. **Cliente Prisma obsoleto en el servidor de desarrollo:** tras generar el
   cliente con los modelos nuevos, las páginas devolvían 500
   (`Cannot read properties of undefined (reading 'findMany')` en
   `prisma.asiento`). Se reinició `next dev` y quedó resuelto.
2. **React 19 reinicia los campos no controlados del formulario tras la
   action:** en el asiento manual, tras el rechazo por descuadre, el campo
   `concepto` (no controlado) se vaciaba y el navegador bloqueaba el segundo
   envío por `required`. Se pasaron `fecha` y `concepto` a estado controlado.
3. **Avisos de error sin `role="alert"`:** se agregó `role="alert"` a los
   contenedores de error de `form-venta`, `form-compra`, `forms-catalogo`
   (`ErrorForm`) y `centros-costo`; en los e2e se filtra el alert por texto
   para no chocar con el `route-announcer` de Next.
4. **Tabla del modal de asiento recortada:** el modal de libro diario tenía
   `max-w-3xl` y la columna «Haber» quedaba cortada; se amplió a `max-w-5xl`
   con contenedor `overflow-x-auto` y `min-w` reducido en la columna Nombre.
5. **Aviso de React por `<script>` del tema en `app/layout.tsx`:** el script
   inline (`dangerouslySetInnerHTML`) y luego `<Script strategy="beforeInteractive">`
   de `next/script` seguían disparando el aviso «Encountered a script tag while
   rendering React component» en algunas navegaciones cliente (2 avisos en el
   e2e). Se eliminó el script: el tema se guarda en la cookie `tema`
   (`path=/; max-age=1 año; samesite=lax`), el layout raíz lee la cookie y pone
   la clase `dark` en `<html>`, y el botón «Cambiar tema» actualiza la clase y
   la cookie. Se verificó que el tema persiste tras recargar sin parpadeo y sin
   errores de consola.
6. **`prisma/seed.ts` no limpiaba las tablas contables:** al resembrar fallaba
   por las claves foráneas; se agregó el borrado de `AsientoDetalle`,
   `Asiento` y `CentroCosto` al inicio. Para conservar los IDs demo (empresas
   3/4 y usuarios 3/4) se truncaron las tablas con `RESTART IDENTITY` y se
   fijaron las secuencias de `Usuario` y `Empresa` en 2 antes del seed.
7. **Checkbox «deducible» en compras/proveedores/gastos:** `z.coerce.boolean()`
   con `.default(true)` dejaba el valor en `true` aunque se desmarcara; se
   corrigió con `z.preprocess` (`casilla`) y se probó con compra y gasto no
   deducibles.

### 5. Estado de la base demo tras la verificación

- Empresa 4: 334 asientos contabilizados (154 ventas, 132 compras, 48 gastos)
  + 1 asiento manual anulado; 1 centro de costo (`ADMIN`, inactivo, con 1
  movimiento). Empresa 3: 318 asientos contabilizados (149 ventas, 121
  compras, 48 gastos). Las cuentas por defecto y el plan SCVS quedaron como
  estaban (445 cuentas, 13 parámetros por empresa). Los documentos de prueba
  creados por el e2e se eliminaron; la venta `001-001-000000151` quedó
  nuevamente Pendiente.
- Para volver al estado «sin asientos» (probar el generador desde cero):
  resembrar con el procedimiento de truncado + seed descrito en el punto 4.6.

### 6. Preguntas abiertas (sin cambios, no bloquean)

- **R1:** ¿RIMPE usa el mismo catálogo? ¿Exportar plan de cuentas en formato
  Super? ¿«Configurar cuentas» incluye más parámetros contables?
- **R2:** ¿porcentajes precargados del SRI y editables o 100 % configurables?
  ¿Vigencias por año? ¿Tipos usados?
- **R3:** ¿la ventana «Ver» debe permitir imprimir/exportar a PDF? (el resto
  quedó resuelto: muestra comprobante + asiento y está en todos los estados).
- **R4:** ¿SOAP automático desde el inicio o XML/CSV primero? ¿Certificado
  `.p12` disponible? ¿Alcance de «Emitidos»? ¿«Procesado» automático o manual?
  ¿Anulados excluidos y notas de crédito revierten el asiento?

### 7. Próximo paso

**R2 — Porcentajes de retención** (catálogo configurable + cálculo automático
en compras y ventas) y luego **R4 — Bandeja de Comprobantes SRI** (modelo +
ventana + flujo Recibido → Procesado → Contabilizado; importación XML primero,
SOAP con la Fase 6). En paralelo, cuando se necesite para la demo comercial,
**Fase 1.1–1.2** (parámetros de la empresa y usuarios). Resto de Fase 2:
asiento de cierre e índices financieros; informes de balances y libros en
Fase 4. Actualizar `docs/` en cada avance.
