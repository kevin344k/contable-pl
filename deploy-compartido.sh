#!/usr/bin/env bash
# Despliegue azul/verde sin detener la app en un VPS que ya usa 80/443 con otro
# proyecto (Caddy en la red tienda_default).
#
# Flujo:
#   1. Corre migraciones mientras el contenedor activo sigue sirviendo.
#   2. Construye la nueva imagen del color inactivo (blue/green) y lo arranca.
#   3. Espera a que el nuevo color responda sano con el nuevo APP_BUILD.
#   4. Recarga `contable-proxy` (Caddy interno) apuntando al nuevo color.
#   5. Solo entonces retira el color anterior. Si algo falla, revierte el proxy.
#
# La primera vez migra el contenedor antiguo `contable-app` detrás de
# `contable-proxy` y actualiza /opt/tienda/Caddyfile (con respaldo) sin cortar
# el servicio.
set -euo pipefail

cd "$(dirname "$0")"

if ! command -v docker >/dev/null 2>&1; then
  echo "❌ Docker no está instalado."
  exit 1
fi

if [ ! -f .env ]; then
  echo "❌ Falta .env. Crea uno a partir de .env.example y define"
  echo "   POSTGRES_PASSWORD, AUTH_SECRET y RED_COMPARTIDA (por defecto tienda_default)."
  exit 1
fi

set -a
# shellcheck disable=SC1091
source .env
set +a

COMPOSE=(docker compose -f docker-compose.compartido.yml)
RED="${RED_COMPARTIDA:-tienda_default}"
STATE_FILE=".active-color"
PROXY_CONF="proxy/Caddyfile"
FRONT_CADDYFILE="${FRONT_CADDYFILE:-/opt/tienda/Caddyfile}"
FRONT_CADDY_CONTAINER="${FRONT_CADDY_CONTAINER:-tienda-caddy-1}"
LEGACY_APP_CONTAINER="${LEGACY_APP_CONTAINER:-contable-contable-app-1}"

if ! docker network inspect "$RED" >/dev/null 2>&1; then
  echo "❌ No existe la red Docker '$RED'. Ajusta RED_COMPARTIDA en .env."
  exit 1
fi

mkdir -p proxy

# Versión visible (package.json) + build único para detectar actualizaciones.
VERSION="$(grep -m1 '"version"' package.json | sed -E 's/.*"version"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/' || true)"
VERSION="${VERSION:-1.0.0}"
BUILD="${VERSION}-$(date -u +%Y%m%d%H%M%S)"
export APP_VERSION="$VERSION"
export APP_BUILD="$BUILD"

proxy_cid() {
  "${COMPOSE[@]}" ps -q contable-proxy 2>/dev/null | head -1
}

service_cid() {
  local service="$1"
  "${COMPOSE[@]}" --profile blue --profile green ps -q "$service" 2>/dev/null | head -1
}

write_proxy_config() {
  local upstream="$1"
  cat > "${PROXY_CONF}.tmp" <<EOF
{
	admin localhost:2019
	auto_https off
}
:3000 {
	encode zstd gzip
	reverse_proxy ${upstream}
}
EOF
  mv "${PROXY_CONF}.tmp" "$PROXY_CONF"
}

reload_proxy() {
  local cid
  cid="$(proxy_cid)"
  if [ -z "$cid" ]; then
    echo "❌ No se encontró el contenedor contable-proxy."
    return 1
  fi
  docker exec "$cid" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
}

# El Caddyfile del proyecto vecino suele estar montado como archivo individual:
# si se reemplaza el inodo en el host (sed -i), el contenedor sigue viendo el
# archivo antiguo hasta reiniciarse. Escribimos el contenido dentro del
# contenedor para conservar el inodo montado y que `caddy reload` lo lea.
sync_front_caddyfile() {
  docker exec -i "$FRONT_CADDY_CONTAINER" sh -c 'cat > /etc/caddy/Caddyfile' < "$FRONT_CADDYFILE"
}

