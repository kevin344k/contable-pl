# Entorno local (esta máquina)

Última actualización: 2026-12-22

## Datos rápidos

| Dato | Valor |
|---|---|
| Carpeta del proyecto | `/Users/macmini/Documents/proys/contable-pl` |
| URL de la app (dev) | http://localhost:3055 |
| Base de datos | PostgreSQL 16 en Docker, contenedor `contable-db`, puerto local `5433` |
| Volumen de datos | `contable-pl_contable_pgdata` |
| Contadora demo | `contadora@demo.ec` / `demo1234` (empresas 3 y 4) |
| Cliente demo | `cliente@demo.ec` / `demo1234` (empresa 3, solo lectura) |
| Servidor dev | proceso en segundo plano en `:3055`; log en `/private/var/folders/b5/_9x4xd756gd81q86gfthl9_r0000gn/T/opencode/dev3055.log` |

## Por qué el puerto 3055

En esta máquina los puertos `3000` y `3010` ya estaban ocupados por otros
proyectos. Se eligió `3055` (libre) sin tocar la configuración del repo.

## Particularidades de esta máquina

- **SSH a GitHub no configurado** (`Permission denied (publickey)`). El repo se
  clonó por HTTPS y luego se dejó `origin` apuntando a
  `git@github.com:kevin344k/contable-pl.git`. Para hacer `git push` hará falta
  registrar una llave SSH o usar un token por HTTPS.
- **Imagen `postgres:16-alpine`**: la descarga desde Docker Hub se quedó
  colgada. Como la máquina ya tenía `postgres:16` en caché, se levantó la base
  con un archivo de override temporal (fuera del repo):

  ```yaml
  # /private/var/folders/.../T/opencode/compose-dev-local.yml
  services:
    db:
      image: postgres:16
  ```

  Comando usado:

  ```bash
  docker compose -f docker-compose.dev.yml \
    -f /private/var/folders/b5/_9x4xd756gd81q86gfthl9_r0000gn/T/opencode/compose-dev-local.yml up -d
  ```

  El `docker-compose.dev.yml` del repo sigue intacto (`postgres:16-alpine`).
  Si en el futuro la descarga funciona, basta con
  `docker compose -f docker-compose.dev.yml up -d`.
- **`.env` local**: creado a partir de `.env.example` con un `AUTH_SECRET`
  aleatorio (`openssl rand -base64 32`). No está en git.
- **`npm run db:seed` no cargaba `.env`**: `tsx prisma/seed.ts` no lee `.env`
  por sí solo y fallaba con `Environment variable not found: DATABASE_URL`.
  Se corrigió el script en `package.json`:

  ```json
  "db:seed": "tsx --env-file-if-exists=.env prisma/seed.ts"
  ```

  Para `crear-usuario.ts` en local, usar el mismo flag:
  `npx tsx --env-file-if-exists=.env prisma/crear-usuario.ts ...`
- **Tema claro/oscuro sin parpadeo ni script inline**: el tema se guarda en la
  cookie `tema` (`path=/`, 1 año, `samesite=lax`). `app/layout.tsx` (server
  component) lee la cookie y pone la clase `dark` en `<html>`; el botón de
  `components/app-shell.tsx` cambia la clase y actualiza la cookie. No hay
  `<script>` inline (evita el aviso de React).

## Cómo se levantó (paso a paso)

```bash
# 1. Encender Docker Desktop y esperar a que responda
open -a Docker

# 2. Base de datos (ver particularidad de imagen arriba)
docker compose -f docker-compose.dev.yml up -d

# 3. Variables de entorno
cp .env.example .env
# editar AUTH_SECRET con: openssl rand -base64 32

# 4. Dependencias
npm install

# 5. Esquema (en dev: npm run db:migrate; aquí se aplicó la migración existente)
npx prisma migrate deploy

# 6. Datos demo
npm run db:seed
# → 2 empresas (cada una con su plan de cuentas —hoy plantilla simplificada
#   de 81 cuentas—, 13 cuentas por defecto, 9 tipos de retención y 10
#   comprobantes SRI demo), 2 usuarios, 309 ventas, 254 compras, 96 gastos

# 7. Servidor de desarrollo (puerto libre en esta máquina)
npm run dev -- -p 3055
```

