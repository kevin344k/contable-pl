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

---

## 2026-12-22 — Sesión 5: R2 implementado — Porcentajes de retención

### 1. Decisiones tomadas

- **Modelo y migración `20261222213557_retenciones`:**
  - `TipoRetencion` por empresa (`empresaId`, `codigo`, `descripcion`, enum
    `ImpuestoRetencion` `RENTA`/`IVA`, `porcentaje` Decimal(5,2),
    `vigenciaDesde`/`vigenciaHasta` `@db.Date` opcionales, `activo`, `esBase`,
    `createdAt`/`updatedAt`; único `[empresaId, codigo]`).
  - «Foto» del porcentaje aplicado en `Venta` y `Compra`: FK
    `retRentaTipoId`/`retIvaTipoId` (`onDelete: SetNull`) + `retRentaPct` /
    `retIvaPct` Decimal(5,2) opcionales. El monto sigue en `retRenta`/`retIva`.
    Así, editar o desactivar un tipo después no altera los documentos ya
    registrados, y los reportes usan el porcentaje histórico guardado.
- **Catálogo base (9 tipos referenciales del SRI, editables):**
  - Renta: `303` Honorarios profesionales 10 %, `304` Servicios 2 %, `307`
    Adquisición de bienes 1 %, `309` Arrendamiento de bienes inmuebles 10 %.
  - IVA: `721` 10 %, `723` 20 %, `725` 30 %, `727` 70 %, `729` 100 %.
  - `lib/retenciones.ts` (seguro para cliente): constantes, etiquetas,
    `calcularRetencion(base, pct)` redondeado a 2 decimales y
    `porcentajeTexto`. Los códigos/porcentajes base son referenciales porque
    la tabla oficial del SRI no estaba disponible en línea (websearch con
    error 402); quedan como pregunta abierta a L. Almeida.
  - `lib/catalogo-retenciones.ts`: `provisionarTiposRetencion` idempotente (no
    duplica ni pisa cambios) y `resolverTipoRetencion` (valida pertenencia a la
    empresa, impuesto, activo y vigencia a la fecha del comprobante). Se
    integró en `provisionarPlanCuentas` para que el seed y
    `prisma/crear-usuario.ts` creen los 9 tipos en empresas nuevas; para
    empresas existentes se agregó `npm run db:retenciones`
    (`prisma/provisionar-retenciones.ts`).
- **Reglas del catálogo:**
  - Código obligatorio, único por empresa (case-insensitive), se guarda en
    mayúsculas (letras, números, guion/guion bajo; máx. 10).
  - Porcentaje `> 0` y `<= 100`; vigencia `desde <= hasta`; fechas opcionales
    (sin fechas = permanente).
  - Tipos base (`esBase`): se editan, activan/desactivan, pero **no se
    eliminan**. Un tipo usado en documentos tampoco se elimina (se sugiere
    desactivar) y no se le puede cambiar el impuesto; el modal lo bloquea y el
    servidor lo revalida.
- **Integración en formularios y servidor:**
  - `FormVenta` y `FormCompra` agregan selects `retRentaTipoId` y
    `retIvaTipoId` con los tipos activos; «Sin retención» = `0`.
  - Al elegir tipo sugieren `base × %` (renta sobre subtotal, IVA sobre IVA) y
    recalculan al cambiar la base mientras el monto no se haya editado a mano
    (`retRentaManual`/`retIvaManual`). El monto se puede editar. El resumen
    lateral muestra retención de renta, retención de IVA con su porcentaje y el
    **neto a cobrar/pagar**.
  - `crearVentaAction`/`crearCompraAction` revalidan el tipo en servidor
    (inactivo, fuera de vigencia o de otro impuesto → error visible y no se
    guarda) y persisten `retRentaTipoId`/`retRentaPct` y
    `retIvaTipoId`/`retIvaPct` junto con los montos.
  - `lib/documentos.ts` (R3) muestra en la etiqueta de cada retención el tipo y
    el porcentaje guardado, p. ej. `Retención en la fuente (renta) (303 · 10%)`
    y `Retención de IVA (725 · 30%)`; las páginas de Ventas/Compras incluyen
    las relaciones `retRentaTipo`/`retIvaTipo`.
- **Pantalla de Retenciones (`contabilidad/retenciones`, solo contador):**
  - Pestañas Catálogo de tipos / Retenciones en ventas / Retenciones en
    compras. El catálogo lista código (con badge «Base»), descripción,
    impuesto, %, vigencia, usos, estado y acciones; modal de alta/edición con
    todas las validaciones; activar/desactivar y eliminar con confirmación.
  - Los informes se implementaron como componente servidor reutilizable
    `components/reporte-retenciones.tsx`, usado también en las rutas reales
    `informes/retenciones-ventas` e `informes/retenciones-compras` (sustituyen
    el cascarón; el cliente puede leerlos en modo lectura).
  - Reporte: 4 tarjetas (documentos con retención, retención de renta,
    retención de IVA, total retenido), filtros GET por texto y rango de fechas,
    **resumen por tipo** (impuesto, código, descripción, %, documentos, base,
    monto) y **detalle** por documento (subtotal, retención renta con % y
    código, IVA, retención IVA con % y código, total retenido) con fila de
    totales. Todos los totales se calculan sobre los campos guardados en los
    documentos (sin recalcular con el porcentaje actual del catálogo).
- **Seed demo:** se agregó la limpieza de `TipoRetencion` y, al crear cada
  empresa, los documentos con retención guardan tipo y porcentaje coherentes
  con sus montos (ventas: 307 1 % y 725 30 %; compras: 304 2 % y 725 30 %).
  No se alteró la secuencia del PRNG ni las fórmulas de montos, así que los
  conteos demo (309 ventas, 254 compras, 96 gastos) se mantienen.

### 2. Archivos creados / modificados

- **Nuevos:** `lib/retenciones.ts`, `lib/catalogo-retenciones.ts`,
  `app/actions/retenciones.ts`, `components/tipos-retencion.tsx`,
  `components/reporte-retenciones.tsx`,
  `app/(app)/empresa/[empresa]/contabilidad/retenciones/page.tsx`,
  `app/(app)/empresa/[empresa]/informes/retenciones-ventas/page.tsx`,
  `app/(app)/empresa/[empresa]/informes/retenciones-compras/page.tsx`,
  `prisma/provisionar-retenciones.ts`,
  `prisma/migrations/20261222213557_retenciones/migration.sql`.
- **Modificados:** `prisma/schema.prisma`, `prisma/seed.ts`,
  `prisma/crear-usuario.ts`, `prisma/provisionar-plan-cuentas.ts`,
  `lib/catalogo-cuentas.ts`, `lib/documentos.ts`, `app/actions/ventas.ts`,
  `app/actions/compras.ts`, `components/form-venta.tsx`,
  `components/form-compra.tsx`,
  `app/(app)/empresa/[empresa]/ventas/crear/page.tsx`,
  `app/(app)/empresa/[empresa]/compras/crear/page.tsx`,
  `app/(app)/empresa/[empresa]/ventas/page.tsx`,
  `app/(app)/empresa/[empresa]/compras/page.tsx`, `package.json`
  (`db:retenciones`), documentación.

### 3. Verificación

- `npx prisma validate` ✅; migración `20261222213557_retenciones` aplicada con
  `npm run db:migrate` y cliente Prisma regenerado; servidor dev reiniciado.
- Backfill sobre las empresas demo existentes: `npm run db:retenciones` → +9
  tipos en empresa 3 y +9 en empresa 4 (idempotente).
- Reset limpio + seed (TRUNCATE con `TipoRetencion` incluido, secuencias de
  `Usuario` y `Empresa` en 2): empresas 3 y 4, 890 cuentas, 26 parámetros,
  18 tipos de retención, 309 ventas, 254 compras, 96 gastos; todas las ventas y
  compras con retención quedaron con `retRentaPct`/`retIvaPct` (0 filas con
  monto y sin porcentaje).
- HTTP: `/empresa/4/contabilidad/retenciones` (200, y `?vista=ventas` /
  `?vista=compras` 200), `/empresa/4/informes/retenciones-ventas` y
  `-compras` 200, `ventas/crear` y `compras/crear` 200; cliente 404 en
  `/empresa/3/contabilidad/retenciones` y 200 en
  `/empresa/3/informes/retenciones-ventas`.
- **E2E R2** (`/private/.../opencode/e2e/r2-e2e.mjs`, log `r2-e2e.log`):
  **109 comprobaciones ✓, `✅ TODO OK`, `EXIT=0`, 0 errores de consola.** Cubre:
  - catálogo base (9 tipos, 4 renta, 5 IVA, badges Base, sin botón eliminar
    en base) y stats;
  - crear tipo propio con código a minúsculas → guardado en mayúsculas;
    validaciones de código duplicado y vigencia inválida; tipo con vigencia
    vencida; crear y eliminar tipo temporal;
  - venta: selectores de renta/IVA, IVA 15 % automático, 303 10 % sugiere
    100.00 sobre 1000, monto editable a 99.99, 725 30 % sugiere 45.00 sobre
    150, resumen con porcentajes y neto 1,005.01, guardado con snapshot
    (99.99 | 10.00 | 303 | 45.00 | 30.00 | 725 | PENDIENTE) y modal «Ver» con
    `303 · 10%` y `725 · 30%`;
  - compra: 304 2 % sugiere 20.00, tipo propio RET-01 15 % sugiere 22.50,
    neto 1,107.50, snapshot (20.00 | 2.00 | 304 | 22.50 | 15.00 | RET-01) y
    modal «Ver» con tipo y porcentaje;
  - reportes de ventas y compras: tarjetas, cantidades y totales contra SQL
    (ventas: 92 docs, renta $2,111.34, IVA $9,096.12, total $11,207.46;
    compras: 58 docs con retención, totales contra DB), filtro por comprobante
    (1 documento, detalle y resumen por tipo con montos y bases), limpiar
    filtros, informe de ventas y de compras;
  - editar 303 de 10 % a 12 % (y restaurar) y 304 de 2 % a 2.5 % (y restaurar):
    los documentos históricos conservan `retRentaPct` 10.00 / 2.00, los
    totales del reporte no cambian y el reporte sigue mostrando el porcentaje
    antiguo; impuesto bloqueado en 304 (hidden RENTA);
  - RET-01 con 1 uso: no se elimina (alerta «1 documento(s)»), se desactiva y
    desaparece de `compras/crear`; la compra histórica conserva 15 % y el
    reporte de compras sigue mostrando `15% · RET-01`;
  - venta con VIG-OLD (vigencia hasta 2025-12-31) → error de servidor «no está
    vigente para la fecha del comprobante» y no se guarda; venta con tipo de
    renta inyectado en el select de IVA → error «no corresponde al impuesto de
    iva» y no se guarda;
  - cliente: 404 en catálogo, 200 en informe de retenciones de ventas de su
    empresa con totales que coinciden con SQL y sin acciones de edición.
- **Regresión** (`nucleo-e2e.mjs`, log `nucleo-e2e-r2reg.log`) tras reset+seed:
  **135 comprobaciones ✓, `✅ TODO OK`, `EXIT=0`**.
- `npx tsc --noEmit` ✅, `npm run lint` ✅, `npm run build` ✅ (todas las rutas
  nuevas aparecen como dinámicas `ƒ`, incluidas `contabilidad/retenciones` e
  `informes/retenciones-ventas` / `-compras`). Servidor dev reiniciado en
  `:3055` tras el build.

### 4. Problemas encontrados y correcciones

1. **Relación de `Venta` sin actualizar:** al editar `schema.prisma` quedó
   aplicada la relación en `Compra` y en `TipoRetencion`, pero el primer
   reemplazo en `Venta` no coincidió por indentación; `prisma validate` avisó
   «missing an opposite relation field on the model Venta». Se agregaron
   `retRentaTipoId`/`retRentaPct`/`retIvaTipoId`/`retIvaPct` y las relaciones
   `retRentaTipo`/`retIvaTipo` en `Venta` y se validó antes de migrar.
2. **Tres asserts mal escritos en el e2e R2** (no errores de la app): se
   esperaba `f` en vez de `false` al concatenar un booleano en SQL; el neto de
   la compra de prueba es `1150 − 20 − 22.50 = 1,107.50` (no 1,042.50); y una
   condición contradictoria sobre `45.00`. Se corrigieron, se reseteó la base
   con seed y la corrida completa pasó (109 ✓).
3. **Compilación inicial lenta en dev:** las primeras visitas a las rutas
   nuevas tardaron ~10–20 s por compilación de Turbopack; luego ~1 s. No es
   un defecto de la app.
4. **Convención de fechas de vigencia:** las fechas `@db.Date` se guardan como
   medianoche UTC y la fecha del comprobante es mediodía local; para comparar
   sin desfase de un día se normaliza la fecha del comprobante a día calendario
   UTC (`soloDia`) antes de contrastar con `vigenciaDesde`/`vigenciaHasta`.

### 5. Estado de la base demo tras la verificación

- Igual que al cierre de la sesión 4 tras la regresión final:
  - Empresa 4: 154 ventas CONTABILIZADA + 3 PENDIENTE, 132 compras
    CONTABILIZADA, 48 gastos, 334 asientos contabilizados (+1 manual anulado),
    1 centro de costo `ADMIN` inactivo; 9 tipos de retención base.
  - Empresa 3: 149 ventas CONTABILIZADA + 3 PENDIENTE, 121 compras
    CONTABILIZADA + 1 PENDIENTE, 48 gastos, 318 asientos contabilizados;
    9 tipos de retención base.
  - 445 cuentas y 13 parámetros por empresa; los 9 tipos base quedaron activos
    con sus porcentajes originales.
