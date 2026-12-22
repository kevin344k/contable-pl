# Contable — sistema contable para contadores del Ecuador

Clon funcional (fase 1) de la estructura de **Contafácil**: multiempresa, con
roles **contador** (administra) y **cliente** (solo lectura de su empresa),
dashboard con KPIs y vencimientos del SRI, y módulos de Ventas, Compras,
Gastos, Clientes y Proveedores funcionando de punta a punta.

> **Marca propia**: la estructura de menú y flujos se inspiran en Contafácil,
> pero la identidad visual, el código y la marca son propios. Para renombrar
> "Contable" busca y reemplaza el texto en `components/app-shell.tsx`,
> `components/login-form.tsx`, `app/layout.tsx` y `app/login/page.tsx`.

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

- **Login** con correo/clave + botón de modo demo, logout y sesión de 7 días.
- **Multiempresa / multi-tenant**: cada usuario tiene membresías por empresa con
  rol `CONTADOR` o `CLIENTE`. Toda consulta filtra por `empresaId` y cada
  página valida membresía y rol en servidor.
- **Sidebar con el menú completo** (colapsable, responsive, buscador `Ctrl+K`,
  breadcrumb, cambio de tema claro/oscuro, selector de empresa).
- **Dashboard**: ventas y compras del mes (neto, IVA, variación mensual),
  IVA neto (crédito / a pagar), retenciones, gráfico de 12 meses actual vs año
  anterior, vencimiento SRI según 9.º dígito del RUC, pendientes del mes
  anterior y últimos movimientos.
- **Ventas**: listado con filtros (texto/estado), totales, alta con IVA 15%
  automático, contabilizar/volver a pendiente, eliminar.
- **Compras**: igual que Ventas, con proveedor, sustento tributario y
  deducible.
- **Gastos**, **Clientes** y **Proveedores**: listado + alta (solo contador).
- **Cascarón navegable** de los demás módulos del menú (Contabilidad, Nómina,
  Declaraciones SRI, Firmador PDF, Informes, Soporte), con ruta, permisos y
  página "Módulo en construcción".

### Pendiente (siguientes fases)

- Contabilidad real: plan de cuentas, libro diario, asientos, balances.
- Retenciones, ATS XML, formularios 103/104, DIMM, anexo transaccional.
- Nómina: empleados, roles de pago, IESS, préstamos, anticipos.
- Firmador PDF con certificado `.p12` y web services SOAP del SRI.
- Importación de Excel/CSV, exportación a Excel/PDF, RIDE.
- Portal público de registro, recuperación de clave, auditoría de cambios.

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

---

## Estructura del proyecto

```
app/
  login/                          Login + server action
  (app)/empresas/                 Selector de empresa
  (app)/empresa/[empresa]/        Todo lo que va dentro de una empresa
    layout.tsx                    Valida membresía y monta el AppShell
    dashboard/                    KPIs, serie de 12 meses, vencimiento SRI
    ventas/  ventas/crear/        Módulo de ventas
    compras/ compras/crear/       Módulo de compras
    gastos/ clientes/ proveedores/
    [...seccion]/                 Páginas de los módulos aún en cascarón
  actions/                        Server actions (auth, ventas, compras, catálogos)
components/
  app-shell.tsx                   Sidebar + header + buscador + tema
  ui/                             Button, Card, Input, Table, Badge…
  form-venta.tsx / form-compra.tsx
lib/
  auth.ts                         Sesión, login, requireEmpresa (aislamiento)
  dashboard.ts                    Agregaciones de KPIs y series
  sri.ts                          Vencimientos SRI por 9.º dígito del RUC
  menu.ts                         Menú y permisos por rol
  prisma.ts / format.ts / tiempo.ts
prisma/
  schema.prisma                   Modelo de datos
  seed.ts                         Datos demo deterministas
  crear-usuario.ts                Alta de usuarios/empresas en producción
proxy.ts                          Redirección optimista a /login (Next 16)
Dockerfile / docker-compose.yml / Caddyfile / deploy.sh
```

### Modelo de datos (Prisma)

`Empresa` · `Usuario` · `Membresia` (rol por empresa) · `Cliente` · `Proveedor`
· `Venta` · `Compra` · `Gasto`. Cada tabla de negocio tiene `empresaId` con
índice y se consulta siempre con ese filtro.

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
		X-Frame-Options DENY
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
| `npm run db:seed` | Resiembra los datos demo |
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
