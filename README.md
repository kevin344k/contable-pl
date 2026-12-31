# Contable — sistema contable para contadores del Ecuador

Clon funcional (fase 1) de la estructura de **Contafácil**: multiempresa, con
roles **contador** (administra) y **cliente** (solo lectura de su empresa),
dashboard con KPIs y vencimientos del SRI, módulos de Ventas, Compras, Gastos,
Clientes y Proveedores funcionando de punta a punta, el **Plan de cuentas**
basado en el catálogo oficial completo de la Superintendencia de Compañías
(SCVS) con cuentas por defecto configurables, el **núcleo contable** (centros
de costo, libro diario/mayor, generador de diarios, asiento manual y ventana
«Ver» con el comprobante y su asiento), los **porcentajes de retención**
configurables con cálculo automático en Ventas/Compras y reportes de
retenciones que cuadran con los valores guardados, y la **bandeja de
Comprobantes SRI** con importación XML/CSV/TXT y flujo Recibido → Procesado →
Contabilizado.

> **Marca propia**: la estructura de menú y flujos se inspiran en Contafácil,
> pero la identidad visual, el código y la marca son propios. Para renombrar
> "Contable" busca y reemplaza el texto en `components/app-shell.tsx`,
> `components/login-form.tsx`, `app/layout.tsx` y `app/login/page.tsx`.

> **Documentación del proyecto**: ver [`docs/README.md`](docs/README.md) —
> catálogo de módulos ([`docs/modulos.md`](docs/modulos.md)), entorno local
> ([`docs/entorno-local.md`](docs/entorno-local.md)), roadmap
> ([`docs/roadmap.md`](docs/roadmap.md)), requerimientos del cliente
> ([`docs/requerimientos-cliente.md`](docs/requerimientos-cliente.md)),
> pendientes para preguntar a la contadora
> ([`docs/pendientes-contadora.md`](docs/pendientes-contadora.md)) y
> bitácora de avances ([`docs/bitacora.md`](docs/bitacora.md)).

---

## Stack

| Capa | Tecnología |
|---|---|
| Framework | Next.js 16 (App Router, Server Actions) + React 19 + TypeScript |
| Estilos | Tailwind CSS 4 + componentes propios estilo shadcn/ui |
| Base de datos | PostgreSQL 16 + Prisma ORM 6 |
| Auth | Sesión JWT (`jose`) en cookie `httpOnly` + `bcryptjs` |
| Iconos | lucide-react |
| Deploy | Docker Compose + Caddy (HTTPS automático) + backups `pg_dump` |

---

## Estado actual

### Funcionando (fase 1)

- **Login** con correo/clave + botón de modo demo y enlace **Crear cuenta**
  (`/registro`), logout y sesión de 7 días.
- **Registro de cuenta propia** (`/registro`): crea tu usuario y contraseña
  (bcrypt, mínimo 8 caracteres), inicia sesión y aterriza en `/empresas` con
  la cuenta **vacía** (sin empresas ni movimientos demo) para crear tu primera
  empresa; desde `/empresas` puedes agregar más empresas cuando quieras. Los
  datos demo se mantienen aparte en sus propias cuentas.
- **Multiempresa / multi-tenant**: cada usuario tiene membresías por empresa con
  rol `CONTADOR` o `CLIENTE`. Toda consulta filtra por `empresaId` y cada
  página valida membresía y rol en servidor.
- **Sidebar con el menú completo** (colapsable, responsive, buscador `Ctrl+K`,
  breadcrumb, cambio de tema claro/oscuro, selector de empresa).
- **Dashboard**: ventas y compras del mes (neto, IVA, variación mensual),
  IVA neto (crédito / a pagar), retenciones, gráfico de 12 meses actual vs año
  anterior, vencimiento SRI según 9.º dígito del RUC, pendientes del mes
  anterior (incluidos los **asientos mayorizados** reales) y últimos
  movimientos.
- **Ventas**: listado con filtros (texto/estado), totales, alta con IVA 15%
  automático, tipo de ingreso (bienes/servicios), forma de pago
  (crédito/caja/banco) y **retención de renta e IVA** (tipo configurable,
  cálculo automático `base × %`, monto editable y porcentaje aplicado
  guardado en el documento); contabilizar genera su asiento y volver a
  pendiente o eliminar lo revierte; eliminar. Icono **«Ver»** (R3) con el
  comprobante y su asiento contable.