- Documentos con retención y porcentaje guardado:
  - Ventas: empresa 3 → 91 docs (renta $2,076.59, IVA $9,344.57); empresa 4 →
    91 docs (renta $2,011.35, IVA $9,051.12); todas con `retRentaPct` 1.00 y
    `retIvaPct` 30.00.
  - Compras: empresa 3 → 56 docs (renta $2,519.11, IVA $5,667.90); empresa 4 →
    77 docs (renta $3,531.14, IVA $7,945.03); todas con `retRentaPct` 2.00 y
    `retIvaPct` 30.00.
- Los datos de prueba del e2e R2 (RET-01, VIG-OLD, venta/compra extra) se
  limpiaron con el reset + seed previo a la regresión final.

### 6. Preguntas abiertas (sin cambios, no bloquean)

- **R1:** ¿RIMPE usa el mismo catálogo? ¿Exportar plan de cuentas en formato
  Super? ¿«Configurar cuentas» incluye más parámetros contables?
- **R2:** ¿los 9 tipos base y sus códigos/porcentajes son los que usa la
  socia? ¿Administración completa del catálogo o solo edición de los base?
  ¿Vigencias por año? ¿La retención de IVA depende del tipo de contribuyente
  del proveedor (hoy se elige entre 10/20/30/70/100 %)?
- **R3:** ¿la ventana «Ver» debe permitir imprimir/exportar a PDF?
- **R4:** ¿SOAP automático desde el inicio o XML/CSV primero? ¿Certificado
  `.p12` disponible? ¿Alcance de «Emitidos»? ¿«Procesado» automático o manual?
  ¿Anulados excluidos y notas de crédito revierten el asiento?

### 7. Próximo paso

**R4 — Bandeja de Comprobantes SRI** (modelo del comprobante electrónico +
ventana con pestañas/filtros + flujo Recibido → Procesado → Contabilizado;
importación XML/CSV primero y descarga SOAP con la Fase 6). Después:
comprobante de retención emitido/recibido y su asiento, ATS XML, formularios
103/104 y anulados con motivo (resto de Fase 3); en paralelo **Fase 1.1–1.2**
(parámetros de la empresa y usuarios) cuando se necesite para la demo
comercial. Actualizar `docs/` en cada avance.

---

## 2026-12-22 — Sesión 6: R4 (base) implementado — Bandeja de Comprobantes SRI

### 1. Decisiones tomadas

- **Modelo y migración `20261222220904_comprobantes_sri`:**
  - `ComprobanteSri` por empresa con `direccion`
    (`RECIBIDO`/`EMITIDO`), enum `TipoComprobanteSri` (FACTURA, NOTA_CREDITO,
    NOTA_DEBITO, COMPROBANTE_RETENCION, GUIA_REMISION, LIQUIDACION_COMPRA,
    NOTA_VENTA), `claveAcceso` único por empresa, `numero`, `fechaEmision`,
    RUC/razón social de emisor y receptor, `baseImponible`, `iva`, `total`,
    enum `EstadoSri` (AUTORIZADO/ANULADO/NO_AUTORIZADO), enum `FaseComprobante`
    (RECIBIDO/PROCESADO/CONTABILIZADO), `documentoRelacionado`, `xml` original,
    `compraId`/`ventaId` únicos opcionales y `creoDocumento`.
  - Relaciones opuestas en `Empresa`, `Venta` y `Compra`
    (`comprobanteSri ComprobanteSri?`).
- **Importación XML/CSV (fase Recibido):**
  - `lib/comprobantes-sri.ts` (client-safe): etiquetas de tipos/estados/fases,
    `destinoContable(direccion, tipo)` (guía y retención no generan documento;
    liquidación de compra siempre es compra; resto según dirección).
  - `lib/sri-xml.ts`: parser sin dependencias con regex tolerantes a namespaces.
    Detecta el tipo por raíz (`factura`, `notaCredito`, `notaDebito`,
    `comprobanteRetencion`, `guiaRemision`, `liquidacionCompra`, `notaVenta`) o
    `codDoc`; extrae `infoTributaria` (razón social, RUC, clave de acceso,
    establecimiento-punto de emisión-secuencial), receptor (comprador, sujeto
    retenido, destinatario, proveedor), fecha (dd/mm/aaaa o ISO), base
    (`totalSinImpuestos`/`totalBaseImponible`), IVA (suma de `totalImpuesto`
    con código 2), total (`importeTotal`/`totalRetenido`, o base+IVA si falta),
    `numDocModificado`/`numDocSustento` como documento relacionado y estado
    ANULADO/NO AUTORIZADO si aparece en el XML (por defecto AUTORIZADO). Si no
    hay clave de acceso genera `SIN-CLAVE-...`; si no hay XML (CSV) guarda
    `xml = null`.
  - CSV con encabezados (coma o punto y coma; alias en español/inglés):
    tipo, claveAcceso, numero, fechaEmision, rucEmisor, razonSocialEmisor,
    rucReceptor, razonSocialReceptor, baseImponible, iva, total, estadoSri,
    documentoRelacionado. Devuelve un resultado por fila para no perder filas
    válidas por errores en otras.
  - `importarComprobantesAction`: acepta varios archivos XML/CSV y/o XML
    pegado (máx. 2 MB por archivo); clasifica por RUC de la empresa (emisor =
    empresa → EMITIDO; receptor = empresa → RECIBIDO; si no coincide con
    ninguno o coincide con ambos → error); omite duplicados por clave de
    acceso o por emisor+número+tipo+dirección; reporta importados, omitidos y
    errores por archivo/fila.
- **Flujo de 3 fases en `app/actions/comprobantes-sri.ts`:**
  - **Procesar** (`RECIBIDO → PROCESADO`): rechaza no autorizados/anulados;
    para guía/retención solo cambia a PROCESADO (archivado). Para facturas,
    NC, ND, liquidación y nota de venta valida base > 0 y total = base + IVA;
    valida tipos de retención con `resolverTipoRetencion` (R2, vigentes a la
    fecha del comprobante); identifica proveedor/cliente por RUC y lo crea si
    no existe; crea la Compra o Venta en estado **PENDIENTE** con forma de
    pago, tipo de ingreso (ventas), sustento/deducible (compras), retenciones
    y snapshot de porcentajes; si ya existe una Compra/Venta con el mismo
    número la vincula (`creoDocumento = false`). Guarda el vínculo y fase.
  - **Contabilizar** (`PROCESADO → CONTABILIZADO`): actualiza la Compra/Venta a
    CONTABILIZADA y genera el asiento con `generarAsientoCompra` /
    `generarAsientoVenta` dentro de la misma transacción; si falla, rollback
    completo (comprobante sigue PROCESADO, compra sigue PENDIENTE, sin asiento)
    y devuelve el error. El comprobante contabilizado queda bloqueado.
  - **Volver a recibido**: solo desde PROCESADO; exige que la Compra/Venta
    vinculada esté PENDIENTE, elimina asientos si los hubiera, elimina la
    Compra/Venta si `creoDocumento` (si ya existía solo la desvincula) y limpia
    el vínculo.
  - **Anular**: bloquea contabilizados y ya anulados; si estaba procesado
    revierte/elimina el documento pendiente y deja `estadoSri = ANULADO`,
    fase RECIBIDO y sin vínculo. **Reactivar** pasa ANULADO → AUTORIZADO en fase
    RECIBIDO. **Eliminar** solo en fase RECIBIDO sin documento vinculado.
- **Notas de crédito como reverso:** se procesan como Compra/Venta con
  `tipoComprobante = NOTA_CREDITO`; se extendió `borradorCompra` en
  `lib/contabilidad/generador.ts` para invertir debe/haber (igual que
  `borradorVenta`). `FormCompra` y el esquema de `crearCompraAction` ahora
  admiten `NOTA_CREDITO` y `NOTA_DEBITO`. El documento relacionado
  (`numDocModificado`) se conserva y se muestra.
- **UI:**
  - `components/importar-comprobantes-sri.tsx`: card de carga con input
    múltiple `.xml,.csv`, `<details>` para pegar XML y ayuda de formato CSV;
    resumen `role="status"` con importados/omitidos/errores y lista de errores.
  - `components/acciones-comprobante-sri.tsx`: botones por fila (Procesar,
    Contabilizar, Volver a recibido, Anular, Reactivar, Eliminar con
    confirmación) y modal «Procesar comprobante» con identificación automática
    del tercero, forma de pago, tipo de ingreso/sustento/deducible y retenciones
    R2 con select y monto editable (sugerencia `base × %` y neto). Estados de
    error con `role="alert"` (filtrado por texto en e2e por el route announcer).
  - `app/(app)/empresa/[empresa]/comprobantes-sri/page.tsx`: tarjetas (en
    bandeja con desglose, fases Recibido/Procesado/Contabilizado), pestañas
    Recibidos/Emitidos/Todos con contadores, filtros GET (texto, tipo, estado
    SRI, fase), tabla con tipo/número/clave/documento relacionado, tercero,
    montos, badges de estado SRI + «Nota de crédito», badge de fase + documento
    vinculado y columna Ver/Acciones. Cliente en solo lectura (sin carga ni
    acciones). Nueva entrada de menú «Comprobantes SRI» en `lib/menu.ts`.
  - **Ver (R3 ampliada):** `vistaComprobanteSri` y campo opcional
    `sinAsientoTexto` en `DocumentoVista`; `SinAsiento` de
    `components/ver-documento.tsx` acepta texto propio. El modal muestra datos
    del comprobante, estado SRI, fase, documento relacionado y vinculado,
    origen (XML/CSV), montos y el asiento del documento vinculado (Cuadra) o
    el texto según la fase.
- **Seed demo:** 10 comprobantes SRI por empresa (6 recibidos y 4 emitidos;
  facturas, NC con documento relacionado, comprobante de retención, guía de
  remisión y factura anulada), todos en RECIBIDO, con claves de acceso demo de
  49 dígitos únicas y sin consumir el PRNG (conteos demo previos intactos).
  Se agregó `comprobanteSri.deleteMany()` al inicio de la limpieza del seed.

### 2. Archivos creados / modificados

- **Nuevos:** `lib/comprobantes-sri.ts`, `lib/sri-xml.ts`,
  `app/actions/comprobantes-sri.ts`,
  `components/importar-comprobantes-sri.tsx`,
  `components/acciones-comprobante-sri.tsx`,
  `app/(app)/empresa/[empresa]/comprobantes-sri/page.tsx`,
  `prisma/migrations/20261222220904_comprobantes_sri/migration.sql`.
- **Modificados:** `prisma/schema.prisma`, `prisma/seed.ts`, `lib/menu.ts`,
  `lib/documentos.ts`, `components/ver-documento.tsx`,
  `lib/contabilidad/generador.ts`, `app/actions/compras.ts`,
  `components/form-compra.tsx`, documentación.

### 3. Verificación

- `npx prisma validate` ✅; migración `20261222220904_comprobantes_sri`
  aplicada con `npm run db:migrate` y cliente Prisma regenerado; servidor dev
  reiniciado tras el build.
- Reset limpio + seed (TRUNCATE con `ComprobanteSri` incluido, secuencias de
  `Usuario` y `Empresa` en 2): 2 empresas, 890 cuentas, 26 parámetros, 18 tipos
  de retención, 309 ventas, 254 compras, 96 gastos y **20 comprobantes SRI**
  (10 por empresa: 6 recibidos y 4 emitidos).
- HTTP: `/empresa/4/comprobantes-sri` (200, también `?vista=emitidos` y
  `?vista=todos`), cliente `/empresa/3/comprobantes-sri` 200 en solo lectura
  (sin formulario de carga ni acciones).
