"""Desenvolvimento e testes. Os valores batem certo com o docker-compose.yml."""

import os

for key, value in {
    "DJANGO_SECRET_KEY": "dev-only-not-a-secret-0123456789-0123456789-0123456789",
    "DJANGO_ALLOWED_HOSTS": "localhost,127.0.0.1",
    "POSTGRES_DB": "gym",
    "POSTGRES_USER": "gym",
    "POSTGRES_PASSWORD": "gym",
    "POSTGRES_HOST": "127.0.0.1",
    "POSTGRES_PORT": "5433",
}.items():
    os.environ.setdefault(key, value)

from .settings import *  # noqa: E402, F403

DEBUG = True
SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False
SECURE_SSL_REDIRECT = False