- **Compras**: igual que Ventas, con proveedor, sustento tributario, forma de
  pago, deducible (si no es deducible, el IVA va al inventario) y retención
  de renta e IVA con tipo, porcentaje y cálculo automático.
- **Gastos** y **Clientes**: listado + alta (solo contador); Clientes
  autocompleta razón social y dirección desde el SRI al ingresar RUC o cédula.
- **Proveedores**: catálogo editable (alta, edición en modal y eliminación con
  guarda si tiene compras) con sección **Datos tributarios** (tipo de
  contribuyente, retención en la fuente y retención de IVA) y sustento
  tributario desplegable de 14 opciones del SRI; **autocompleta desde el SRI**
  razón social, dirección, tipo de contribuyente y ficha informativa al
  ingresar RUC o cédula.
  Los gastos se contabilizan automáticamente (cuenta SCVS por categoría) y
  tienen ventana «Ver».
- **Plan de cuentas (R1)**: **plan simplificado por defecto** (81 cuentas
  base derivadas del SCVS, editable: renombrar, desactivar y agregar subcuentas
  propias) con opción de **ampliar al catálogo SCVS completo** (445 cuentas)
  desde la propia página o al crear la empresa con `--plan COMPLETO_SCVS`
  (conserva cuentas propias y cuentas por defecto). Árbol con búsqueda y
  filtros, subcuentas con código sugerido y **cuentas por defecto** (14 usos)
  que consume el generador de asientos. Solo contador.
- **Centros de costo**: CRUD (código único por empresa, activar/desactivar,
  eliminar bloqueado si tiene movimientos); se imputan por línea del asiento.
- **Libro diario y libro mayor**: asientos con numeración automática por
  empresa, filtros, detalle con líneas y cuadre, asiento manual con líneas
  dinámicas y anulación de manuales; libro mayor por cuenta con saldo
  acumulado (excluye anulados). Solo contador.
- **Generar diarios**: revisión de configuración (13 cuentas por defecto + 7
  categorías de gasto), pendientes y generación en lote de los asientos de
  ventas, compras y gastos contabilizados. Solo contador.
- **Retenciones (R2)**: catálogo configurable de casilleros de retención
  (casillero, descripción del casillero, impuesto, porcentaje, activo;
  32 casilleros base precargados y editables; crear,
  editar, activar/desactivar y eliminar con guardas). El impuesto queda sin
  definir hasta asignarlo y los casilleros sin porcentaje se muestran como
  «Por definir». Solo contador; el cliente
  recibe 404 en el catálogo. Reportes de retenciones de ventas y compras con
  filtros, resumen por tipo y detalle, también en `informes/retenciones-ventas`
  e `informes/retenciones-compras` (legibles por el cliente).
- **Administración (Fase 1.1–1.2)**:
  - **Parámetros de la empresa** (`parametros-empresa`, solo contador): razón
    social, nombre comercial, régimen, correo/teléfono/dirección/logo y datos
    tributarios (obligado a llevar contabilidad, contribuyente especial, agente
    de retención), con resumen de configuración contable y enlaces.
  - **Usuarios** (`usuarios`, solo contador): listado de miembros de la
    empresa; invitar/crear usuario nuevo (clave bcrypt) o vincular uno
    existente por correo sin alterar su clave ni sus otros accesos; cambiar
    rol (contador/cliente), activar/desactivar el acceso a la empresa y quitar
    la membresía, sin poder cambiarse a sí mismo ni dejar la empresa sin
    contador activo.
  - **Empresas** (`/empresas`): botón **Nueva empresa** para contadores (RUC,
    razón social, nombre comercial, régimen y plantilla de plan de cuentas);
    al ingresar el RUC de 13 dígitos consulta el SRI y autocompleta razón
    social, nombre comercial, régimen y datos tributarios/dirección (panel
    «Datos cargados del SRI» desplegable). Crea la empresa con su plan (81 o
    445 cuentas), 13 cuentas por defecto, 9 tipos de retención y membresía
    CONTADOR en una transacción, y redirige al dashboard. Se pueden crear
    tantas empresas como se necesite; un usuario recién registrado ve el estado
    vacío con «Crear mi primera empresa» (y el modal abierto automáticamente al
    llegar desde `/registro`).