## Verificación realizada

- `GET /login` → 200; `GET /` y `GET /empresa/1/dashboard` sin sesión → 307 a
  `/login`.
- Con sesión de **contadora** (usuario 1): 200 en `/empresas`, dashboard,
  ventas, ventas/crear, compras, compras/crear, gastos, clientes, proveedores y
  los cascarones de contabilidad, nómina, firmador, declaraciones, informes,
  soporte y parámetros.
- Con sesión de **cliente** (usuario 2): 200 en dashboard, ventas y gastos;
  404 en módulos `soloContador` (contabilidad, declaraciones) y en empresas
  ajenas → aislamiento multi-tenant y permisos funcionando.

## Plan de cuentas SCVS (R1)

- Migración aplicada: `20261222154627_plan_cuentas_scvs` (`CuentaContable`,
  `ParametroCuenta` y enums asociados).
- Backfill ejecutado sobre los datos demo existentes:
  `npm run db:plan-cuentas` → empresas 3 y 4 con **445 cuentas** (259
  imputables, 0 propias) y **13 cuentas por defecto** cada una.
- `npm run db:seed` también provisiona el plan al crear cada empresa; no se
  volvió a ejecutar para no cambiar los IDs de demo.
- Verificación HTTP: `/empresa/3/contabilidad/cuentas-contables` → contadora
  200, cliente 404, sin sesión 307 a `/login`.
- Pruebas funcionales con Playwright (crear/editar/desactivar/eliminar
  subcuentas, validaciones, guardas y cuentas por defecto) ejecutadas sobre la
  empresa 4 y limpiadas al terminar; ver [`bitacora.md`](./bitacora.md)
  sesión 3.

## Núcleo contable (Fase 2.2–2.4) y R3

- Migración aplicada: `20261222174849_nucleo_contable` (`CentroCosto`,
  `Asiento`, `AsientoDetalle`; columnas `tipoIngreso`/`formaPago` en `Venta`,
  `Compra` y `Gasto`).
- Tras generar el cliente Prisma (`npx prisma generate`), **reiniciar el
  servidor dev**: el proceso que ya estaba corriendo mantiene el cliente
  anterior y las páginas que usan `prisma.asiento` devuelven 500.
- **Reset limpio de la base demo conservando los IDs (empresas 3 y 4, usuarios
  3 y 4):**

  ```bash
  docker exec contable-db psql -U contable -d contable -v ON_ERROR_STOP=1 \
    -c 'TRUNCATE "ComprobanteSri", "AsientoDetalle", "Asiento", "CentroCosto", "Gasto", "Venta", "Compra", "Cliente", "Proveedor", "Membresia", "ParametroCuenta", "TipoRetencion", "CuentaContable", "Empresa", "Usuario" RESTART IDENTITY CASCADE;' \
    -c "SELECT setval(pg_get_serial_sequence('\"Usuario\"', 'id'), 2, true);" \
    -c "SELECT setval(pg_get_serial_sequence('\"Empresa\"', 'id'), 2, true);"
  cd /Users/macmini/Documents/proys/contable-pl && npm run db:seed
  ```

  El seed deja las empresas **sin asientos** (para probar «Generar diarios»
  desde cero) y sin centros de costo.
- **Estado tras el e2e final** (`nucleo-e2e.mjs`): empresa 4 con 334 asientos
  contabilizados (154 ventas, 132 compras, 48 gastos) + 1 asiento manual
  anulado y el centro de costo `ADMIN` inactivo; empresa 3 con 318 asientos
  contabilizados (149 ventas, 121 compras, 48 gastos). Para repetir el e2e
  desde cero, ejecutar el reset anterior.
- Verificación HTTP: las rutas nuevas de contabilidad (`centros-costos`,
  `libros-diarios`, `libros-diarios/nuevo`, `generador-diarios`) responden 200
  a la contadora y 404 al cliente. La ventana «Ver» (R3) está en Ventas,
  Compras y Gastos para ambos roles.
- Pruebas funcionales con Playwright ejecutadas sobre las empresas 3 y 4; ver
  [`bitacora.md`](./bitacora.md) sesión 4.