- **E2E R4** (`/private/.../opencode/e2e/r4-e2e.mjs`, log `r4-e2e.log`):
  **104 comprobaciones ✓, `✅ TODO OK`, `EXIT=0`, 0 errores de consola.** Cubre:
  - bandeja demo: tabs con contadores (6/4/10), tarjeta En bandeja con desglose,
    badges Nota de crédito y Anulado, documento relacionado, anulado sin
    Procesar, autorizado con Procesar, vistas Emitidos y Todos;
  - filtros por tipo (NOTA_CREDITO 2 demo → 4 tras importar), estado, texto,
    fase y búsqueda;
  - importación de factura recibida XML → `RECIBIDO|FACTURA|002-001-000000950`
    con fecha, RUC, razón social, base 1000, IVA 150, total 1150, estado
    AUTORIZADO, fase RECIBIDO y XML guardado (1022 bytes); contadores 7/11;
  - reimportación del mismo XML → 0 importados, 1 omitido, sin duplicar;
  - XML inválido (`<otro>`) y XML de RUC ajeno → 2 errores, no se inserta;
  - lote de 4 XML + CSV (NC emitida, NC recibida, guía, factura y CSV con una
    fila válida y una de RUC ajeno) → 5 importados, 0 omitidos, 1 error; NC
    clasificadas EMITIDO/RECIBIDO con `documentoRelacionado`; guía con total 0;
    fila CSV válida (500/75/575) importada; fila ajena no insertada; total 16;
  - flujo 950: modal identifica proveedor por RUC, 304 2 % sugiere 20.00 sobre
    1000, 725 30 % sugiere 45.00 sobre 150, monto editable a 19.50 (neto
    1,085.50); crea Compra PENDIENTE con snapshot
    `1000.00|150.00|1150.00|19.50|2.00|45.00|30.00`, proveedor
    `DISTRIBUIDORA XML S.A.` (1790012345001) creado una sola vez; modal Ver de
    PROCESADO muestra fase, compra vinculada y explicación;
  - flujo CSV 955: procesar sin retenciones crea Compra PENDIENTE (500/75/575);
    con la cuenta INVENTARIO inactiva, Contabilizar muestra error, deja
    comprobante PROCESADO y compra PENDIENTE sin asiento (rollback); al
    reactivar la cuenta reintenta y contabiliza: asiento de 3 líneas con
    debe=haber=575;
  - flujo 950 contabilizado: asiento de 5 líneas
    (INVENTARIO 1000, IVA_COMPRAS 150, PROVEEDORES 1085.50, RET_RENTA 19.50,
    RET_IVA 45.00), comprobante bloqueado sin Procesar/Anular; modal Ver muestra
    fase Contabilizado, compra contabilizada, asiento «Cuadra», totales y
    líneas;
  - NC emitida 001-001-000000951: procesar identifica cliente `CLIENTE XML
    S.A.` (0912345678001) y muestra documento relacionado
    `001-001-000000900`; crea Venta `NOTA_CREDITO` 200/30/230 PENDIENTE;
    contabilizar genera asiento invertido (`CLIENTES` haber 230; `VENTAS_BIENES`
    debe 200; `IVA_VENTAS` debe 30); badge Nota de crédito y modal Ver con
    «Cuadra» y total 230;
  - NC recibida 002-001-000000952: crea Compra `NOTA_CREDITO` 100/15/115 de
    `PROVEEDOR XML S.A.`; asiento invertido (`INVENTARIO` haber 100;
    `IVA_COMPRAS` haber 15; `PROVEEDORES` debe 115);
  - guía 002-001-000000954: procesar la archiva sin compra/venta ni asiento
    («Archivado (sin asiento)», sin Contabilizar);
  - factura 953: procesar crea compra PENDIENTE; «Volver a recibido» limpia el
    vínculo y elimina la compra creada; reprocesar y «Anular» deja
    `ANULADO|RECIBIDO` sin vínculo y elimina la compra; sin botón Procesar;
    «Reactivar» vuelve a AUTORIZADO y reaparece Procesar;
  - filtros finales: fase CONTABILIZADO muestra 4 (950, 955, NC emitida, NC
    recibida), PROCESADO 1 (guía), ANULADO 1 (factura demo 906);
  - cliente: bandeja solo lectura (sin input de archivo ni acciones), 6 filas
    demo, modal Ver con datos, estado Autorizado, fase Recibido, total
    $1,380.00 y explicación sin asiento;
  - 0 errores de consola.
- **Regresiones** tras reset + seed:
  - `r2-e2e.mjs`: **109 ✓, `✅ TODO OK`, `EXIT=0`** (log `r2-e2e-r4reg.log`).
  - `nucleo-e2e.mjs`: **135 ✓, `EXIT=0`** (log `nucleo-e2e-r4reg.log`). La
    primera corrida mostró un aviso transitorio de hidratación de React en
    consola (salida 1 pese a 135 ✓); al repetirla sobre reset + seed pasó con
    0 errores de consola. No se reprodujo en visitas posteriores ni en el
    diagnóstico de páginas.
- `npx tsc --noEmit` ✅, `npm run lint` ✅, `npm run build` ✅ (ruta
  `comprobantes-sri` dinámica `ƒ`).

### 4. Problemas encontrados y correcciones

1. **Choque de nombres `ResultadoComprobanteSri`:** el tipo local de resultado
   de acciones y el tipo del parser en `lib/sri-xml.ts` tenían el mismo nombre
   (`TS2440`). Se importó el del parser con alias `ResultadoParseoSri`.
2. **Aviso de React por `encType` en `<form action={fn}>`:** el formulario de
   importación incluía `encType="multipart/form-data"`; React avisa que lo
   sobreescribe y lo omite. Se quitó el atributo (React/Next lo maneja solo).
3. **Selector `role="status"` del e2e chocaba con el route announcer de Next**
   ("Rendering") y con el estado anterior de `useActionState` (el resumen
   anterior seguía visible mientras corría la nueva importación). Se ajustó el
   helper para esperar a que el texto del status cambie tras cada envío.
4. **Selectores `hasText` en filas con documento relacionado:** una NC que
   "Modifica: 002-001-000000901" hacía que la fila 903 coincidiera con el texto
   "…901". En el e2e se filtró por el `span` exacto del número
   (`span.font-mono.text-xs.font-medium:text-is(...)`).
5. **Concat SQL con `NULL`:** en Postgres `'x' || NULL` da `NULL`; las
   consultas de verificación de compras sin retención devolvían vacío. Se usó
   `COALESCE(...::text,'')`.
6. **Asertos del e2e sobre el modal «Ver»:** `innerText` aplica
   `text-transform: uppercase` a los encabezados, por lo que «Asiento contable»
   aparece como «ASIENTO CONTABLE». Se verificó con «Cuadra»/totales; y se
   corrigió el orden esperado de líneas invertidas de las NC (el generador
   conserva el orden de líneas y solo invierte debe/haber).
7. **Cuenta INVENTARIO inactiva en la prueba de rollback:** la desactivación se
   hizo por SQL sobre la cuenta asignada al uso `INVENTARIO` de la empresa 4 y
   se restauró al final; el reintento de Contabilizar funcionó.

### 5. Estado de la base demo tras la verificación

- Igual que al cierre de la sesión 5 (tras la regresión final del núcleo
  contable): empresa 4 con 154 ventas CONTABILIZADA + 3 PENDIENTE, 132 compras
  CONTABILIZADA, 48 gastos, 334 asientos contabilizados + 1 manual anulado,
  1 centro `ADMIN` inactivo; empresa 3 con 149 ventas CONTABILIZADA + 3
  PENDIENTE, 121 compras CONTABILIZADA + 1 PENDIENTE, 48 gastos, 318 asientos
  contabilizados; 445 cuentas, 13 parámetros, 9 tipos de retención base por
  empresa.
- Se agregaron **20 comprobantes SRI** demo (10 por empresa: 12 recibidos y 8
  emitidos en total), todos en fase RECIBIDO y con estado AUTORIZADO salvo una
  factura anulada por empresa; sin XML (seed) y con su documento relacionado en
  las notas de crédito. Los datos de prueba del e2e R4 se limpiaron con el
  reset + seed previo a las regresiones.

### 6. Preguntas abiertas (sin cambios, no bloquean)

- **R1:** ¿RIMPE usa el mismo catálogo? ¿Exportar plan de cuentas en formato
  Super? ¿«Configurar cuentas» incluye más parámetros contables?
- **R2:** ¿los 9 tipos base y sus códigos/porcentajes son los que usa la
  socia? ¿Administración completa del catálogo o solo edición de los base?
  ¿Vigencias por año? ¿La retención de IVA depende del tipo de contribuyente?
- **R3:** ¿la ventana «Ver» debe permitir imprimir/exportar a PDF?
- **R4:** ¿se acepta la carga XML/CSV primero y la descarga automática SOAP
  después (Fase 6), o se requiere ya con certificado `.p12`/credenciales?
  ¿La empresa emite facturación electrónica propia o solo consulta emitidos?
  ¿Las notas de crédito deben crear un asiento de reverso (implementado) o
  modificar el documento original? ¿Los anulados deben además impedir
  modificaciones en compras/ventas ya vinculadas?

### 7. Próximo paso

**Fase 1.1–1.2** (parámetros de la empresa y gestión de usuarios) para
completar la administración desde la UI, y en paralelo el resto de Fase 3:
comprobante de retención como documento contable propio, ATS XML, formularios
103/104 y anulados con motivo; la descarga automática SOAP del SRI queda para
la Fase 6 con certificado `.p12`. Actualizar `docs/` en cada avance.

---

## 2026-12-22 — Sesión 7: respuestas de L. Almeida, ajuste antes de contabilizar y plan simplificado

### 1. Respuestas recibidas y decisiones

L. Almeida respondió a las preguntas abiertas:

1. **Plan de cuentas:** «Simplificado para que se pueda modificar o agregar
   cuentas». Decisión: plantilla **simplificada** por defecto (81 cuentas base
   derivadas del SCVS, editables) y catálogo **SCVS completo (445)** como
   opción ampliable; se conserva todo lo editable (renombrar, desactivar,
   subcuentas propias).
2. **Retenciones:** «Precargados y configurables para crear nuevos por cambios
   tributarios». Ya cumplía R2 (9 tipos base editables/desactivables + tipos
   propios + vigencias); sin cambios de fondo.
3. **«Ver»:** «Comprobante y Asiento». Ya implementado en R3/R4; sin cambios.
4. **Descarga SRI / certificado:** «Sí». Se interpreta que ya tienen
   certificado `.p12` / quieren descarga automática; se mantiene la carga
   XML/CSV y la descarga SOAP queda para la Fase 6 a la espera de coordinar
   archivo `.p12`, clave, RUC y ambiente.
5. **Procesado:** «Se ajusta cuando ya esté para contabilizar». Decisión:
   agregar el modal **Revisar y contabilizar** para ajustar el borrador de la
   Compra/Venta vinculada antes de contabilizar.

Orden de implementación acordado con el usuario: (1) ajuste del borrador antes
de contabilizar, (2) plan simplificado + selector/ampliación de plantilla,
(3) SOAP del SRI cuando se coordine el certificado, (4) Fase 1.1–1.2 y resto
de Fase 3.

### 2. Ajuste del borrador antes de contabilizar

- **Acción `revisarComprobanteAction`** (`app/actions/comprobantes-sri.ts`):
  valida que el comprobante esté PROCESADO, AUTORIZADO y con Compra/Venta
  PENDIENTE; valida tercero (proveedor/cliente de la empresa), tipos de
  retención R2 vigentes a la fecha del comprobante, subtotal > 0, IVA >= 0 y
  retenciones <= total. Actualiza el borrador (proveedor/cliente, subtotal,
  IVA, total, retenciones con tipo y porcentaje snapshot, forma de pago,
  sustento/deducible o tipo de ingreso). Según el campo `modo`:
  - `guardar`: mantiene el comprobante en PROCESADO.
  - `contabilizar`: además pasa la Compra/Venta a CONTABILIZADA, genera el
    asiento y marca el comprobante CONTABILIZADO en la misma transacción; si
    el asiento falla hace rollback total (incluido el ajuste).
  Los datos del comprobante SRI original (base, IVA, total, clave) no cambian.
- **UI (`components/acciones-comprobante-sri.tsx`):** botón «Revisar» (lápiz,
  `aria-label="Revisar {numero}"`) en filas PROCESADO con borrador PENDIENTE;
  abre el modal **Revisar y contabilizar** con todos los campos controlados y
  precargados (select de tercero con proveedores/clientes de la empresa,
  forma de pago, tipo de ingreso o sustento/deducible, subtotal, IVA,
  retenciones con sugerencia `base × %` al cambiar tipo y monto editable,
  total/neto del borrador). Dos botones submit con `name="modo"`:
  **Guardar ajustes** (`value="guardar"`) y **Guardar y contabilizar**
  (`value="contabilizar"`). El botón rápido «Contabilizar» se mantiene.
- **Página (`comprobantes-sri/page.tsx`):** amplía el `include` de
  `compra`/`venta` con los campos del borrador, arma `borrador` por fila y
  carga proveedores/clientes para el modal.
- **Verificación:** en `r4-e2e.mjs` se agregó el paso «Revisar y ajustar
  borrador 950»: modal precargado (subtotal 1000, IVA 150, retRenta 19.50,
  tipos 304/725, proveedor DISTRIBUIDORA XML S.A.), edición a 25.00, «Guardar
  ajustes» actualiza la compra y mantiene PROCESADO, reapertura muestra 25.00,
  edición a 19.50 y «Guardar y contabilizar» genera el asiento esperado con
  retenciones (19.50 / 45.00) y deja el comprobante bloqueado.

### 3. Plan simplificado por defecto + ampliación al SCVS completo

- **Esquema y migración `20261222225706_plan_simplificado`:** enum
  `PlanCuentasTipo` (`SIMPLIFICADO` | `COMPLETO_SCVS`) y campo
  `Empresa.planCuentas` con default `SIMPLIFICADO`; el SQL de migración marca
  como `COMPLETO_SCVS` a las empresas existentes con más de 100 cuentas
  cargadas. Cliente Prisma regenerado y servidor reiniciado.
