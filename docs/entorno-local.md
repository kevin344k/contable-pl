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
# → 2 empresas (con 445 cuentas SCVS + 13 cuentas por defecto cada una),
#   2 usuarios, 309 ventas, 254 compras, 96 gastos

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
    -c 'TRUNCATE "AsientoDetalle", "Asiento", "CentroCosto", "Gasto", "Venta", "Compra", "Cliente", "Proveedor", "Membresia", "ParametroCuenta", "CuentaContable", "Empresa", "Usuario" RESTART IDENTITY CASCADE;' \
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
