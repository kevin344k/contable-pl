#!/usr/bin/env bash
# Despliegue / actualización en un VPS que ya usa 80/443 con otro proyecto.
# Requiere: archivo .env, red Docker del proxy existente (por defecto tienda_default)
# y un bloque en el Caddyfile existente apuntando a `contable-app:3000`.
set -euo pipefail

cd "$(dirname "$0")"

if ! command -v docker >/dev/null 2>&1; then
  echo "❌ Docker no está instalado."
  exit 1
fi

if [ ! -f .env ]; then
  echo "❌ Falta .env. Crea uno a partir de .env.production.example y define"
  echo "   POSTGRES_PASSWORD, AUTH_SECRET y RED_COMPARTIDA (por defecto tienda_default)."
  exit 1
fi

set -a
# shellcheck disable=SC1091
source .env
set +a

RED="${RED_COMPARTIDA:-tienda_default}"
if ! docker network inspect "$RED" >/dev/null 2>&1; then
  echo "❌ No existe la red Docker '$RED'. Ajusta RED_COMPARTIDA en .env."
  exit 1
fi

echo "▶ Construyendo imágenes y levantando contable (red: $RED)…"
docker compose -f docker-compose.compartido.yml up -d --build

echo "▶ Esperando a que la app responda…"
for _ in $(seq 1 30); do
  if docker compose -f docker-compose.compartido.yml exec -T contable-app \
    node -e "fetch('http://127.0.0.1:3000/login').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

docker compose -f docker-compose.compartido.yml ps
echo
echo "✅ Listo. Logs: docker compose -f docker-compose.compartido.yml logs -f contable-app"