reload_front_caddy() {
  docker exec "$FRONT_CADDY_CONTAINER" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
}

check_public_build() {
  local expected="$1"
  [ -n "${DOMINIO:-}" ] || return 0
  command -v curl >/dev/null 2>&1 || return 0
  curl -fsS --max-time 10 "https://${DOMINIO}/api/version" 2>/dev/null | grep -q "\"build\":\"${expected}\""
}

check_proxy_login() {
  local node_cid="$1"
  docker exec "$node_cid" node -e \
    "fetch('http://contable-proxy:3000/login').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" \
    >/dev/null 2>&1
}

check_proxy_build() {
  local node_cid="$1"
  local expected="$2"
  docker exec "$node_cid" node -e \
    "fetch('http://contable-proxy:3000/api/version',{cache:'no-store'}).then(r=>r.json()).then(d=>process.exit(d.build==='${expected}'?0:1)).catch(()=>process.exit(1))" \
    >/dev/null 2>&1
}

wait_for() {
  local descripcion="$1"
  shift
  for _ in $(seq 1 60); do
    if "$@" >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  echo "❌ Tiempo de espera agotado: ${descripcion}"
  return 1
}

echo "▶ Versión a desplegar: v${VERSION} (${BUILD})"

# 1. Base de datos y migraciones (el contenedor activo sigue sirviendo).
echo "▶ Asegurando base de datos y aplicando migraciones…"
"${COMPOSE[@]}" up -d --no-deps contable-db
"${COMPOSE[@]}" build contable-migrate
"${COMPOSE[@]}" run --rm --no-deps contable-migrate

# 2. Determinar color activo y manejar migración inicial desde contable-app.
LEGACY_CID=""
if [ ! -f "$STATE_FILE" ] && [ -n "$(docker ps -q -f "name=^/${LEGACY_APP_CONTAINER}$" 2>/dev/null || true)" ]; then
  LEGACY_CID="$(docker ps -q -f "name=^/${LEGACY_APP_CONTAINER}$")"
fi

if [ -f "$STATE_FILE" ]; then
  ACTIVE="$(tr -d '[:space:]' < "$STATE_FILE")"
  if [ "$ACTIVE" = "blue" ]; then
    OLD="blue"
    TARGET="green"
  else
    OLD="green"
    TARGET="blue"
  fi
elif [ -n "$LEGACY_CID" ]; then
  OLD="legacy"
  TARGET="blue"
else
  OLD=""
  TARGET="blue"
fi

echo "▶ Contenedor anterior: ${OLD:-ninguno} · nuevo: ${TARGET}"

# 3. Asegurar proxy interno y apuntar el Caddy del VPS al proxy (solo 1.ª vez).
if [ "$OLD" = "legacy" ]; then
  echo "▶ Migrando contenedor actual detrás de contable-proxy…"
  write_proxy_config "${LEGACY_APP_CONTAINER}:3000"
  "${COMPOSE[@]}" up -d --no-deps contable-proxy
  if ! wait_for "proxy interno hacia la app anterior" check_proxy_login "$LEGACY_CID"; then
    exit 1
  fi
  if [ -f "$FRONT_CADDYFILE" ] && grep -q 'contable-app:3000' "$FRONT_CADDYFILE"; then
    BACKUP="${FRONT_CADDYFILE}.bak.$(date +%Y%m%d%H%M%S)"
    cp "$FRONT_CADDYFILE" "$BACKUP"
    sed -i 's/contable-app:3000/contable-proxy:3000/g' "$FRONT_CADDYFILE"
    sync_front_caddyfile
    if reload_front_caddy \
      && wait_for "Caddy del VPS a través del proxy" check_proxy_login "$LEGACY_CID"; then
      echo "  Caddy del VPS ahora apunta a contable-proxy:3000 (respaldo: $BACKUP)"
    else
      cp "$BACKUP" "$FRONT_CADDYFILE"
      sync_front_caddyfile || true
      reload_front_caddy || true
      echo "❌ No se pudo cambiar el Caddy del VPS al proxy; se restauró el Caddyfile."
      exit 1
    fi
  fi