- **Plantilla (`lib/plan-simplificado.ts`):** `CATALOGO_SIMPLIFICADO` con **81
  cuentas base** construidas a partir de una selección curada de códigos SCVS
  (con ancestros automáticos): efectivo/caja-bancos (10101), clientes
  (101020502), otras cuentas por cobrar, inventario (1010306), IVA crédito
  tributario (1010501), retención renta a clientes (1010502), activo no
  corriente (terrenos, edificios, muebles, maquinaria, equipo de cómputo,
  vehículos, depreciación, intangibles), pasivo corriente/no corriente
  (proveedores 2010301, obligaciones financieras, administración tributaria
  2010701, renta por pagar, IESS, beneficios de ley, participación
  trabajadores, dividendos, deudas a largo plazo), patrimonio (capital,
  reserva legal, ganancias/pérdidas acumuladas, resultado del ejercicio),
  ingresos (4101, 4102, 4109, 4305), costos (5101 + cuenta base propia
  `510113 COSTO DE VENTAS`) y gastos principales (sueldos, aportes IESS,
  beneficios sociales, honorarios 520105, mantenimiento, arrendamiento
  520109, comisiones, publicidad 520111, combustibles, seguros, transporte
  520115, viajes, agua/energía/telecomunicaciones 520118, notarios y otros
  gastos 520128). Incluye las 13 cuentas por defecto y las 7 cuentas de gasto
  que usa el generador.
- **Provisión (`lib/catalogo-cuentas.ts`):** `copiarCatalogo` genérico
  (respeta `soloFaltantes`); `copiarPlanSimplificado`, `ampliarCatalogoScvs`
  (agrega solo las cuentas base del SCVS completo que faltan, conserva
  cuentas propias/nombres/estados/parámetros) y `provisionarPlanCuentas` lee
  `Empresa.planCuentas` para elegir la plantilla. `crear-usuario.ts` acepta
  `--plan SIMPLIFICADO|COMPLETO_SCVS` (default SIMPLIFICADO). `auth.ts` expone
  `empresa.planCuentas`.
- **Acción `ampliarPlanCompletoAction`** (`app/actions/cuentas-contables.ts`):
  en transacción verifica que la empresa no esté ya en COMPLETO_SCVS, amplía
  el catálogo y actualiza `planCuentas`; devuelve cuentas creadas.
- **UI:** nuevo `components/plantilla-cuentas.tsx` (tarjeta que muestra la
  plantilla actual, cuántas cuentas base tiene y el botón «Cargar plan
  completo SCVS» con confirmación en plan simplificado). La página de Plan de
  cuentas muestra el badge «Plan simplificado · N cuentas base» o «Catálogo
  SCVS completo · N cuentas base»; `PlanCuentasCliente` recibe `planActual`
  y adapta textos/badges («Cuenta base» vs «Catálogo SCVS», stats «de la
  plantilla simplificada» vs «del catálogo SCVS completo»).
- **Seed demo:** las empresas nuevas usan el default SIMPLIFICADO → 81 cuentas
  base, 13 parámetros, 9 retenciones y 10 comprobantes SRI cada una (log:
  `162 cuentas contables, 26 cuentas por defecto`). Los conteos de ventas,
  compras, gastos y comprobantes no cambian.

### 4. Archivos creados / modificados

- **Nuevos:** `lib/plan-simplificado.ts`, `components/plantilla-cuentas.tsx`,
  `prisma/migrations/20261222225706_plan_simplificado/migration.sql`.
- **Modificados:** `prisma/schema.prisma`, `prisma/crear-usuario.ts`,
  `prisma/provisionar-plan-cuentas.ts`, `lib/catalogo-cuentas.ts`,
  `lib/auth.ts`, `app/actions/comprobantes-sri.ts`,
  `app/actions/cuentas-contables.ts`, `components/acciones-comprobante-sri.tsx`,
  `components/plan-cuentas.tsx`,
  `app/(app)/empresa/[empresa]/comprobantes-sri/page.tsx`,
  `app/(app)/empresa/[empresa]/contabilidad/cuentas-contables/page.tsx`,
  documentación.

### 5. Verificación

- `npx prisma validate` y migración `plan_simplificado` aplicada con
  `prisma migrate deploy` + `prisma generate`.
- Reset + seed: 2 empresas con plan SIMPLIFICADO, 81 cuentas base cada una
  (162 en total), 13 parámetros, 9 tipos de retención, 10 comprobantes SRI,
  309 ventas, 254 compras, 96 gastos.
- **`plan-e2e.mjs`** (log `plan-e2e.log`): **32 comprobaciones ✓, `TODO OK`,
  0 errores de consola**: badge/tarjeta de plan simplificado (81 cuentas),
  cuentas clave y `510113`/gastos presentes, 13 parámetros, subcuenta propia
  bajo 10101 creada por UI (código 1010101) sin salir del plan simplificado,
  ampliación a SCVS completo con confirmación (447 cuentas totales = 446 base
  + 1 propia, 446 mostradas en badge), sin duplicar 10101, cuentas propias
  conservan nombre e id, parámetros CLIENTES/CAJA conservan su `cuentaId`,
  siguen 13 parámetros configurados.
- **CLI `--plan COMPLETO_SCVS`:** empresa temporal creada con 445 cuentas, 13
  parámetros, 9 tipos de retención; eliminada al terminar.
- **`r4-e2e.mjs`** (log `r4-e2e.log`): **116 comprobaciones ✓, `TODO OK`, 0
  errores de consola** (incluye el nuevo flujo de revisar/ajustar borrador y
  todo el flujo R4 sobre el plan simplificado).
- **`r2-e2e.mjs`**: **109 ✓**; **`nucleo-e2e.mjs`**: **135 ✓** (`TODO OK`,
  0 errores de consola), ambos tras reset + seed con el plan simplificado.
- `npx tsc --noEmit`, `npm run lint` y `npm run build` OK.
- Nota de entorno: la verificación final de las suites se hizo contra el build
  de producción con `next start -p 3055` porque el servidor de desarrollo
  (Turbopack) quedó intermitentemente lento tras borrar `node_modules/.next`
  (respuestas de RSC de 10–20 s que hacían vencer timeouts de 15–20 s de los
  e2e y un aviso transitorio de hidratación); con `next start` todas las
  suites pasaron rápidas y sin errores de consola. Al terminar se dejó
  nuevamente `next dev -p 3055` (y el estado limpio tras reset + seed).

### 6. Estado limpio final de la base demo

- Empresa 3 y 4: plan **SIMPLIFICADO** con 81 cuentas base, 13 cuentas por
  defecto, 9 tipos de retención base, 10 comprobantes SRI demo cada una (fase
  RECIBIDO, sin XML), 309 ventas, 254 compras, 96 gastos; **sin asientos ni
  centros de costo** (se generan desde «Generar diarios» o al contabilizar).
- Para probar el flujo completo: entrar como `contadora@demo.ec / demo1234`,
  empresa 4, revisar Plan de cuentas (plantilla simplificada + botón de
  ampliación), Comprobantes SRI (los 10 demo), procesar/revisar/contabilizar,
  o usar «Generar diarios».

### 7. Preguntas abiertas

- **R1:** ¿RIMPE usa el mismo plan simplificado? ¿La plantilla completa debe
  quedar como opción o solo como ampliación? ¿Exportación formato Super?
- **R2:** validar los códigos/porcentajes base cargados y si la retención de
  IVA depende del tipo de contribuyente del proveedor.
- **R3:** ¿la ventana «Ver» debe permitir imprimir/exportar a PDF?
- **R4:** confirmar que el «Sí» de la respuesta 4 implica certificado `.p12`
  disponible y coordinar archivo, clave, RUC y ambiente para la descarga SOAP
  (Fase 6); confirmar si «Emitidos» son propios o consultados y si las notas
  de crédito deben crear asiento de reverso (implementado) o modificar el
  documento original; ¿los anulados bloquean cambios en documentos vinculados?

### 8. Próximo paso

**Fase 1.1–1.2** (parámetros de la empresa y usuarios) para completar la
administración desde la UI; en paralelo, resto de Fase 3 (comprobante de
retención como documento contable propio, ATS XML, formularios 103/104,
anulados con motivo). La descarga automática SOAP del SRI (Fase 6) se
implementa cuando se coordine el certificado `.p12` y credenciales. Actualizar
`docs/` en cada avance.

---

## 2026-12-22 — Sesión 8: Fase 1.1–1.2 — Parámetros de la empresa, usuarios y alta de empresas

### 1. Decisiones tomadas

- **Modelo y migración `20261222234630_parametros_usuarios`:**
  - `Empresa`: `obligadoContabilidad`, `contribuyenteEspecial` y
    `agenteRetencion` (booleanos, default false).
  - `Membresia.activo` (boolean, default true): permite activar/desactivar el
    acceso de un usuario a una empresa sin borrar al usuario ni afectar sus
    otras empresas. `getUsuarioActual` filtra `membresias { where: { activo:
    true } }` y `irAlInicio` del login busca membresías activas.
- **Parámetros de la empresa (`parametros-empresa`, solo contador):**
  - Página con formulario controlado (`components/parametros-empresa.tsx`):
    datos generales (RUC bloqueado, régimen GENERAL/RIMPE, razón social,
    nombre comercial), contacto y logo (correo validado, teléfono, dirección,
    URL http/https opcional) y datos tributarios (obligado a llevar
    contabilidad, contribuyente especial, agente de retención).
  - Acción `actualizarParametrosEmpresaAction` (`app/actions/empresa.ts`) con
    Zod + `requireEmpresa` (solo contador); revalida layout de la empresa y
    `/empresas`; errores con `role="alert"` y éxito con `role="status"`.
  - Tarjeta lateral de resumen: plantilla y cuentas base/propias, cuentas por
    defecto configuradas (de 14), tipos de retención activos, comprobantes SRI
    en bandeja y centros de costo, con enlaces.
- **Usuarios (`usuarios`, solo contador):**
  - Página con listado de membresías de la empresa (nombre con badge «Tú» y
    aviso «Cuenta desactivada» si `Usuario.activo = false`, correo,
    identificación, rol, acceso, acciones) y resumen de conteos.
  - Acción `invitarUsuarioAction`: si el correo no existe crea `Usuario`
    (clave bcrypt, mínimo 8) + `Membresia`; si ya existe **solo vincula** una
    membresía nueva sin modificar nombre, identificación ni clave del usuario
    (evita que un contador de otra empresa cambie contraseñas ajenas).
    Valida duplicados de correo/identificación, usuario ya vinculado, clave
    corta y cuenta existente desactivada.
  - Acciones `cambiarRolMiembroAction`, `cambiarEstadoMiembroAction` y
    `eliminarMiembroAction` con guardas: no se puede cambiar el propio rol,
    desactivar el propio acceso ni quitarse a sí mismo; siempre debe quedar al
    menos un contador activo en la empresa. Quitar un miembro borra solo la
    membresía (no el usuario).
  - Modal de invitación controlado con mensaje de éxito y errores.
- **Empresas (`/empresas`):**
  - Botón «Nueva empresa» + modal (`components/nueva-empresa.tsx`) visible para
    usuarios con membresía CONTADOR o usuarios nuevos sin membresías (un
    CLIENTE no lo ve). Campos: RUC (13 dígitos, único), razón social, nombre
    comercial, régimen y plantilla de plan de cuentas (Simplificado 81 / SCVS
    completo 445).
  - Acción `crearEmpresaAction` (`app/actions/empresa.ts`): en una transacción
    crea la empresa, ejecuta `provisionarPlanCuentas(id, tx)` (plan, 13
    cuentas por defecto, 9 retenciones) y crea la membresía CONTADOR del
    usuario; redirige al dashboard de la empresa nueva. Valida RUC duplicado
    (P2002) y datos. Tarjetas de `/empresas` muestran también la plantilla del
    plan.
- **Seed demo:** se activan `obligadoContabilidad` y `agenteRetencion` en las
  empresas demo y se normalizan los correos demo a slugs ASCII (sin tildes,
  p. ej. `contacto@pacifico.com.ec`) para que sean válidos en formularios
  `type="email"`. No cambian los conteos demo.
- **`crear-usuario.ts`:** al reactivar/crear membresía por CLI se fuerza
  `activo: true`.

### 2. Archivos creados / modificados

- **Nuevos:** `app/actions/empresa.ts`, `app/actions/usuarios.ts`,
  `components/parametros-empresa.tsx`, `components/usuarios-empresa.tsx`,
  `components/nueva-empresa.tsx`,
  `app/(app)/empresa/[empresa]/parametros-empresa/page.tsx`,
  `app/(app)/empresa/[empresa]/usuarios/page.tsx`,
  `prisma/migrations/20261222234630_parametros_usuarios/migration.sql`.
- **Modificados:** `prisma/schema.prisma`, `prisma/seed.ts`,
  `prisma/crear-usuario.ts`, `lib/auth.ts`, `app/actions/auth.ts`,
  `app/(app)/empresas/page.tsx`, documentación.

### 3. Verificación

