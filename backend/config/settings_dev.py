"""Desenvolvimento e testes. Os valores batem certo com o docker-compose.yml."""

import os

for key, value in {
    "DJANGO_SECRET_KEY": "dev-only-not-a-secret-0123456789-0123456789-0123456789",
    "DJANGO_ALLOWED_HOSTS": "localhost,127.0.0.1",
    "DATABASE_URL": "postgresql://gym:gym@127.0.0.1:5433/gym",
    # Não se usam: aqui as fotos ficam numa pasta.
    "R2_ENDPOINT": "http://localhost",
    "R2_BUCKET": "dev",
    "R2_ACCESS_KEY_ID": "dev",
    "R2_SECRET_ACCESS_KEY": "dev",
}.items():
    os.environ.setdefault(key, value)

from .settings import *  # noqa: E402, F403

DEBUG = True
SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False
SECURE_SSL_REDIRECT = False
STORAGES["photos"] = {  # noqa: F405
    "BACKEND": "django.core.files.storage.FileSystemStorage",
    "OPTIONS": {"location": BASE_DIR / "media"},  # noqa: F405
}
# Nunca sai um email a sério: aparece no terminal ou, nos testes do browser, numa pasta.
EMAIL_ENABLED = True
DEFAULT_FROM_EMAIL = "Sópeso <dev@example.com>"
EMAIL_FILE_PATH = os.environ.get("EMAIL_FILE_PATH")
if EMAIL_FILE_PATH:
    # Os testes do browser criam mais de 10 contas por minuto num computador rápido.
    REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]["auth"] = "100/min"  # noqa: F405
EMAIL_BACKEND = (
    f"django.core.mail.backends.{'filebased' if EMAIL_FILE_PATH else 'console'}.EmailBackend"
)