## Retenciones (R2)

- Migración aplicada: `20261222213557_retenciones` (`TipoRetencion`, enum
  `ImpuestoRetencion`; columnas `retRentaTipoId`, `retRentaPct`,
  `retIvaTipoId`, `retIvaPct` en `Venta` y `Compra`).
- Tras `npm run db:migrate` se regenera el cliente Prisma: **reiniciar el
  servidor dev** antes de abrir `/contabilidad/retenciones`,
  `informes/retenciones-*` o los formularios de venta/compra.
- Provisión del catálogo base (9 tipos referenciales del SRI por empresa,
  idempotente):
  - Empresas nuevas: la ejecuta `prisma/seed.ts` y `prisma/crear-usuario.ts`
    (vía `provisionarPlanCuentas`).
  - Empresas existentes: `npm run db:retenciones` (también la corre
    `npm run db:plan-cuentas`). Sobre la base demo agregó +9 tipos a las
    empresas 3 y 4.
- El seed demo guarda en cada venta/compra con retención el tipo y porcentaje
  aplicado (ventas: 307 1 % y 725 30 %; compras: 304 2 % y 725 30 %). No cambia
  los conteos demo (309 ventas, 254 compras, 96 gastos en total).
- **Reset limpio:** usar el `TRUNCATE` de arriba (ya incluye `TipoRetencion`)
  y luego `npm run db:seed`. No hace falta backfill adicional porque el seed
  provisiona los tipos y los documentos con sus porcentajes.
- **Verificación:**
  - e2e R2 (`r2-e2e.mjs`, log `r2-e2e.log`): **109 comprobaciones ✓,
    `✅ TODO OK`, `EXIT=0`, 0 errores de consola** (catálogo, CRUD,
    validaciones, cálculo automático y monto editable, snapshot histórico,
    guardas, reportes contra SQL, informes, cliente 404).
  - Regresión (`nucleo-e2e.mjs`, log `nucleo-e2e-r2reg.log`): **135 ✓,
    `✅ TODO OK`, `EXIT=0`** tras reset + seed con la migración de retenciones.
  - `npx tsc --noEmit`, `npm run lint` y `npm run build` OK; todas las rutas
    nuevas son dinámicas `ƒ`.
- **Estado tras la verificación final:** igual que al cierre de la sesión 4
  (empresa 4: 154 ventas contabilizadas + 3 pendientes, 132 compras
  contabilizadas, 48 gastos, 334 asientos contabilizados + 1 manual anulado,
  centro `ADMIN` inactivo; empresa 3: 149 ventas contabilizadas + 3 pendientes,
  121 compras contabilizadas + 1 pendiente, 48 gastos, 318 asientos
  contabilizados). Además, 9 tipos de retención base activos por empresa y los
  documentos con retención con su porcentaje guardado (ventas: 91 por empresa;
  compras: 56 en empresa 3 y 77 en empresa 4).

## Comprobantes SRI (R4)

- Migración aplicada: `20261222220904_comprobantes_sri` (`ComprobanteSri` +
  enums `DireccionComprobante`, `TipoComprobanteSri`, `EstadoSri`,
  `FaseComprobante`; relaciones opcionales únicas `compraId`/`ventaId` y
  `creoDocumento`). Tras migrar y regenerar el cliente Prisma, **reiniciar el
  servidor dev** antes de abrir `/comprobantes-sri`.
- **Reset limpio:** usar el `TRUNCATE` de arriba (ya incluye `ComprobanteSri`)
  y luego `npm run db:seed`. No hay provisión adicional: el seed crea **10
  comprobantes SRI demo por empresa** (6 recibidos y 4 emitidos: facturas,
  notas de crédito con documento relacionado, comprobante de retención, guía de
  remisión y una factura anulada; todos en fase RECIBIDO, sin XML y con claves
  de acceso demo de 49 dígitos). Los conteos demo anteriores no cambian
  (309 ventas, 254 compras, 96 gastos, 18 tipos de retención).