- `npx tsc --noEmit`, `npm run lint` y `npm run build` OK.
- **E2E Fase 1** (`fase1-e2e.mjs`, log `fase1-e2e.log`): **67 comprobaciones ✓,
  `✅ TODO OK`, 0 errores de consola.** Cubre:
  - Parámetros empresa 4: valores precargados (razón social, RUC bloqueado,
    régimen, flags de seed), resumen de configuración (81 cuentas
    simplificadas, 13/14 cuentas por defecto, 9 retenciones, 10 comprobantes),
    validación de URL de logo inválida conservando el campo controlado y sin
    cambiar la DB, guardado válido (nombre comercial, correo, teléfono,
    dirección, logo, contribuyente especial) y persistencia tras recargar;
    cliente recibe 404 en `/parametros-empresa` y `/usuarios`.
  - Usuarios: listado inicial (1 contadora con badge «Tú» y controles propios
    deshabilitados); invitar usuario nuevo CLIENTE con clave bcrypt (login real
    del nuevo usuario, entra a empresa 4 en solo lectura sin menú de contador y
    recibe 404 en `/usuarios`); invitar usuario existente `cliente@demo.ec`
    por correo conservando id y `claveHash` y agregando membresía en empresa 4
    sin tocar la de empresa 3; validaciones de duplicado en empresa, clave
    corta e identificación repetida; cambio de rol CONTADOR→CLIENTE; desactivar
    acceso (el usuario ya no ve la empresa al iniciar sesión y no puede crear
    empresa), reactivar; quitar miembro (se elimina la membresía, no el
    usuario).
  - Empresas: alta con plan simplificado (RIMPE, 81 cuentas, 13 parámetros, 9
    retenciones, contadora CONTADOR activa) y redirección al dashboard;
    parámetros y usuarios de la empresa nueva; RUC duplicado rechazado; alta
    con plan SCVS completo (445 cuentas, 13 parámetros, 9 retenciones); el
    cliente demo no ve el botón «Nueva empresa».
- **Regresiones** tras reset + seed sobre el build de producción (`next start`):
  plan simplificado 32 ✓, R4 116 ✓, R2 109 ✓, núcleo contable 135 ✓ (todas
  `✅ TODO OK`, 0 errores de consola).
- **Problema encontrado:** los correos demo generados por el seed tenían tildes
  (`contacto@pacífico.com.ec`), lo que hacía que `<input type="email">`
  bloqueara el envío del formulario de Parámetros antes de llegar al servidor.
  Se normalizaron los correos demo a ASCII en `prisma/seed.ts` (`slugCorreo`) y
  se ajustó la prueba para validar la URL del logo (campo de texto) en lugar
  del correo (validación nativa del navegador).

### 4. Estado limpio final de la base demo

- Reset + seed: empresas 3 y 4 con plan **SIMPLIFICADO** (81 cuentas base), 13
  cuentas por defecto, 9 tipos de retención, 10 comprobantes SRI demo cada una,
  `obligadoContabilidad` y `agenteRetencion` activos, correos demo sin tildes;
  309 ventas, 254 compras, 96 gastos; sin asientos ni centros de costo.
- Para probar: contadora `contadora@demo.ec / demo1234` (empresa 4) →
  Parámetros, Usuarios y `/empresas` → Nueva empresa; cliente
  `cliente@demo.ec / demo1234` (empresa 3) no ve Administración ni puede crear
  empresas.

### 5. Preguntas abiertas

- **R1:** ¿RIMPE usa el mismo plan simplificado? ¿La plantilla completa debe
  quedar como opción o solo como ampliación? ¿Exportación formato Super?
- **R2:** validar códigos/porcentajes base y si la retención de IVA depende del
  tipo de contribuyente del proveedor.
- **R3:** ¿imprimir/exportar a PDF desde «Ver»?
- **R4:** coordinar certificado `.p12`, clave, RUC y ambiente para la descarga
  SOAP automática (Fase 6); confirmar «Emitidos» y si las notas de crédito
  deben crear reverso o modificar el documento original.
- **Administración:** ¿invitación por correo electrónico real? ¿recuperación de
  contraseña? ¿permitir que un contador edite nombres/correo de usuarios ya
  vinculados?

### 6. Próximo paso

Resto de Fase 3: comprobante de retención como documento contable propio
(emitido/recibido) y su asiento, ATS XML, formularios 103/104 y anulados con
motivo; descarga automática SOAP del SRI (Fase 6) cuando se coordine el
certificado; luego resto de Fase 2 (asiento de cierre, índices financieros) e
informes (balances, libros, listados) en Fase 4. Actualizar `docs/` en cada
avance.

---

## 2026-12-24 — Sesión 9: catálogo de retenciones actualizado y Proveedores editable

### 1. Catálogo de retenciones (32 casilleros)

- `RETENCIONES_BASE` (`lib/retenciones.ts`) reemplazado por los **32 casilleros**
  del listado enviado por la contadora; `TipoRetencion.impuesto` y `porcentaje`
  pasan a ser opcionales. Los casilleros sin porcentaje se muestran «Por
  definir»; `332` y `332B` quedan en 0 % y `3440` en 3 % (descripción
  «OTRAS RETENCIONES 2.75%»), pendiente de confirmar.
- `app/actions/retenciones.ts`, `components/tipos-retencion.tsx`, páginas SRI y
  seed adaptados; `provisionarTiposRetencion` es idempotente. Se quitó la
  vigencia de la pantalla (la protección `esBase` se mantiene sin badge).
- Nota [`pendientes-contadora.md`](./pendientes-contadora.md) con las preguntas
  para la contadora, enlazada desde `README.md` y `docs/README.md`.

### 2. Proveedores — edición, eliminación y datos tributarios

- Modelo `Proveedor`: nuevos campos `tipoContribuyente`, `retencionFuenteId` y
  `retencionIvaId` (FK a `TipoRetencion`, `ON DELETE SET NULL`); migración
  `20261224164033_proveedor_datos_tributarios` (normaliza el sustento histórico
  «01 - Crédito tributario» al catálogo de 14 opciones).
- Catálogo `lib/datos-tributarios.ts`: 14 sustentos tributarios del SRI usados
  por Contafácil, `normalizarSustento`, `esSustentoCatalogo` y tipos de
  contribuyente.
- `components/proveedores.tsx`: listado con acciones, modal de edición y
  eliminación con confirmación y guarda (no elimina si tiene compras); sección
  **Datos tributarios** en alta y edición (tipo de contribuyente, retención en
  la fuente y retención de IVA desde el catálogo de la empresa, más sustento
  tributario desplegable de 14 opciones).
- `app/actions/catalogos.ts`: `editarProveedorAction` y
  `eliminarProveedorAction`, validación Zod de nuevos campos, pertenencia de
  casilleros y compatibilidad Renta/IVA.
- **Sustento tributario** convertido a desplegable también en Compras
  (`components/form-compra.tsx`), revisión de Comprobantes SRI
  (`components/acciones-comprobante-sri.tsx`) y validado en los server actions
  (`app/actions/compras.ts`, `app/actions/comprobantes-sri.ts`); seed usa el
  valor por defecto del catálogo y asigna datos tributarios demo a proveedores.
- Verificado con `npx tsc --noEmit`, `npm run lint` y E2E de proveedores en
  `http://localhost:3055/empresa/5/proveedores` (alta, edición, guarda al
  eliminar con compras y eliminación sin compras; 0 errores de consola).

---

## 2026-12-24 — Sesión 10: autocompletado con el SRI en Proveedores y Clientes

### 1. Consulta server-side al SRI

- Endpoints públicos oficiales del SRI (sin token): `ConsolidadoContribuyente/obtenerPorNumerosRuc`
  y `Establecimiento/consultarPorNumeroRuc`. Se consultan desde el servidor
  (`lib/sri-consulta.ts`) con timeout de 9 s, `cache: "no-store"` y cabeceras
  de navegador; evita CORS y no depende de la UI con reCAPTCHA.
- Normalización: **RUC** de 13 dígitos directo; **Cédula** de 10 dígitos como
  RUC `${cedula}001`; `PASAPORTE` no consulta. La dirección y el nombre
  comercial se toman del establecimiento matriz (`matriz === "SI"`).
- `HTTP 204`/respuesta vacía → «no encontrado»; timeout, HTTP de error o JSON
  inválido → mensaje claro que orienta a reintentar o completar manualmente.
- `tipoContribuyenteDesdeSri` traduce el tipo/régimen del SRI al catálogo
  interno (`SOCIEDAD`, `PERSONA NATURAL`, RIMPE con prioridad, entidad pública,
  organización sin fines de lucro, extranjero, otro).
- `app/actions/sri.ts` (`consultarSriAction`): valida con Zod, exige
  `requireEmpresa` y rol contador antes de consultar.

### 2. Autocompletado en Proveedores y Clientes

- `components/consulta-sri.tsx`: hook `useConsultaSri` con consulta automática
  al completar la longitud del tipo (debounce de 450 ms), cancelación de
  respuestas obsoletas, botón «Consultar SRI» / «Actualizar SRI» y panel
  informativo con estado, régimen, obligado a llevar contabilidad, agente de
  retención, contribuyente especial y actividad. `PanelConsultaSri` oculto para
  pasaporte; `normalizarEntradaIdentificacion` limita y adapta el valor al
  cambiar de tipo.
- `components/proveedores.tsx`: `CamposProveedor` controlado en identificación,
  razón social, dirección y tipo de contribuyente; autocompleta en alta y
  edición (la edición no consulta sola al abrir, solo al pulsar el botón).
- `components/forms-catalogo.tsx`: `NuevoClienteForm` controlado y con la misma
  consulta; completa razón social y dirección.
- Si el SRI no encuentra el número o falla, no se pisan los datos escritos y
  los campos siguen siendo editables/guardables; el alta/edición y las guardas
  existentes se mantienen.

### 3. Verificación

- `npx tsc --noEmit` y `npm run lint` sin errores.
- Manejo de errores de `lib/sri-consulta.ts` probado con casos simulados
  (timeout, HTTP 500, JSON inválido, 204, formatos inválidos y pasaporte) y
  cédula real normalizada a `0102114840001`.
- E2E Playwright en `:3055`: RUC real `0190485943001` (razón social, dirección
  matriz, `SOCIEDAD`, estado/régimen/agente de retención), RUC inexistente
  (conserva lo escrito), cédula real `0102114840` → `DAVILA CORDERO JUAN PABLO`
  / `PERSONA_NATURAL`, pasaporte sin consulta, edición con consulta manual,
  alta/edición/eliminación de proveedor de prueba y autocompletado en Clientes;
  0 errores de consola.

---

## 2026-12-24 — Sesión 11: panel de datos del SRI colapsable

- El panel «Datos cargados del SRI» (`components/consulta-sri.tsx`) pasó a ser
  un `<details>` cerrado por defecto: muestra solo una fila compacta con el
  título, el badge de estado (ACTIVO/PASIVO) y un chevron; al pulsarla se abre
  la ficha con nombre comercial, contribuyente/régimen, contabilidad, agente
  de retención y la actividad económica completa (sin `line-clamp`). Cada
  nueva consulta (otro RUC/cédula) vuelve a iniciar cerrada.
- Verificado con `npx tsc --noEmit`, `npm run lint` y E2E Playwright (panel
  colapsado al cargar, se abre al pulsar, se mantiene el autocompletado en
  Proveedores y Clientes; 0 errores de consola).

---

## 2026-12-24 — Sesión 12: registro de cuenta propia y empresa vacía desde cero

- **Registro público (`/registro`):** `app/registro/page.tsx`,
  `components/registro-form.tsx` y `registroAction` (`app/actions/auth.ts`) con
  validación Zod (nombres, identificación, correo, clave ≥ 8 y confirmación),
  correo/identificación únicos, clave con bcrypt, inicio de sesión automático y
  redirección a `/empresas?nueva=1`. `proxy.ts` deja público `/registro`.
- El formulario de registro es controlado para conservar lo escrito si hay un
  error de validación; correo e identificación duplicados muestran mensaje
  claro.
- **Login:** enlace «Crear cuenta»; se quitaron las credenciales demo
  precargadas en los campos (siguen disponibles el botón «Entrar al modo
  demo» y el recuadro de cuentas demo). Los datos demo no se tocan.
- **Empresas (`/empresas`):** para usuarios sin empresas se muestra «Empieza
  desde cero» con «Crear mi primera empresa»; con `?nueva=1` el modal de alta
  se abre automáticamente. `NuevaEmpresa` admite `abrirInicial`, `etiqueta` y
  `size`. Un contador puede seguir agregando más empresas desde el mismo botón
  **Nueva empresa**. La empresa nueva solo provisiona catálogos base (plan de
  cuentas, cuentas por defecto, retención) y queda con 0 movimientos.
- **Verificación:** `npx tsc --noEmit` y `npm run lint` OK. E2E Playwright:
  registro con validación de contraseñas, onboarding con modal automático,
  primera empresa con 0 ventas/compras/gastos/clientes/proveedores/SRI/asientos
  (81 cuentas, 13 parámetros, 32 retenciones), todas las rutas de la empresa
  vacía con HTTP 200 y 0 errores de consola, segunda empresa agregada desde
  `/empresas`, logout/login con el usuario nuevo, demo intacta y validación de
  correo/identificación duplicados. Datos de prueba eliminados al terminar.


---

## 2026-12-24 — Sesión 13: autocompletado SRI al crear empresa

- **Alta de empresa desde `/empresas`:** al ingresar el RUC de 13 dígitos se
  consulta automáticamente el SRI (`consultarSriParaEmpresaAction` en
  `app/actions/sri.ts`, válido para usuarios con sesión y permiso de alta:
  contador o sin membresías) y se completa razón social, nombre comercial,
  régimen (`RIMPE` o general) y, al crear, dirección y flags tributarios
  (`obligadoContabilidad`, `contribuyenteEspecial`, `agenteRetencion`).
  `crearEmpresaAction` acepta y guarda esos campos opcionales.
- Se reutiliza el hook/panel `consulta-sri.tsx` (`empresaId: null` usa la nueva
  acción); panel «Datos cargados del SRI» desplegable, cerrado por defecto,
  con «Consultar SRI» y fallback manual. El input de RUC normaliza a dígitos.
