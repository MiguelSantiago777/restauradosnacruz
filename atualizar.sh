#!/usr/bin/env bash
# Puxa a versão nova do GitHub e reconstrói. Banco, fotos e .env são mantidos.
set -euo pipefail
cd "$(dirname "$0")"
git pull --ff-only
docker compose up -d --build
docker image prune -f >/dev/null
echo "✓ Atualizado. Logs: docker compose logs -f api"