- **Prueba manual:** `http://localhost:3055/empresa/4/comprobantes-sri` con
  la contadora. Se pueden cargar archivos `.xml`/`.csv` del SRI (o pegar un
  XML), filtrar por pestaña/tipo/estado SRI/fase, abrir «Procesar» para crear
  o vincular la compra/venta con retenciones, «Contabilizar» para generar el
  asiento y «Ver» para revisarlo. El cliente (`cliente@demo.ec`) ve la bandeja
  de su empresa en solo lectura.
- **Verificación:**
  - e2e R4 (`r4-e2e.mjs`, log `r4-e2e.log`): **116 comprobaciones ✓,
    `✅ TODO OK`, `EXIT=0`, 0 errores de consola** (bandeja y filtros demo,
    importación XML/CSV con errores y duplicados, flujo completo con
    retenciones, **revisar/ajustar borrador antes de contabilizar**, rollback
    por cuenta inactiva, notas de crédito con asiento invertido, guía
    archivada, volver a recibido/anular/reactivar, modal «Ver» y cliente en
    solo lectura).
  - Regresiones tras reset + seed: R2 `r2-e2e.mjs` **109 ✓** y núcleo contable
    `nucleo-e2e.mjs` **135 ✓** (`EXIT=0`, 0 errores de consola).
  - `npx tsc --noEmit`, `npm run lint` y `npm run build` OK; la ruta
    `comprobantes-sri` es dinámica `ƒ`.
- **Estado tras la verificación final:** ver el estado limpio tras el reset +
  seed de la sesión 7 (empresa 4 y 3 con 81 cuentas simplificadas, 13
  parámetros, 9 tipos de retención, 10 comprobantes SRI demo cada una; sin
  asientos).

## Plan simplificado y ajuste antes de contabilizar (sesión 7)

- Migración aplicada: `20261222225706_plan_simplificado` (enum
  `PlanCuentasTipo` y campo `Empresa.planCuentas` con default `SIMPLIFICADO`;
  el SQL marca como `COMPLETO_SCVS` a las empresas existentes que ya tenían
  más de 100 cuentas). Tras migrar y regenerar el cliente Prisma, **reiniciar
  el servidor dev**.
- **Seed actualizado:** las empresas demo nacen con la **plantilla simplificada
  de 81 cuentas base** (`lib/plan-simplificado.ts`, derivada de códigos SCVS +
  `510113 COSTO DE VENTAS`), 13 cuentas por defecto, 9 tipos de retención y 10
  comprobantes SRI. El log del seed muestra `162 cuentas contables` (81 × 2).
- **Ampliar al catálogo SCVS completo:** en Contabilidad → Plan de cuentas,
  botón «Cargar plan completo SCVS» (acción `ampliarPlanCompletoAction`):
  agrega las cuentas base faltantes (total 446 base incluyendo 510113 + las
  propias) y cambia `Empresa.planCuentas` a `COMPLETO_SCVS` sin perder cuentas
  propias ni `ParametroCuenta`. Por CLI, al crear una empresa:
  `npx tsx --env-file-if-exists=.env prisma/crear-usuario.ts ... --plan COMPLETO_SCVS`
  (probado con una empresa temporal: 445 cuentas, 13 parámetros, 9
  retenciones; luego eliminada).
- **Revisar y contabilizar:** en la bandeja de Comprobantes SRI, los
  comprobantes PROCESADO con Compra/Venta PENDIENTE tienen el botón «Revisar»
  (modal con borrador editable y acciones «Guardar ajustes» / «Guardar y
  contabilizar»). Verificado en `r4-e2e.mjs` (116 ✓).
- **Verificación final (servidor de producción `next start` sobre el build,
  luego se deja `next dev`):**
  - `plan-e2e.mjs` (log `plan-e2e.log`): **32 ✓** (plan simplificado 81,
    subcuenta propia, ampliación a SCVS completo, conservación de parámetros,
    0 errores de consola).
  - `r4-e2e.mjs`: **116 ✓**; `r2-e2e.mjs`: **109 ✓**; `nucleo-e2e.mjs`:
    **135 ✓** (todos con `✅ TODO OK` y 0 errores de consola).
  - `npx tsc --noEmit`, `npm run lint` y `npm run build` OK.