- **Verificación:** `npx tsc --noEmit`, `npm run lint` y E2E Playwright con RUC
  real `0993412658001` (autocompleta `PRODUCTIVITY LABS S.A.S.`,
  `PRODUCTIVITY LABS`, RIMPE, dirección y obligado a contabilidad; panel
  cerrado por defecto y se abre al pulsar), RUC inexistente (mensaje del SRI y
  alta manual), parámetros de la empresa nueva guardados y autocompletado de
  Clientes intacto; 0 errores de consola. Empresas de prueba eliminadas.

---

## 2026-12-24 — Sesión 14: subida del certificado .p12 y carga XML desde el sidebar

- **Nuevo apartado en el sidebar: «Firma electrónica»** (solo contador,
  `soloContador: true`, ruta `/empresa/{id}/firma-electronica`). Reúne dos
  cosas en la misma pantalla: el certificado `.p12` de la empresa y la carga
  manual de comprobantes XML/CSV del SRI (reutiliza
  `components/importar-comprobantes-sri.tsx` con ancla `#cargar-xml`).
- **Modelo `CertificadoEmpresa`** (uno a uno con `Empresa`, migración
  `20261224195049_certificado_empresa`): guarda metadatos visibles (nombre de
  archivo, titular, identificación, emisor, número de serie, huella SHA-256 y
  vigencia) y el archivo `.p12` más su contraseña **cifrados con AES-256-GCM**
  (`lib/cifrado-secretos.ts`, clave derivada de `AUTH_SECRET`). Nunca se
  devuelve el contenido cifrado ni la contraseña a la UI.
- **Validación del PKCS#12** (`lib/certificado-p12.ts`, `node-forge`): al
  subir se comprueba la contraseña, que exista certificado y clave privada, se
  rechazan archivos vencidos o aún no vigentes, extensiones distintas de
  `.p12`/`.pfx` y tamaños mayores a 5 MB; se extraen titular, RUC/cédula,
  emisor, serie y huella SHA-256.
- **Acciones** (`app/actions/certificado-empresa.ts`): subir/reemplazar y
  eliminar certificado, con `requireEmpresa`, rol contador y revalidación de
  `firma-electronica` y `parametros-empresa`. En la UI
  (`components/firma-electronica.tsx`) se muestra el estado (vigente / vence en
  ≤30 días / vencido), los metadatos, un aviso si la identificación del
  certificado no coincide con el RUC de la empresa y la confirmación antes de
  eliminar. Parámetros de la empresa muestra el estado del certificado y un
  enlace directo al apartado.
- **Nota técnica:** el `.p12` es la **firma electrónica** (se usará para firmar
  documentos); la descarga automática de comprobantes desde el SRI requiere
  credenciales de **SRI en Línea** (usuario/clave) y sigue pendiente en Fase 6.
  Se subió `experimental.serverActions.bodySizeLimit` a `12mb` para permitir
  certificados y varios XML/CSV en una misma acción.
- **Verificación:** `npx tsc --noEmit` y `npm run lint` OK. E2E Playwright
  `firma-electronica-e2e.mjs` en `:3055`: link en sidebar, estado vacío,
  rechazo de extensión inválida y de contraseña incorrecta, subida válida con
  metadatos, cifrado AES-256-GCM verificado descifrando archivo y contraseña
  contra la BD, integración en Parámetros, reemplazo con aviso de RUC distinto,
  importación de XML desde la misma página (10 → 11 comprobantes en bandeja),
  eliminación desde la UI, cliente sin link y con 404, 0 errores de consola y
  limpieza de datos de prueba (demo intacta: 10 comprobantes por empresa, 0
  certificados).

### Ajuste posterior (mismo día): identificación de certificados personales

- Los certificados de persona natural de Ecuador pueden traer en
  `serialNumber` la cédula seguida de un identificador (p. ej.
  `0956109920-290926081057`). Antes se mostraba todo como identificación y el
  aviso contra el RUC de la empresa resultaba confuso. Se agregó
  `lib/certificado-identificacion.ts` para extraer RUC (13 dígitos) o cédula
  (10 dígitos), se normaliza también al mostrar certificados ya guardados y se
  aclaró el aviso: el certificado pertenece al firmante (representante legal)
  y no al RUC de la empresa. Se considera coincidente la cédula con su RUC
  `${cedula}001`.
- Verificado con `npx tsc --noEmit`, `npm run lint` y la E2E de Firma
  electrónica completa OK.

---

## 2026-12-28 — Sesión 15: SaaS Facturador (planes, subdominio y emisión electrónica MVP)

- **Investigación de backends existentes:** se evaluaron opciones open source y
  comerciales para facturación electrónica Ecuador:
  - `AngeloBarzolaVillamar/open-api-facturacion-sri` (MIT, NestJS + PostgreSQL
    + Redis + Docker, API REST con facturas, NC, ND, retenciones, guías, RIDE
    y webhooks).
  - `XaviMontero/f-sri` (MIT en su código, Express + MongoDB, activo y con
    pruebas, pero usa `firmaec.js` con licencia AGPL-3.0 para firmar).
  - `@betalyx/facturacion-ec` (MIT, TypeScript, XAdES-BES SHA-256, factura,
    NC, ND, guías, retención, envío/autorización SRI con diagnósticos y RIDE
    PDF/QR); se eligió como motor embebido en nuestro backend para no duplicar
    auth/Prisma/certificados y evitar la licencia AGPL de `firmaec.js`.
  - Alternativas comerciales: `@emite-ec/sdk` (EMITE.EC) y Fiscalbase.
- **Planes SaaS (`PlanEmpresa`):** `FACTURADOR` y `CONTABILIDAD`; las empresas
  existentes quedan por defecto en `CONTABILIDAD`. El registro público acepta
  `?plan=FACTURADOR`, crea la empresa en ese plan y redirige a
  `/empresa/{id}/facturacion`; `/empresas` muestra el plan y las tarjetas del
  plan Facturador abren Facturación. El sidebar oculta los módulos contables
  (Ventas manuales, Compras, Gastos, Contabilidad, Comprobantes SRI,
  Declaraciones, Nómina, Informes) y las rutas/acciones contables redirigen o
  rechazan a empresas con plan Facturador (`requireEmpresaContabilidad`).
- **Landing y subdominio:** nueva landing pública `/facturador` con planes y
  CTA a registro; `proxy.ts` reescribe `/` a `/facturador` cuando el host es
  `FACTURADOR_HOST` (`facturador.labsproductivity.com`), y se agregó el bloque
  del subdominio en `Caddyfile` + variables en los compose de despliegue.
- **Modelo de facturación:** `SecuenciaSri`, `FacturaElectronica` y
  `FacturaElectronicaDetalle`; en `Empresa` se agregaron `plan`, `ambienteSri`
  (`1` pruebas / `2` producción), `establecimientoSri`, `puntoEmisionSri` y
  `direccionEstablecimiento`. Migraciones
  `20261228170345_facturacion_saas_plan` y `20261228170629_factura_estado_pendiente`.
- **Backend de emisión:** `lib/facturacion/` (cálculos de líneas e IVA 15/5/0/
  exento/no objeto; configuración del emisor; emisión con `@betalyx/facturacion-ec`
  usando el `.p12` descifrado en memoria; secuencial atómico; persistencia del
  XML firmado/autorizado, estado SRI y diagnóstico; RIDE PDF desde
  `@betalyx/facturacion-ec/ride`). En plan `CONTABILIDAD`, una factura
  autorizada crea también la Venta (PENDIENTE) y el ComprobanteSri EMITIDO en
  fase PROCESADO para que el contador lo revise/contabilice.
- **UI de facturación:** `/empresa/{id}/facturacion` (resumen, configuración
  SRI colapsable, listado con estados y descargas RIDE/XML),
  `/facturacion/nueva` (formulario de comprador, líneas dinámicas, IVA,
  descuentos, propina, totales en vivo y propina) y rutas protegidas de descarga
  de RIDE/XML. Acciones `app/actions/facturacion.ts` con Zod y `requireEmpresa`.
- **Verificación:** `npx tsc --noEmit` y `npm run lint` OK; prueba directa del
  motor con `.p12` de prueba (XML firmado con `SignatureValue` y RIDE PDF
  `%PDF`); E2E Playwright del SaaS (landing, registro plan Facturador, empresa
  nueva, gating de menú/rutas, configuración SRI, totales en vivo, error sin
  certificado, empresa demo con plan Contabilidad y rewrite por host) con 0
  errores de consola y limpieza de datos de prueba.
- **Pendiente siguiente:** UI de upgrade/planes y cobro; billing; notas de
  crédito/débito, retenciones y guías desde la UI; anulación; envío de RIDE por
  correo/WhatsApp; configurar el RUC real de proveedor del sistema
  (`SRI_RUC_PROVEEDOR_SISTEMA`) y DNS/Caddy del subdominio en el VPS.

### Corrección 28-12-2026: RUC del certificado y firma XAdES

- **Error del SRI `39 FIRMA INVALIDA`:** el detalle real era
  `RucComprobante:0993412658001 RucCertificado:0956109920001`. El certificado
  subido es personal (cédula 0956109920 → RUC 0956109920001) y la empresa emite
  con RUC 0993412658001; el SRI exige que el RUC del certificado coincida con
  el del emisor. Se corrigió el aviso de Firma electrónica y ahora
  `emitirFacturaElectronica` valida el RUC del certificado **antes** de reservar
  secuencial o enviar al SRI; Facturación muestra el aviso desde el listado y
  desde Nueva factura.
- **Bug del firmador `@betalyx/facturacion-ec@1.5.0`:** `<ds:Modulus>` y
  `<ds:Exponent>` se generaban convirtiendo `BigInteger.toString()` decimal como
  hexadecimal. Se agregó `scripts/patch-betalyx.mjs` (postinstall + copiado en
  el stage `deps` del Dockerfile) para usar `toString(16)` y rellenar bytes
  pares. Verificado contra SRI pruebas con un certificado de prueba de RUC
  coincidente: el error pasó de `FIRMA INVALIDA` a fallo de cadena de confianza
  del certificado autofirmado (esperado), es decir la firma ya es válida.
- **E2E actualizado:** certificado de otro RUC muestra aviso, la emisión falla
  antes de crear factura o consumir secuencial, y el flujo del plan Facturador y
  empresa demo siguen OK con 0 errores de consola.

---

## 2026-12-28 — Sesión 16: identidad visual EasyContab y Facturador Electrónico

- **Marca:** la plataforma pasa a llamarse **EasyContab**; el módulo de
  facturación se presenta como **Facturador Electrónico by EasyContab** en
  landing `/facturador`, login, registro, `/empresas`, sidebar, páginas de
  Facturación y metadatos.
- **Tipografía formal:** se reemplazó Geist Sans por **Source Sans 3** para
  cuerpo/UI y **Source Serif 4** para títulos y marca (`app/layout.tsx` +
  `app/globals.css`); se conserva Geist Mono para números/códigos.
- **Paleta formal:** azul marino institucional como `--primary` y naranja
  sobrio como `--secondary` (usado en badges, foco, acentos y detalles), con
  fondos marfil cálidos, bordes neutros y tema oscuro equivalente. Se
  actualizó el panel de login a azul marino con acento naranja.
- **Verificación local:** `npx tsc --noEmit`, `npm run lint` y comprobación
  Playwright de `/facturador`, `/login` y `/empresa/5/facturacion` (fonts
  Source Sans 3 / Source Serif 4 aplicadas, colores cargados, 0 errores de
  consola). Cambios locales sin desplegar aún al VPS.

### Ajuste visual: efecto glass moderno

- Se agregó un sistema de superficies translúcidas (`glass`, `glass-strong`,
  `glass-subtle`, `sidebar-glass`) en `app/globals.css`: fondo marfil con
  halos suaves azul marino/naranja, `backdrop-filter` blur + saturación,
  bordes translúcidos y sombras profundas. Las tarjetas (`Card`), inputs,
  selects, textareas, botones outline, sidebar, header del AppShell, landing,
  login y registro usan el nuevo estilo; se mantiene la tipografía formal y la
  paleta azul marino + naranja secundario. Verificado en local con Playwright
  (`backdrop-filter: blur(22px) saturate(1.45)` aplicado) y 0 errores de consola.

### Validación previa: consumidor final máximo USD 50

- El SRI rechazó una factura de más de USD 50 a CONSUMIDOR FINAL con el
  código `69 ERROR EN LA IDENTIFICACION DEL RECEPTOR`. Se agregó validación
  previa en `emitirFacturaElectronica` (antes de reservar secuencial) y un
  aviso en el formulario de Nueva factura: consumidor final solo hasta USD
  50.00; para montos mayores se debe seleccionar un cliente con RUC/cédula o
  dividir el comprobante.

### Identidad basada en el logo oficial

- Se incorporaron los logos entregados en `public/`: versión transparente sin
  slogan (`logo-easycontab.png`, usada en sidebar, landing, login, registro y
  `/empresas`) y versión con slogan (`logo-easycontab-slogan.png`, usada en
  login). Se generaron versiones optimizadas para web a partir de los archivos
  originales.
- **Paleta extraída del logo:** azul principal `#005ACE`, azul marino
  `#012257`, teal `#02A7B8` y dorado `#F5B400`. En la UI el azul es
  `--primary` y el dorado `--secondary`; el teal se usa en acentos, foco,
  degradados y fondos. Se actualizaron claro/oscuro, glass, landing y login.