- **Comprobantes SRI (R4)**: bandeja en `comprobantes-sri` (nueva entrada de
  menú; contador y cliente en solo lectura) con tarjetas por fase, pestañas
  Recibidos/Emitidos/Todos, filtros por tipo/estado SRI/fase/texto; importación
  de XML/CSV/TXT del SRI (clasificación recibido/emitido por RUC, deduplicación y
  errores por archivo/fila); flujo **Recibido → Procesado** (identifica/crea
  proveedor o cliente por RUC, crea o vincula Compra/Venta pendiente con
  retenciones R2 y forma de pago/sustento) **→ Revisar y contabilizar**
  (modal para ajustar el borrador: tercero, subtotal, IVA, retenciones, forma
  de pago, sustento/deducible o tipo de ingreso; «Guardar ajustes» o «Guardar
  y contabilizar») **→ Contabilizado** (genera el asiento en la misma
  transacción, queda bloqueado); notas de crédito como compra/venta
  `NOTA_CREDITO` con asiento invertido; anulados bloqueados, volver a
  recibido/reactivar/eliminar; ventana «Ver» con el asiento.
- **Cascarón navegable** de los demás módulos del menú (comprobantes de
  retención como documento, Asiento de cierre, Índices financieros, ATS,
  Nómina, Declaraciones SRI, Firmador PDF, resto de Informes, Soporte), con
  ruta, permisos y página "Módulo en construcción".

### Pendiente (siguientes fases)

- Balances e informes contables, asiento de cierre e índices financieros.
- Comprobantes de retención emitidos/recibidos como documento contable y su
  asiento, ATS XML, formularios 103/104, DIMM, envío/autorización SOAP del SRI
  con certificado `.p12` y publicación/pruebas en el SRI real de la extensión
  de navegador para recibidos (`extension/`; los emitidos ya se descargan por
  rango de fechas desde el servidor).
- Nómina: empleados, roles de pago, IESS, préstamos, anticipos.
- Firmador PDF con certificado `.p12` y web services SOAP del SRI.
- Importación de Excel/CSV, exportación a Excel/PDF, RIDE.
- Portal público pendiente: recuperación de clave, verificación de correo y
  auditoría de cambios (el registro público `/registro` ya está implementado).

---

## Desarrollo local

Requisitos: Node 20+, Docker.

```bash
# 1. Base de datos local (Postgres en el puerto 5433)
docker compose -f docker-compose.dev.yml up -d

# 2. Variables de entorno
cp .env.example .env

# 3. Dependencias, esquema y datos demo
npm install
npm run db:migrate
npm run db:seed

# 4. Servidor de desarrollo
npm run dev
```

Abre http://localhost:3000

### Cuentas demo (creadas por `db:seed`)

| Rol | Correo | Clave |
|---|---|---|
| Contadora (2 empresas) | `contadora@demo.ec` | `demo1234` |
| Cliente (solo lectura) | `cliente@demo.ec` | `demo1234` |

También puedes entrar con el botón **"Entrar al modo demo"**.

### Crear tu cuenta propia (vacía)

En `/registro` (o el enlace **Crear cuenta** del login) creas tu usuario y
contraseña. La cuenta nueva no tiene empresas ni movimientos demo: al entrar se
abre el alta de tu primera empresa y luego puedes agregar más desde
`/empresas`. Los datos demo siguen disponibles aparte con las cuentas demo.

---

## Estructura del proyecto

