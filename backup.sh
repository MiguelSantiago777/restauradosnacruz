#!/usr/bin/env bash
# Backup do banco (pedidos, produtos, eventos, usuários) e das fotos.
# Gera backups/AAAA-MM-DD_HHMM/ com banco.sql.gz e media.tar.gz e mantém os 7 últimos.
# Para rodar todo dia às 3h:  (crontab -l; echo "0 3 * * * $(pwd)/backup.sh >/dev/null 2>&1") | crontab -
set -euo pipefail
cd "$(dirname "$0")"
set -a; . ./.env; set +a
DEST="backups/$(date +%F_%H%M)"; mkdir -p "$DEST"
docker compose exec -T db pg_dump -U "${DB_USER:-restaurados}" "${DB_NAME:-restaurados}" | gzip > "$DEST/banco.sql.gz"
docker compose exec -T api tar czf - -C /data media > "$DEST/media.tar.gz"
ls -1dt backups/*/ | tail -n +8 | xargs -r rm -r --
echo "✓ Backup em $DEST ($(du -sh "$DEST" | cut -f1))"