- **Tipografía:** títulos, marca y botones destacados usan **Montserrat**
  (coherente con el wordmark); el cuerpo/UI mantiene **Source Sans 3** y los
  códigos/montos **Geist Mono**.

### Ajuste: short-logo en navbar y sidebar con paleta del logo

- Se reemplazó el logo principal por **`short-logo.jpeg`** en sidebar,
  landing, login, registro y `/empresas` (el logo con slogan permanece en el
  panel de login).
- Sidebar ajustado a la paleta del logo: fondo glass azul hielo con tinte
  azul/teal, borde y acentos azul principal (`#005ACE`), hovering teal suave
  y estado activo en azul con detalle dorado/teal.

### Ajuste sidebar: sin naranja y menús sin recuadros

- Se quitó el tinte naranja/dorado del sidebar: fondo glass azul hielo
  (`#eef7ffe6`), icono de empresa en azul primario, estados activos/hover en
  azul/teal y sin `--secondary` en el menú.
- Se eliminaron bordes, sombras y recuadros de los ítems del menú (incluidos
  submenús y línea lateral); ahora son filas planas con fondo sutil solo en
  hover/activo. También se corrigió el `border-color` global para que las
  utilidades de borde de Tailwind puedan sobrescribirlo correctamente.

- **Logo `short-logo.jpeg` → `short-logo.png`:** el archivo entregado era JPEG
  con fondo blanco; se convirtió a PNG con transparencia real (640×125, fondo
  removido con suavizado) y se actualizaron todas las referencias del navbar,
  sidebar, login, registro y `/empresas` a `/short-logo.png`.

- Se actualizaron todas las referencias al logo final recortado por el usuario:
  **`/short-logo-2.png`** (PNG transparente 1395×310) en sidebar, landing,
  login, registro y `/empresas`.

### Sidebar: Facturador Electrónico como funcionalidad extra

- Se movió **Facturador Electrónico** del inicio del menú a una sección
  separada al final del sidebar, debajo de una línea divisoria con la etiqueta
  **«Funcionalidades extra»**, sin duplicar el acceso. Verificado con
  Playwright: aparece una sola vez y es el último ítem del menú.

### Empresa activa en el navbar con modal

- Se quitó la tarjeta de empresa del sidebar (con RUC y número de empresas) y
  se colocó un botón compacto en el navbar con el nombre de la empresa activa.
- Al pulsarlo abre un modal con razón social, RUC, plan, rol y usuario, más
  los botones **Ver mis empresas** (`/empresas`) y **Cerrar sesión**.
- Verificado con Playwright: navbar muestra solo `ANDINA DEMO`, el modal abre
  con los datos y acciones, y 0 errores de consola.

### Sidebar: renombrar Firma electrónica y reubicar Administración

- El menú **Firma electrónica** pasa a llamarse **Firma y acceso SRI**
  (certificado `.p12`, credenciales SRI en Línea y carga XML/CSV); se
  actualizaron título de página, enlaces y mensajes que apuntaban allí.
- **Administración** se movió al final del menú y **Firma y acceso SRI** quedó
  penúltima, justo antes de **Soporte**; **Facturador Electrónico** sigue en la
  sección extra separada al final.

### Fix: botón de colapsar sidebar

- Al colapsar el sidebar (68 px) el logo y el botón de colapsar se aplastaban
  en el encabezado. Ahora al colapsar se oculta el logo y el botón de expandir
  queda centrado (32×32) y clicable; al expandir vuelve el logo y el botón de
  contraer a la derecha. Verificado con Playwright: 68 px ↔ 256 px y sin
  errores de consola.

### Login siempre lleva a las cards de empresas

- `loginAction`, `demoAction`, el redirect de usuarios ya logueados en
  `/login` y la raíz `/` ahora redirigen a **`/empresas`** en lugar de abrir
  directamente el dashboard o facturación de la primera empresa. Verificado con
  Playwright en modo demo (2 cards visibles, `/` también lleva a `/empresas`).

### Endurecimiento básico y banner de consola

- Se agregó `components/console-banner.tsx` en el layout raíz: al abrir la
  consola del navegador muestra un banner ASCII de **EasyContab**, el mensaje
  de bienvenida, `https://labsproductivity.com`, `contacto@labsproductivity.com`
  y `© Labs Productivity`.
- En `next.config.ts`: `productionBrowserSourceMaps: false`,
  `poweredByHeader: false` y cabeceras de seguridad (`X-Content-Type-Options`,
  `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`,
  `X-DNS-Prefetch-Control`). Verificado en local con Playwright y `curl`.
- Nota: ocultar por completo el JavaScript del navegador o bloquear DevTools no
  es posible de forma fiable (el cliente siempre recibe HTML/CSS/JS); estas
  medidas endurecen la entrega sin romper la app. Los secretos (BD, `.p12`,
  credenciales SRI, `AUTH_SECRET`) siguen solo en servidor.

### Empresas: eliminar empresa y quitar badge de rol en cards

- Se quitó el badge de rol (`Contador` / `Cliente · solo lectura`) de las
  cards de empresas.
- Se agregó un botón con icono `Trash2` animado (wiggle al hover) en cada card
  para eliminar la empresa, con modal que exige escribir `ELIMINAR`.
  Solo se habilita para usuarios con rol CONTADOR en esa empresa; para el
  resto queda deshabilitado y la server action también rechaza la operación.
- `eliminarEmpresaAction` en `app/actions/empresa.ts` borra la empresa en
  cascada y revalida `/empresas`.
- Verificado con Playwright: modal/confirmación, borrado real de empresa
  temporal (BD 0), botón deshabilitado para cliente demo y 0 errores de consola.

### Declaraciones SRI — Fase 1: Formulario 104 (IVA)

- Nueva pantalla funcional `/empresa/{id}/declaraciones-sri` (antes cascarón)
  con selector de período mensual (por defecto el mes anterior) y vencimiento
  SRI según el 9.º dígito del RUC.
- Cálculo preliminar del **Formulario 104**: ventas gravadas 15 % y tarifa
  0 %, IVA generado, IVA crédito de compras y gastos, retenciones de IVA
  sufridas (restan) y practicadas (suman), resultado a pagar o crédito a favor.
  Excluye documentos anulados y muestra el detalle desplegable de documentos
  considerados.
- Modelo `DeclaracionSri` (migración `20261228234112_declaraciones_sri`) con
  snapshot JSON de casilleros y resumen, valor a pagar, crédito, tipo
  `ORIGINAL`/`SUSTITUTIVA` y estado `BORRADOR`/`PRESENTADA`.
- Acciones: guardar/actualizar borrador, descartar borrador, marcar como
  presentada (modal con número, fecha no futura y observación) y generar
  sustitutiva cuando ya hay una presentada en el período.
- Exportación **PDF** (pdfkit) y **CSV** por declaración guardada; historial
  por empresa con enlaces de descarga.
- Solo `CONTADOR` y plan `CONTABILIDAD`; el cliente recibe 404 y no ve el ítem.
- Verificado con E2E Playwright: 54 checks ✓ (cálculo 2026-11 demo, borrador,
  actualización, presentación, PDF/CSV, sustitutiva, descarte, permisos de
  cliente y 0 errores de consola). Documentación actualizada en
  `docs/modulos.md` y `docs/README.md`.

### Menú: Declaraciones SRI dentro de Contabilidad

- **Declaraciones SRI** dejó de ser un ítem de primer nivel y se movió como
  submódulo dentro del grupo **Contabilidad** (después de ATS). La ruta
  `/empresa/{id}/declaraciones-sri` y sus permisos no cambian; el breadcrumb
  ahora muestra `Contabilidad / Declaraciones SRI`.

### Comprobantes SRI: indicador de plazo de retención

- Nuevo `lib/plazo-retencion.ts`: calcula el vencimiento a **5 días hábiles**
  desde la fecha de emisión (lun–vie, sin feriados nacionales) y clasifica cada
  compra recibida pendiente en **prioridad alta** (vencida), **prioridad media**
  (por vencer: ≤2 días hábiles o vence hoy) o **prioridad baja** (a tiempo).
- En `/empresa/{id}/comprobantes-sri` (vistas Recibidos y Todos, **para todas
  las empresas** sin exigir el flag `agenteRetencion`) se agregó un card
  resumen con conteo por prioridad y una columna **Plazo retención** con badge
  **Prioridad alta / media / baja**, días restantes o vencidos y tooltip con la
  fecha límite. Aplica a comprobantes recibidos autorizados en fase Recibido
  que generan Compra; guías, comprobantes de retención y comprobantes
  procesados no se marcan.
- Verificado con `tsc --noEmit`, ESLint y render autenticado contra la BD demo:
  card con 3 de prioridad alta, badges y tooltips por fila, 0 errores.
  Documentado en `docs/modulos.md` §12 y `docs/README.md`.

### Fix: modales de Comprobantes SRI recortados dentro de la fila

- Al abrir **Procesar** (o **Ver** / **Revisar**) desde una fila, el modal
  quedaba posicionado y recortado dentro de la tabla: el `backdrop-filter` de
  `.glass` en la card crea un bloque contenedor para descendientes `fixed` y el
  contenedor `overflow-x-auto` de la tabla lo recortaba.
- `ModalProcesarComprobante`, `ModalRevisarComprobante` y `VerDocumento` ahora
  renderizan su modal con `createPortal(..., document.body)`; también se portó
  el aviso de error de `AccionesComprobanteSri`. Así ocupan todo el viewport,
  quedan centrados y visibles por encima de la tabla.
- Verificado con Playwright (Chrome headless): al hacer clic en **Procesar** y
  **Ver**, el diálogo queda como hijo directo de `BODY` con rectángulo
  `1280×800` (viewport completo), centrado y sin errores de consola.

### Comprobantes SRI: importación de TXT del SRI y detección por contenido

- La carga de comprobantes ahora acepta `.txt` además de `.xml` y `.csv`.
  `parsearCsvSri` detecta tabuladores y aliases del reporte de recibidos del SRI
  (`SERIE_COMPROBANTE`, `IDENTIFICACION_RECEPTOR`, `VALOR_SIN_IMPUESTOS`).
- La acción detecta el formato por contenido: un reporte tabular con extensión
  `.xml` o un XML renombrado como `.txt` también se procesa.
- Se normaliza la cédula de 10 dígitos al RUC de persona natural `cédula + 001`
  cuando coincide con la empresa, para que los recibidos del SRI se clasifiquen
  como **RECIBIDO** (caso `0928947613` → `0928947613001`).
- Verificado con el TXT real de 14 facturas: 14/14 filas parseadas y clasificadas
  como recibidas; `tsc --noEmit` y ESLint sin errores.

### Comprobantes SRI: vista PDF/RIDE en el ojito «Ver»

- El ojito de la bandeja ahora abre el modal con una pestaña principal **Factura
  PDF** (para facturas) que incrusta el RIDE generado en
  `/empresa/{id}/comprobantes-sri/{id}/pdf`; la pestaña **Datos y asiento**
  conserva la vista de solo lectura anterior.
- `lib/comprobantes-sri-pdf.ts`: para facturas con clave de acceso de 49 dígitos
  genera el RIDE con QR usando `@betalyx/facturacion-ec/ride` (si hay XML con
  detalle de ítems los muestra; si viene del TXT/CSV usa una línea resumen
  «Bienes y/o servicios según comprobante electrónico SRI»). Para otros tipos o
  claves sintéticas genera una representación gráfica equivalente con PDFKit.
- Importación corregida: si el reporte TXT/CSV no trae razón social del receptor
  (el parser ponía el RUC), se guarda la razón social de la empresa; se
  actualizaron los 14 comprobantes ya importados de la empresa 7.
- `X-Frame-Options` pasa de `DENY` a `SAMEORIGIN` en Next, `Caddyfile` y el
  proxy Caddy del VPS para permitir incrustar el PDF propio en el modal sin
  abrir el sitio a terceros.
- Verificado con el PDF real de la factura 001-022-000270506 (`pdftotext` y
  render PNG), y con Playwright en local: modal con iframe del PDF, pestaña de
  datos/asiento y 0 errores de consola.

### Comprobantes SRI: mensajes de importación más claros

- El error por RUC no coincidente ahora indica el nombre y RUC de la empresa
  activa, el emisor y receptor del comprobante, y sugiere verificar el archivo
  o cambiar de empresa en el selector antes de importar.
- El resumen de importación aclara que los omitidos «ya existían en esta
  empresa» y la ayuda del formulario indica que solo se aceptan comprobantes
  cuyo emisor o receptor coincida con el RUC de la empresa activa y que los
  duplicados se controlan por empresa.

### Comprobantes SRI: descarga automática de emitidos por rango de fechas (30-12-2026)

- El botón **Sincronizar con SRI** ahora abre un modal para traer los
  comprobantes electrónicos **emitidos** del portal: se elige rango
  desde/hasta (máximo hasta ayer, porque el SRI recién muestra el día en curso
  al día siguiente) y tipo (Facturas por defecto, o cualquiera / todos).