```
app/
  login/                          Login + server action
  (app)/empresas/                 Selector de empresa + alta de empresa desde UI
  (app)/empresa/[empresa]/        Todo lo que va dentro de una empresa
    layout.tsx                    Valida membresía y monta el AppShell
    dashboard/                    KPIs, serie de 12 meses, vencimiento SRI
    parametros-empresa/           Ficha de la empresa y datos tributarios (Fase 1.1)
    usuarios/                     Gestión de usuarios y roles de la empresa (Fase 1.2)
    ventas/  ventas/crear/        Módulo de ventas
    compras/ compras/crear/       Módulo de compras
    gastos/ clientes/ proveedores/
    contabilidad/cuentas-contables/  Plan de cuentas SCVS + cuentas por defecto
    contabilidad/centros-costos/     Centros de costo
    contabilidad/libros-diarios/     Libro diario, libro mayor y nuevo asiento manual
    contabilidad/generador-diarios/  Generación en lote de asientos pendientes
    contabilidad/retenciones/        Catálogo de tipos de retención + reportes (R2)
    comprobantes-sri/                Bandeja de comprobantes recibidos/emitidos (R4)
    informes/retenciones-ventas/     Reporte de retenciones en ventas (R2)
    informes/retenciones-compras/    Reporte de retenciones en compras (R2)
    [...seccion]/                 Páginas de los módulos aún en cascarón
  actions/                        Server actions (auth, empresa, usuarios, ventas, compras, catálogos, sri, cuentas-contables, centros-costos, asientos, retenciones, comprobantes-sri)
components/
  app-shell.tsx                   Sidebar + header + buscador + tema
  ui/                             Button, Card, Input, Table, Badge…
  parametros-empresa.tsx          Formulario de parámetros de la empresa (Fase 1.1)
  usuarios-empresa.tsx            Listado/invitación/roles de usuarios (Fase 1.2)
  nueva-empresa.tsx               Modal de alta de empresa en /empresas
  plan-cuentas.tsx                Árbol del plan de cuentas y pestaña de cuentas por defecto
  plantilla-cuentas.tsx           Tarjeta de plantilla (simplificado / SCVS completo) y ampliación
  centros-costo.tsx               CRUD de centros de costo
  libro-diario.tsx                Libro diario/mayor y modal de detalle/anulación
  form-asiento-manual.tsx         Formulario de asiento manual (líneas dinámicas)
  generador-diarios.tsx           Configuración y generación de diarios
  ver-documento.tsx               Ventana «Ver» (comprobante + asiento) — R3
  proveedores.tsx                 Catálogo editable de proveedores + datos tributarios
  consulta-sri.tsx                Hook/panel de consulta y autocompletado desde el SRI
  tipos-retencion.tsx             CRUD del catálogo de tipos de retención (R2)
  reporte-retenciones.tsx         Reporte de retenciones ventas/compras (R2)
  importar-comprobantes-sri.tsx   Carga de XML/CSV/TXT del SRI (R4)
  acciones-comprobante-sri.tsx    Modal Procesar y acciones de la bandeja SRI (R4)
  form-venta.tsx / form-compra.tsx
lib/
  auth.ts                         Sesión, login, requireEmpresa (aislamiento)
  dashboard.ts                    Agregaciones de KPIs y series
  sri.ts                          Vencimientos SRI por 9.º dígito del RUC
  catalogo-scvs.ts                Catálogo oficial SCVS extraído del PDF (445 cuentas)
  plan-simplificado.ts            Plantilla simplificada editable (81 cuentas base)
  cuentas.ts                      Tipos, usos y cuentas por defecto (14 usos)
  catalogo-cuentas.ts             Provisión idempotente del plan por empresa
  retenciones.ts                  Tipos base SRI, cálculo base × % y formato de porcentajes (R2)
  catalogo-retenciones.ts         Provisión de tipos de retención y validación de tipo vigente (R2)
  datos-tributarios.ts            Sustento tributario SRI (14 opciones) y tipos de contribuyente
  sri-consulta.ts                 Consulta server-side de la ficha pública del contribuyente (RUC/cédula)
  comprobantes-sri.ts             Tipos, estados SRI, fases y destino contable de comprobantes (R4)
  sri-xml.ts                      Parser de XML/CSV/TXT de comprobantes electrónicos del SRI (R4)
  comprobantes-sri-pdf.ts         Generador del RIDE/PDF para comprobantes SRI importados (R4)
  reglas-contables.ts             Labels contables, categorías de gasto y formato de número de asiento
  contabilidad/generador.ts       Generador de asientos (reglas, validaciones, lote, pendientes)
  documentos.ts                   View-models de solo lectura para la ventana «Ver»
  menu.ts                         Menú y permisos por rol
  prisma.ts / format.ts / tiempo.ts
prisma/
  schema.prisma                   Modelo de datos
  seed.ts                         Datos demo deterministas (plan de cuentas; sin asientos)
  provisionar-plan-cuentas.ts     Backfill idempotente del plan (npm run db:plan-cuentas)
  provisionar-retenciones.ts      Backfill idempotente de tipos de retención (npm run db:retenciones)
  crear-usuario.ts                Alta de usuarios/empresas en producción (plan SIMPLIFICADO/COMPLETO_SCVS + retenciones)
proxy.ts                          Redirección optimista a /login (Next 16)
Dockerfile / docker-compose.yml / Caddyfile / deploy.sh
```

### Modelo de datos (Prisma)

