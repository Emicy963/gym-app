"""Definições de produção. Falham no arranque se faltar configuração obrigatória."""

import os
from pathlib import Path

import dj_database_url
from botocore.config import Config

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]
DEBUG = False
ALLOWED_HOSTS = os.environ["DJANGO_ALLOWED_HOSTS"].split(",")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "accounts",
    "training",
    "body",
    "nutrition",
]

MIDDLEWARE = [
    "config.middleware.ApiGuard",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

# O Neon desliga-se quando não é usado: a ligação guardada é testada antes de cada pedido.
DATABASES = {
    "default": dj_database_url.parse(
        os.environ["DATABASE_URL"], conn_max_age=60, conn_health_checks=True
    )
}

# As fotos de progresso ficam no Cloudflare R2, num bucket privado: só este servidor as lê.
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    "photos": {
        "BACKEND": "storages.backends.s3.S3Storage",
        "OPTIONS": {
            "endpoint_url": os.environ["R2_ENDPOINT"],
            "bucket_name": os.environ["R2_BUCKET"],
            "access_key": os.environ["R2_ACCESS_KEY_ID"],
            "secret_key": os.environ["R2_SECRET_ACCESS_KEY"],
            "region_name": "auto",
            "client_config": Config(
                signature_version="s3v4",
                s3={"addressing_style": "path"},
                connect_timeout=5,
                read_timeout=15,
                retries={"total_max_attempts": 2},
                # A documentação do R2 não garante as verificações que o boto3 junta por defeito.
                request_checksum_calculation="when_required",
                response_checksum_validation="when_required",
            ),
        },
    },
}

AUTH_USER_MODEL = "accounts.User"

# Emails que podem criar conta, separados por vírgulas. Vazia, ninguém; sem a variável, todos.
REGISTRATION_EMAILS = os.environ.get("DJANGO_REGISTRATION_EMAILS")
if REGISTRATION_EMAILS is not None:
    REGISTRATION_EMAILS = {e.strip().lower() for e in REGISTRATION_EMAILS.split(",")} - {""}

# Emails: recuperar a palavra-passe e convidar a lista de espera. Sem as duas, nada se envia.
BREVO_API_KEY = os.environ.get("BREVO_API_KEY", "")
DEFAULT_FROM_EMAIL = f"Sópeso <{os.environ.get('EMAIL_FROM', '')}>"
EMAIL_ENABLED = bool(BREVO_API_KEY and os.environ.get("EMAIL_FROM"))
EMAIL_BACKEND = "core.mail.BrevoBackend"
APP_URL = "https://sopeso.vercel.app"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": f"django.contrib.auth.password_validation.{name}"}
    for name in (
        "UserAttributeSimilarityValidator",
        "MinimumLengthValidator",
        "CommonPasswordValidator",
        "NumericPasswordValidator",
    )
]

LANGUAGE_CODE = "pt"
TIME_ZONE = "Africa/Luanda"
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

# O frontend compilado é servido no mesmo domínio, como a auth por sessão exige.
FRONTEND_DIST = BASE_DIR.parent / "frontend" / "dist"
WHITENOISE_ROOT = FRONTEND_DIST
# O Vite põe um hash no nome destes ficheiros.
WHITENOISE_IMMUTABLE_FILE_TEST = r"^/assets/"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# 60 dias, renovados com o uso.
SESSION_COOKIE_AGE = 60 * 24 * 60 * 60
SESSION_SAVE_EVERY_REQUEST = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
# O Vercel reencaminha /api/ para aqui: o browser envia a origem do Vercel e não a deste servidor.
CSRF_TRUSTED_ORIGINS = os.environ.get("DJANGO_TRUSTED_ORIGINS", "").split()

# Quantos proxies de confiança há à frente do Django. Com 0, os cabeçalhos X-Forwarded-* são
# ignorados: aceitá-los sem proxy deixava forjar o IP (limite de tentativas) e o HTTPS.
NUM_PROXIES = int(os.environ.get("DJANGO_NUM_PROXIES", "0"))
if NUM_PROXIES:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = True
SECURE_HSTS_SECONDS = 30 * 24 * 60 * 60

# Por defeito, com DEBUG a False, o Django não escreve os erros na consola.
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": "WARNING"},
}

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["accounts.authentication.ApiSessionAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    # shortcut: contadores em memória, por processo. O Dockerfile usa um só worker; com mais,
    # passar a uma cache partilhada.
    "DEFAULT_THROTTLE_CLASSES": ["rest_framework.throttling.ScopedRateThrottle"],
    "DEFAULT_THROTTLE_RATES": {"auth": "10/min", "waiting": "30/min", "reset": "20/min"},
    "NUM_PROXIES": NUM_PROXIES,
}