- El cliente recorre el rango **día por día** llamando a
  `sincronizarEmitidosDiaAction`, con barra de avance, contadores de
  importados/omitidos, opción **Detener** y resumen de avisos. En el servidor
  `lib/sri-emitidos.ts` reutiliza el login de SRI en Línea (Keycloak) y la
  sesión en memoria por empresa, abre la pantalla JSF de emitidos, consulta el
  día, recorre todas las páginas, abre el detalle de cada fila, descarga el
  **XML original firmado** con el cuadro oculto «Archivo XML», omite claves que
  ya existen en la bandeja y guarda los nuevos con el mismo parser,
  clasificación y deduplicación (`lib/comprobantes-sri-importar.ts`). Al
  expirar la sesión vuelve a iniciar sesión y reintenta el día una vez.
- `lib/sri-xml.ts`: el parser ahora desenvuelve `<autorizacion><comprobante>`
  (XML escapado o CDATA, como lo entrega el portal en emitidos) y se
  corrigieron los códigos `codDoc` (03 liquidación, 04 nota de crédito,
  05 nota de débito, 06 guía, 07 retención). `app/actions/comprobantes-sri.ts`
  reutiliza el guardado compartido sin cambiar el flujo de importación manual.
- Los **recibidos** siguen cargándose por XML/CSV/TXT: su consulta en el portal
  usa un reCAPTCHA invisible que no se puede resolver desde el servidor.
- **Ajustes tras la primera prueba en vivo (30-12-2026):**
  - Tarro de cookies con **dominio y ruta** como un navegador: el SRI repite
    `JSESSIONID` en `/tuportal-internet`, `/auth` y
    `/comprobantes-electronicos-internet`; guardar solo un valor por nombre
    pisaba la sesión y el portal la cerraba.
  - Login por el cliente Keycloak del portal nuevo (`app-sri-claves-angular`,
    redirigido a `/sri-en-linea/contribuyente/perfil`) en vez de entrar directo
    a un `.jsf` legado (eso redirigía a logout).
  - Al entrar a Facturación Electrónica el SRI devuelve un formulario
    `j_security_check` con `j_username`/`j_password`/`j_token` que el navegador
    envía solo; se replica el POST para obtener el `JSESSIONID` de la app JSF.
  - La consulta AJAX de emitidos usa `PrimeFaces.ab({source, update})` y exige
    `javax.faces.partial.execute=frmPrincipal` (con `@form` devolvía el panel
    vacío sin mensaje).
- Verificado con `tsc --noEmit`, ESLint y `npm run build`; y en vivo contra el
  SRI: login, apertura de emitidos y consulta de varios días responden «No
  existen datos» correctamente para la cuenta de prueba. El parser XML se probó
  con XML de emitidos envuelto escapado y en CDATA. Falta probar la descarga de
  un día con comprobantes en la cuenta real.

### Favicon e iconos PWA con `fav-icon.png`

- Se tomó `public/fav-icon.png` como fuente y se generaron iconos cuadrados
  con fondo blanco: `favicon-16x16.png`, `favicon-32x32.png`,
  `apple-touch-icon.png` (180×180) e `icons/icon-192.png`,
  `icons/icon-512.png` e `icons/maskable-512.png`.
- `app/layout.tsx` declara los iconos, el manifest, `applicationName`,
  `appleWebApp` y `themeColor` (#005ace).
- Se agregó `app/manifest.ts` (`/manifest.webmanifest`) con nombre
  **EasyContab**, `display: standalone`, colores de marca e iconos 192, 512 y
  maskable. Se eliminó el `app/favicon.ico` anterior.
- `proxy.ts` excluye `*.webmanifest` del chequeo de sesión para que el
  navegador pueda leer el manifest sin iniciar sesión.

### Extensión de navegador para comprobantes recibidos del SRI

- **Backend:** modelo `TokenExtension` (migración `20261231135609_token_extension`)
  con token aleatorio `ecx_…` guardado solo como hash SHA-256, revocable y con
  `ultimoUso`. Acciones `generarTokenExtensionAction` y
  `revocarTokenExtensionAction` (solo contador/plan Contabilidad), sección
  **Extensión de navegador · Recibidos del SRI** en Comprobantes SRI (URL,
  generar/copiar token, listar y revocar).
- **API para la extensión:** `GET /api/extension/ping` y
  `POST /api/extension/sri/comprobantes` con `Authorization: Bearer <token>`.
  Validan token, usuario contador activo y empresa con plan Contabilidad;
  reutilizan `parsearXmlSri` y `guardarComprobantesSri` (clasificación,
  deduplicación y errores claros). `proxy.ts` excluye `api/extension/` de la
  cookie de sesión y se permite CORS solo para orígenes `chrome-extension://`.
- **Extensión (`extension/`):** Manifest V3 con popup (URL, token, rango
  Desde/Hasta con atajos, tipo, límite, progreso y Detener/Reanudar),
  `background.js` (ping y envío de lotes XML) y `content.js` (recorrido por
  rango: mes completo con día 0, parcial día por día; paginación; descarga de
  XML con la sesión del SRI; validación por clave; filtro por fecha; guarda
  claves procesadas y checkpoint; espera captcha; no lee ni guarda credenciales
  del SRI).
- Verificado: E2E backend 23 checks ✓ (token hash/revocación, ping/OPTIONS,
  importación XML, duplicados, RUC ajeno, errores y limpieza), popup con Chrome
  mock (rango, reanudar, conexión) y content script con fixture SRI (mes
  completo día 0, rango parcial día 5 y 6, envío de lote y deduplicación).

### Extensión SRI: URL fija y textos depurados

- La extensión se conecta directamente a `https://contable.productivitylabs.com`
  (constante en `background.js` y `host_permissions` del manifest). Se quitó el
  campo/URL de EasyContab del popup y de la sección de la app; solo se configura
  el token.
- Se eliminaron del popup los textos de ayuda sobre el token/clave SRI, el
  resumen de consultas por rango, el pie de privacidad y el resumen largo al
  completar (`XML descargados…`); al completar, el estado queda sin mensaje y se
  mantienen las tarjetas de contadores.
- Verificado: sintaxis de la extensión, `tsc`, ESLint, popup con Chrome mock
  (sin inputs/textos eliminados, conexión y envío de `iniciar`) y UI de la app
  sin input de URL.

### Extensión SRI: auto-vinculación y empresa visible en el popup

- Nueva página `/vincular-extension`: requiere sesión de EasyContab y lista las
  empresas donde el usuario es contador con plan Contabilidad. Al elegir una y
  pulsar **Vincular esta extensión**, la server action
  `vincularExtensionAction` crea el token `TokenExtension`, la página lo envía
  por `window.postMessage` y el content script `extension/bridge.js` lo guarda
  en el navegador vía `background.js` (`pairingToken` valida el token contra
  `/api/extension/ping` antes de guardarlo). Si la extensión no está instalada,
  tras 2.5 s muestra el token como respaldo manual.
- El popup ahora muestra **Vinculado** + nombre y RUC de la empresa devueltos
  por el ping, con botón **Vincular con EasyContab** / **Vincular otra empresa**;
  el campo de token manual quedó oculto en un desplegable de respaldo.
- Manifest: segundo content script `bridge.js` limitado a
  `https://contable.productivitylabs.com/vincular-extension*`.
- Verificado con E2E Playwright: 16 checks ✓ (página de vinculación, token por
  postMessage, confirmación con empresa/RUC, fallback sin extensión, cliente sin
  acceso) y mocks de popup, background y bridge sin errores.

### Comprobantes SRI: interfaz más limpia

- Se redujo el texto explicativo de la bandeja: descripción corta de página,
  aviso de solo lectura breve, tarjetas de fase simplificadas y resumen de plazo
  de retención compacto (sin subtítulos largos).
- **Cargar comprobantes** quedó compacto: sin párrafo introductorio ni guía
  extensa de CSV/TXT; solo selector de archivos, botón Importar y «Pegar XML»
  desplegable. El resumen de importación usa «N importados · M omitidos · E
  errores».
- **Extensión de navegador** quedó colapsada por defecto con una línea; al
  abrir muestra el acceso a «Vincular con EasyContab», generación de token
  manual y lista de tokens existentes.
- El modal **Traer comprobantes del SRI** eliminó el bloque explicativo largo y
  la guía de recibidos; conserva rango, tipo, avance y errores.
- Los modales de procesar/revisar/ver dejaron solo la información necesaria.
- Verificado con `tsc`, ESLint y Playwright en la bandeja demo (textos largos
  eliminados, extensión colapsada/desplegable y 0 errores de consola).

### Comprobantes SRI: importación recibidos/emitidos y carga en modal

- Botones superiores:
  - **Importar recibidos desde el SRI** (abre en nueva pestaña la pantalla de
    comprobantes recibidos del SRI para usar la extensión).
  - **Importar emitidos desde el SRI** (antes «Sincronizar con SRI»; abre el
    modal de descarga de emitidos por rango).
  - **Cargar comprobantes** (abre un modal con la carga manual XML/CSV/TXT o
    pegar XML; ya no ocupa una card fija en la bandeja).
- La card **Extensión de navegador** quedó colapsada y más pequeña; las cuatro
  tarjetas de resumen (En bandeja, Recibido, Procesado, Contabilizado) son más
  compactas.
- Verificado con `tsc`, ESLint y Playwright: botones, modales (cargar con
  validación y emitidos), tamaños de resumen, sin errores de consola.

### Comprobantes SRI: layout compacto de extensión y contadores

- La card **Extensión de navegador** ya no ocupa todo el ancho: colapsada mide
  ~200 px (`w-fit`) y abierta ~352 px en escritorio / ~328 px en móvil, sin
  ocupar el 100 % de la fila.
- Los cuatro contadores (**En bandeja, Recibido, Procesado, Contabilizado**)
  quedaron como recuadros pequeños en una sola fila (`grid-cols-4`) en
  escritorio y móvil, mostrando solo etiqueta y número (sin subtotales).
- Verificado con Playwright en 1440×1000 y 390×844: una sola fila, alturas de
  ~55 px / ~47 px y 0 errores de consola; `tsc` y ESLint sin advertencias.

### Nueva web pública de EasyContab en `/`

- Se reemplazó la redirección de `/` por una landing pública moderna en tonos
  azul marino, dorado y teal, con efecto glass y animaciones suaves de
  aparición al hacer scroll (`data-reveal` + `SiteMotion`, respetando
  `prefers-reduced-motion`).
- Incluye: hero con logo `short-logo-2.png` y mock de factura autorizada; franja
  de confianza; servicios (Facturador Electrónico, Contabilidad integral y Firma
  electrónica); sección de **firma electrónica** con precios de la promoción
  (desde $9 por 7 días; 30 días $14; 1 año $21; 2 años $32; 3 años $46; 4 años
  $55; 5 años $65 con «Más ahorro», IVA incluido); planes de la plataforma
  Facturador Electrónico y Contabilidad con CTA a `/registro`; sección de
  asesoría con la foto `public/asesora-leidy-almeida.jpg` y datos de contacto
  (WhatsApp, teléfono, correo, LinkedIn, Guayaquil); footer con
  Powered by Productivity Labs.
- Cabecera glass responsive con menú móvil (`components/site-header.tsx`);
  `proxy.ts` deja pública la ruta `/`; el host `facturador.*` mantiene su
  rewrite a `/facturador`.
- Verificado con `tsc`, ESLint, `npm run build` y Playwright en escritorio y
  móvil: secciones, precios, planes, enlaces de contacto, menú móvil, sin
  overflow horizontal y 0 errores de consola.

### Versionado y despliegue azul/verde sin downtime

- Se agregó `lib/version.ts`, `GET /api/version` y el componente global
  `VersionWatcher` en el layout raíz: compara el build cargado con el del
  servidor cada 30 s y al enfocar la pestaña; si cambió muestra el aviso
  **“Nueva versión disponible”** con botón **Actualizar ahora** (recarga) y
  **Después**. La versión visible (`v1.0.0`) se muestra en el sidebar y footer.
- `package.json` pasa a `1.0.0`; el despliegue inyecta `APP_VERSION` y
  `APP_BUILD` únicos por release.
- `docker-compose.compartido.yml` ahora usa `contable-proxy` (Caddy interno en
  :3000) y dos backends con perfiles `contable-app-blue` / `contable-app-green`.
- `deploy-compartido.sh` implementa despliegue azul/verde: migra, construye y
  levanta el color inactivo, valida `/api/version` con el nuevo build, recarga
  el proxy y solo entonces retira el contenedor anterior (con rollback del proxy
  si falla). La primera vez migra `contable-app` detrás del proxy y actualiza
  `/opt/tienda/Caddyfile` con respaldo y recarga en caliente.
- Verificado en local: `tsc`, ESLint, build, `/api/version` y banner con
  Playwright simulando un build nuevo.

#### Ajuste tras primer despliegue azul/verde en el VPS

- El Caddyfile del proyecto vecino está montado como archivo individual; al
  reemplazarlo con `sed -i` el contenedor seguía leyendo el inodo antiguo y
  `caddy reload` decía “config is unchanged”. Se corrigió el script para
  escribir el contenido dentro del contenedor (`sync_front_caddyfile`) antes
  del reload y para verificar el nuevo build también por el dominio público
  (`check_public_build`) con rollback del proxy si falla.
- Se desplegó en producción `v1.0.0` con dos releases azul→verde consecutivos
  (`blue` y luego `green`): el dominio público, `/login`, `/api/version` y
  `facturador.*` respondieron 200; el banner **Nueva versión disponible** se
  validó con Playwright en producción simulando un build más nuevo y sin
  errores de consola. Estado activo: `contable-app-green`.