- **Estado limpio final tras reset + seed:** 2 empresas (id 3 y 4) con 81
  cuentas simplificadas cada una, 13 parámetros, 9 tipos de retención y 10
  comprobantes SRI demo (fase RECIBIDO); 309 ventas, 254 compras, 96 gastos,
  sin asientos ni centros de costo. Para probar el generador desde cero,
  ejecutar «Generar diarios» o contabilizar.

## Administración: parámetros, usuarios y alta de empresas (Fase 1.1–1.2)

- Migración aplicada: `20261222234630_parametros_usuarios` (campos
  `Empresa.obligadoContabilidad`, `contribuyenteEspecial`, `agenteRetencion` y
  `Membresia.activo` default true). Tras migrar y regenerar el cliente Prisma,
  reiniciar el servidor dev.
- `getUsuarioActual` y el login solo consideran membresías con
  `activo = true`; desactivar el acceso de un usuario a una empresa no afecta
  sus otras empresas.
- **Seed demo:** las empresas nacen con `obligadoContabilidad = true` y
  `agenteRetencion = true`; se corrigieron los correos demo para que sean
  slugs ASCII válidos (p. ej. `contacto@pacifico.com.ec`).
- **Prueba manual:** con la contadora en la empresa 4:
  - `http://localhost:3055/empresa/4/parametros-empresa` → editar ficha y flags
    tributarios, ver resumen de configuración.
  - `http://localhost:3055/empresa/4/usuarios` → invitar/crear usuario,
    cambiar rol, activar/desactivar acceso, quitar miembro.
  - `http://localhost:3055/empresas` → «Nueva empresa» (RUC, razón social,
    régimen y plan simplificado/SCVS completo). El usuario queda como contador.
- **Verificación (sobre build de producción con `next start -p 3055`):**
  - e2e Fase 1 (`fase1-e2e.mjs`, log `fase1-e2e.log`): **67 comprobaciones ✓,
    `✅ TODO OK`, 0 errores de consola** (parámetros: validación, guardado y
    persistencia; 404 del cliente; usuarios: listado, alta de usuario nuevo con
    login real, vinculación de usuario existente sin tocar su clave, validaciones,
    cambio de rol, desactivar/reactivar acceso, quitar miembro; empresas: alta
    con plan simplificado y SCVS completo, RUC duplicado, sin botón para
    cliente).
  - Regresiones tras reset + seed: plan simplificado **32 ✓**, R4 **116 ✓**,
    R2 **109 ✓**, núcleo contable **135 ✓** (todas `✅ TODO OK`, 0 errores de
    consola).
  - `npx tsc --noEmit`, `npm run lint` y `npm run build` OK.
- **Estado limpio final tras reset + seed:** igual que la sesión 7 (empresas 3
  y 4 con plan simplificado de 81 cuentas, 13 parámetros, 9 tipos de retención
  y 10 comprobantes SRI demo; 309 ventas, 254 compras, 96 gastos; sin asientos
  ni centros de costo), ahora con `obligadoContabilidad` y `agenteRetencion`
  activos y correos demo sin tildes.

## Comandos útiles

```bash
# Ver logs del servidor dev
tail -f /private/var/folders/b5/_9x4xd756gd81q86gfthl9_r0000gn/T/opencode/dev3055.log

# Detener / arrancar la base
docker stop contable-db
docker start contable-db

# Consola SQL
docker exec -it contable-db psql -U contable -d contable

# Re-sembrar datos demo (borra y recrea los datos de demo)
npm run db:seed

# Provisionar plan de cuentas SCVS + cuentas por defecto en empresas existentes
npm run db:plan-cuentas

# Provisionar solo los tipos de retención base (SRI) en empresas existentes
npm run db:retenciones

# Explorador visual de la base
npm run db:studio

# Build de producción
npm run build
```

## Cuentas y datos demo

| Rol | Correo | Clave | Empresas |
|---|---|---|---|
| Contadora | `contadora@demo.ec` | `demo1234` | COMERCIAL ANDINA DEMO S.A. (id 3), SERVICIOS PACÍFICO CÍA. LTDA. (id 4) |
| Cliente | `cliente@demo.ec` | `demo1234` | COMERCIAL ANDINA DEMO S.A. (id 3), solo lectura |

También existe el botón **«Entrar al modo demo»** en `/login`.