else
  if [ -z "$(proxy_cid)" ]; then
    echo "▶ Iniciando proxy interno contable-proxy…"
    write_proxy_config "contable-app-${TARGET}:3000"
    "${COMPOSE[@]}" up -d --no-deps contable-proxy
  fi
fi

# 4. Construir y levantar el color nuevo mientras el anterior sigue sirviendo.
echo "▶ Construyendo imagen de contable-app-${TARGET}…"
"${COMPOSE[@]}" --profile "$TARGET" build "contable-app-${TARGET}"

echo "▶ Levantando contable-app-${TARGET}…"
"${COMPOSE[@]}" --profile "$TARGET" up -d --no-deps "contable-app-${TARGET}"

TARGET_CID="$(service_cid "contable-app-${TARGET}")"
if [ -z "$TARGET_CID" ]; then
  echo "❌ No se pudo obtener el contenedor nuevo."
  exit 1
fi

check_target_ready() {
  docker exec "$TARGET_CID" node -e \
    "fetch('http://127.0.0.1:3000/api/version').then(r=>r.json()).then(d=>process.exit(d.build==='${BUILD}'?0:1)).catch(()=>process.exit(1))"
}

if ! wait_for "contenedor nuevo sano con build ${BUILD}" check_target_ready; then
  echo "❌ El contenedor nuevo no respondió con el build esperado. Se retira."
  docker rm -f "$TARGET_CID" >/dev/null 2>&1 || true
  exit 1
fi

# 5. Cambiar el proxy al color nuevo; si falla, volver al anterior.
echo "▶ Cambiando tráfico a contable-app-${TARGET}…"
write_proxy_config "contable-app-${TARGET}:3000"
reload_proxy

if ! wait_for "proxy sirviendo el nuevo build" check_proxy_build "$TARGET_CID" "$BUILD" \
  || ! wait_for "dominio público sirviendo el nuevo build" check_public_build "$BUILD"; then
  echo "❌ El proxy no respondió con el nuevo build; se revierte al contenedor anterior."
  if [ "$OLD" = "legacy" ]; then
    write_proxy_config "${LEGACY_APP_CONTAINER}:3000"
  elif [ -n "$OLD" ]; then
    write_proxy_config "contable-app-${OLD}:3000"
  fi
  reload_proxy || true
  docker rm -f "$TARGET_CID" >/dev/null 2>&1 || true
  exit 1
fi

# 6. Retirar el contenedor anterior y guardar estado/versión.
if [ "$OLD" = "legacy" ]; then
  echo "▶ Retirando contenedor anterior (${LEGACY_APP_CONTAINER})…"
  docker rm -f "$LEGACY_APP_CONTAINER" >/dev/null 2>&1 || true
elif [ -n "$OLD" ]; then
  OLD_CID="$(service_cid "contable-app-${OLD}")"
  if [ -n "$OLD_CID" ]; then
    echo "▶ Retirando contenedor anterior (contable-app-${OLD})…"
    docker rm -f "$OLD_CID" >/dev/null 2>&1 || true
  fi
fi

printf '%s' "$TARGET" > "$STATE_FILE"

upsert_env() {
  local clave="$1"
  local valor="$2"
  if grep -q "^${clave}=" .env; then
    sed -i "s|^${clave}=.*|${clave}=${valor}|" .env
  else
    printf '\n%s=%s\n' "$clave" "$valor" >> .env
  fi
}
upsert_env APP_VERSION "$VERSION"
upsert_env APP_BUILD "$BUILD"

echo "✅ Desplegado sin downtime: v${VERSION} (${BUILD}) en contable-app-${TARGET}."
echo "   Proxy: contable-proxy:3000 → contable-app-${TARGET}:3000"
"${COMPOSE[@]}" ps
