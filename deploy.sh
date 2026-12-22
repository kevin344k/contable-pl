#!/usr/bin/env bash
# Despliegue / actualización en el VPS.
# Uso: ./deploy.sh
set -euo pipefail

cd "$(dirname "$0")"

if ! command -v docker >/dev/null 2>&1; then
  echo "❌ Docker no está instalado. Instálalo con: curl -fsSL https://get.docker.com | sh"
  exit 1
fi

if [ ! -f .env ]; then
  echo "❌ Falta el archivo .env. Crea uno a partir de .env.production.example:"
  echo "   cp .env.production.example .env && nano .env"
  exit 1
fi

echo "▶ Construyendo imágenes y levantando servicios…"
docker compose up -d --build --remove-orphans

echo "▶ Esperando a que la app responda…"
for i in $(seq 1 30); do
  if docker compose exec -T app node -e "fetch('http://127.0.0.1:3000/login').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

docker compose ps
echo
echo "✅ Listo. Revisa los logs con: docker compose logs -f app"