`Empresa` (con `planCuentas` y flags tributarios) · `Usuario` · `Membresia`
(rol y `activo` por empresa) · `Cliente` · `Proveedor`
· `Venta` · `Compra` · `Gasto` · `CuentaContable` (plan SCVS por empresa) ·
`ParametroCuenta` (cuentas por defecto, único por empresa + uso) ·
`TipoRetencion` (catálogo de porcentajes de retención; `Venta`/`Compra`
guardan tipo y porcentaje aplicado) · `ComprobanteSri` (bandeja de comprobantes
recibidos/emitidos con estado SRI, fase y vínculo opcional a `Venta`/`Compra`) ·
`CentroCosto` · `Asiento` · `AsientoDetalle`. Cada tabla de negocio tiene
`empresaId` con índice y se consulta siempre con ese filtro.

### Agregar un módulo nuevo (patrón)

1. Modelo en `prisma/schema.prisma` + `npm run db:migrate`.
2. Server actions en `app/actions/<modulo>.ts` con Zod y `requireEmpresa`.
3. Página en `app/(app)/empresa/[empresa]/<slug>/page.tsx` (el layout ya
   protege la ruta).
4. Quitar el placeholder: al existir la ruta real, deja de aplicar el
   catch-all `[...seccion]`.

---

## Despliegue en un VPS (producción)

Recomendado: **Ubuntu 24.04, 2 vCPU / 4 GB RAM / 80 GB SSD**, región **Miami**
(Vultr, DigitalOcean, Hetzner US) para ~60–80 ms de latencia a Ecuador.
Costo típico: US$6–12/mes + dominio.

### 1. DNS

Crea un registro `A` de tu subdominio (ej. `contable.tudominio.com`) apuntando
a la IP del VPS.

### 2. Preparar el servidor (una sola vez, por SSH)

```bash
# En tu máquina
ssh root@IP_DEL_VPS

# En el VPS
adduser deploy && usermod -aG sudo deploy
# copia tu llave pública a /home/deploy/.ssh/authorized_keys
# edita /etc/ssh/sshd_config: PasswordAuthentication no, PermitRootLogin no
# y reinicia ssh

ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw enable

curl -fsSL https://get.docker.com | sh
usermod -aG docker deploy
exit
```

### 3. Subir el proyecto y configurar

```bash
ssh deploy@IP_DEL_VPS
sudo mkdir -p /opt/contable && sudo chown deploy:deploy /opt/contable

# Opción A: git clone (recomendado)
git clone <tu-repo> /opt/contable && cd /opt/contable
# Opción B: rsync desde tu máquina (excluyendo node_modules, .next, .env)

cp .env.production.example .env
openssl rand -base64 32   # úsalo como AUTH_SECRET
openssl rand -base64 24   # úsalo como POSTGRES_PASSWORD
nano .env                 # DOMINIO, CORREO_SSL, claves
```

### 4. Levantar

```bash
cd /opt/contable
./deploy.sh
```

Esto construye las imágenes, aplica migraciones (`prisma migrate deploy`),
levanta Postgres, la app, Caddy (que pide el certificado HTTPS solo) y el
backup diario. Comprueba:

```bash
docker compose ps
docker compose logs -f app
curl -I https://contable.tudominio.com
```

### 5. Crear los usuarios reales

Los datos demo **no** se siembran en producción. Crea la contadora y su
empresa:

```bash
docker compose run --rm migrate npx tsx prisma/crear-usuario.ts \
  --nombres "Nombre Apellido" --identificacion "0990000002" \
  --correo "contadora@despacho.ec" --clave "UnaClaveSegura123" \
  --empresa "MI EMPRESA S.A." --ruc "0990000000001" --rol CONTADOR
```

La empresa nueva usa por defecto el **plan simplificado** (editable y
ampliable al SCVS completo desde Contabilidad → Plan de cuentas). Si se quiere
desde el inicio el catálogo SCVS completo, agregar `--plan COMPLETO_SCVS`.

Y para dar acceso de solo lectura a un cliente de esa empresa:

```bash
docker compose run --rm migrate npx tsx prisma/crear-usuario.ts \
  --nombres "Cliente" --identificacion "0990000003" \
  --correo "cliente@suempresa.ec" --clave "OtraClaveSegura123" \
  --empresa "MI EMPRESA S.A." --ruc "0990000000001" --rol CLIENTE
```

### 6. Actualizaciones

```bash
cd /opt/contable
git pull
./deploy.sh
```

### Backups y restauración

El servicio `backup` ejecuta `pg_dump` cada 24 h en `./backups` y conserva 14
días. Para copia fuera del VPS, añade un cron con `rclone` (Backblaze B2 / S3)
que suba `./backups`.

Restaurar un respaldo:

