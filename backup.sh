#!/usr/bin/env bash
# Backup do banco (pedidos, produtos, eventos, usuários, formações), das fotos e dos
# vídeos/materiais das formações. Gera backups/AAAA-MM-DD_HHMM/ e mantém os 7 últimos.
# Os vídeos podem ocupar muito espaço: SEM_VIDEOS=1 ./backup.sh pula a pasta privado.
# Para rodar todo dia às 3h:  (crontab -l; echo "0 3 * * * $(pwd)/backup.sh >/dev/null 2>&1") | crontab -
set -euo pipefail
cd "$(dirname "$0")"
set -a; . ./.env; set +a
DEST="backups/$(date +%F_%H%M)"; mkdir -p "$DEST"
docker compose exec -T db pg_dump -U "${DB_USER:-restaurados}" "${DB_NAME:-restaurados}" | gzip > "$DEST/banco.sql.gz"
docker compose exec -T api tar czf - -C /data media > "$DEST/media.tar.gz"
if [ -z "${SEM_VIDEOS:-}" ]; then
  # vídeo já é comprimido: tar sem gzip é bem mais rápido e quase do mesmo tamanho
  docker compose exec -T api tar cf - -C /data --exclude=privado/.envios privado > "$DEST/privado.tar"
fi
ls -1dt backups/*/ | tail -n +8 | xargs -r rm -r --
echo "✓ Backup em $DEST ($(du -sh "$DEST" | cut -f1))"
