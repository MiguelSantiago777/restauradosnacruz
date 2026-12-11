# API Django + reconhecimento facial (DeepFace precisa de Python 3.9–3.11)
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    DEEPFACE_HOME=/data/deepface \
    MEDIA_ROOT=/data/media \
    PRIVATE_ROOT=/data/privado \
    FILE_UPLOAD_TEMP_DIR=/data/privado/.envios \
    STATIC_ROOT=/data/static \
    TF_CPP_MIN_LOG_LEVEL=2

# libs de sistema que o OpenCV (usado pelo DeepFace/RetinaFace) e o Postgres pedem
RUN apt-get update \
 && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 libpq5 curl \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .
RUN chmod +x /app/entrypoint.sh && mkdir -p /data/media /data/static /data/deepface

EXPOSE 8000
ENTRYPOINT ["/app/entrypoint.sh"]