```bash
docker compose stop app
docker compose exec -T db pg_restore -U contable -d contable --clean --if-exists < backups/ARCHIVO.dump
docker compose start app
```

### Seguridad incluida

- Solo puertos 80/443 públicos; Postgres y la app viven en la red interna de
  Docker sin puerto expuesto.
- HTTPS automático con Caddy.
- Imagen de producción sin código fuente ni devDependencies, usuario no-root.
- Cabeceras `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`.
- Sesión en cookie `httpOnly`, `secure` en producción, `sameSite=lax`.
- `AUTH_SECRET` obligatorio: sin él la app no arranca.

### Endurecimiento recomendado después

- `fail2ban` para SSH, actualizaciones automáticas (`unattended-upgrades`).
- Copia de `.env` y `backups/` cifradas fuera del servidor.
- Monitorizar con Uptime Kuma / Better Stack y alertas de disco.

---

## Compartir el VPS con otro proyecto existente

Si el VPS ya tiene otra app publicada en 80/443 con Caddy (por ejemplo, el
proyecto `tienda` en la red `tienda_default`), usa `docker-compose.compartido.yml`:
no levanta otro Caddy, no publica puertos y se conecta a la red del proxy actual
con sus propios contenedores (`contable-db`, `contable-app`, `contable-backup`)
y límites de memoria para VPS de 2 GB.

1. `.env` en `/opt/contable`:

```env
DOMINIO=contable.TU_IP.sslip.io          # o tu subdominio real
RED_COMPARTIDA=tienda_default            # red Docker del Caddy existente
POSTGRES_USER=contable
POSTGRES_DB=contable
POSTGRES_PASSWORD=<openssl rand -hex 24>
AUTH_SECRET=<openssl rand -hex 32>
```

2. Agrega un bloque al Caddyfile del proyecto que ya tiene 80/443 (respalda el
   archivo antes) y recarga Caddy sin cortar el otro sitio:

```caddyfile
contable.TU_IP.sslip.io {
	encode zstd gzip
	reverse_proxy contable-app:3000
	header {
		-Server
		X-Content-Type-Options nosniff
		X-Frame-Options SAMEORIGIN
		Referrer-Policy strict-origin-when-cross-origin
	}
}
```

```bash
docker exec <caddy-existente> caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
docker exec <caddy-existente> caddy reload   --config /etc/caddy/Caddyfile --adapter caddyfile
```

3. Levanta Contable:

```bash
cd /opt/contable
./deploy-compartido.sh
```

Mientras no haya dominio propio, `contable.TU_IP.sslip.io` resuelve a la IP
y Caddy obtiene el certificado HTTPS automáticamente. Para crear usuarios
reales en este modo:

```bash
docker compose -f docker-compose.compartido.yml run --rm contable-migrate \
  npx tsx prisma/crear-usuario.ts --nombres "..." --identificacion "..." \
  --correo "..." --clave "..." --empresa "..." --ruc "..." --rol CONTADOR
```

---

## Scripts útiles

| Comando | Qué hace |
|---|---|
| `npm run dev` | Desarrollo en http://localhost:3000 |
| `npm run build` | Build de producción |
| `npm run db:migrate` | Migraciones en desarrollo |
| `npm run db:seed` | Resiembra los datos demo (incluye la plantilla simplificada de 81 cuentas base, 13 cuentas por defecto, 32 casilleros de retención base y 10 comprobantes SRI demo por empresa) |
| `npm run db:plan-cuentas` | Completa el plan de cuentas SCVS, las cuentas por defecto y los casilleros de retención base en empresas existentes (idempotente) |
| `npm run db:retenciones` | Completa solo los casilleros de retención base en empresas existentes (idempotente) |
| `npm run db:studio` | Explorador visual de la base |
| `./deploy.sh` | Despliegue/actualización en el VPS |

---

## Notas

- **Zona horaria**: la app calcula el mes contable con `America/Guayaquil`
  (`lib/tiempo.ts`), independiente de la zona del servidor.
- **IVA**: 15 % por defecto en formularios (editable). Las reglas finas
  (RIMPE, bienes 0 %, canasta básica) se añaden en la fase contable.
- **Vencimiento SRI**: mes siguiente al declarado según el 9.º dígito del RUC
  (1-2→10, 3-4→12, 5-6→14, 7-8→16, 9-0→18).
- **Prisma 6**: se fijó esta versión a propósito (Prisma 7 cambia el formato de
  configuración a `prisma.config.ts` + adapter).
