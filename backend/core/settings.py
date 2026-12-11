import os
import re
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent

DEBUG = os.getenv("DEBUG", "True") == "True"
SECRET_KEY = os.getenv("SECRET_KEY") or ("dev-secret-key-so-para-desenvolvimento" if DEBUG else "")
if not SECRET_KEY:
    raise RuntimeError("Defina SECRET_KEY no .env (o setup.sh gera uma automaticamente).")
ALLOWED_HOSTS = [h.strip() for h in os.getenv("ALLOWED_HOSTS", "*").split(",") if h.strip()]

# Domínio raiz: restauradosnacruz.com, store.restauradosnacruz.com, galeria.restauradosnacruz.com
# A API fica em api.restauradosnacruz.com e aceita chamadas dos três subdomínios.
DOMINIO_RAIZ = os.getenv("DOMINIO_RAIZ", "restauradosnacruz.com")
_DOMINIO_RE = re.escape(DOMINIO_RAIZ)
CORS_ALLOWED_ORIGIN_REGEXES = [
    rf"^https://([a-z0-9-]+\.)?{_DOMINIO_RE}$",
    r"^http://([a-z0-9-]+\.)?localhost(:\d+)?$",
]
# qualquer subdomínio do domínio raiz (store., galeria., painel., formacoes., …)
ALLOWED_HOSTS += [DOMINIO_RAIZ, f".{DOMINIO_RAIZ}"]
CSRF_TRUSTED_ORIGINS = [f"https://{DOMINIO_RAIZ}", f"https://*.{DOMINIO_RAIZ}"]

# Loja: pedidos são fechados pelo WhatsApp da comunidade (só números, com DDI e DDD)
WHATSAPP_LOJA = os.getenv("WHATSAPP_LOJA", "5500000000000")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "galeria",
    "loja",
    "painel",
    "formacoes",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "core.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "core.wsgi.application"

# --------------------------------------------------------------------
# Banco de dados: Postgres quando DB_HOST estiver definido (servidor/Docker);
# sem ele, SQLite local (desenvolvimento).
# --------------------------------------------------------------------
if os.getenv("DB_HOST"):
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.getenv("DB_NAME", "restaurados"),
            "USER": os.getenv("DB_USER", "restaurados"),
            "PASSWORD": os.getenv("DB_PASSWORD", ""),
            "HOST": os.getenv("DB_HOST"),
            "PORT": os.getenv("DB_PORT", "5432"),
            "CONN_MAX_AGE": 60,
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

# Atrás de proxy (Caddy): confia no protocolo/host repassados, para links de foto saírem em https
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
USE_X_FORWARDED_HOST = True
if not DEBUG:
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": os.getenv("LOG_LEVEL", "INFO")},
}

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "pt-br"
TIME_ZONE = "America/Sao_Paulo"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = Path(os.getenv("STATIC_ROOT", BASE_DIR / "staticfiles"))

MEDIA_URL = "/media/"
MEDIA_ROOT = Path(os.getenv("MEDIA_ROOT", BASE_DIR / "media"))

# Vídeos e materiais das formações: fora do /media público, só por link assinado
PRIVATE_ROOT = Path(os.getenv("PRIVATE_ROOT", BASE_DIR / "privado"))
# Em produção o Caddy entrega os arquivos privados (X-Accel-Redirect); no desenvolvimento, o Django
ARQUIVOS_VIA_PROXY = os.getenv("ARQUIVOS_VIA_PROXY", "False") == "True"
# Senha inicial de quem a equipe cadastra (fica só no .env). Vazio = uma senha aleatória por pessoa.
# Em qualquer caso o membro é obrigado a criar a própria senha no primeiro acesso.
SENHA_PADRAO_MEMBROS = os.getenv("SENHA_PADRAO_MEMBROS", "").strip()

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Uploads maiores (fotos de evento / selfies / zips em lote)
DATA_UPLOAD_MAX_MEMORY_SIZE = 20 * 1024 * 1024
# arquivos acima de 10 MB (vídeos!) vão direto para disco temporário em vez da memória
FILE_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024
FILE_UPLOAD_TEMP_DIR = os.getenv("FILE_UPLOAD_TEMP_DIR") or None
