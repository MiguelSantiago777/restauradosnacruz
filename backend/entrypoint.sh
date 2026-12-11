#!/bin/sh
# Sobe a API: aplica migrações, junta os estáticos do admin e inicia o gunicorn.
set -e

# pasta temporária dos uploads grandes no mesmo volume dos vídeos (mover = instantâneo)
mkdir -p "${FILE_UPLOAD_TEMP_DIR:-/tmp}"
find "${FILE_UPLOAD_TEMP_DIR:-/tmp}" -maxdepth 1 -type f -mmin +720 -delete 2>/dev/null || true

python manage.py migrate --noinput
python manage.py collectstatic --noinput >/dev/null

# 1 processo com várias threads: o modelo de reconhecimento facial (~500 MB) fica carregado uma vez só
exec gunicorn core.wsgi:application \
  --bind 0.0.0.0:8000 \
  --workers "${GUNICORN_WORKERS:-1}" \
  --threads "${GUNICORN_THREADS:-4}" \
  --timeout "${GUNICORN_TIMEOUT:-300}" \
  --access-logfile - \
  --error-logfile -
