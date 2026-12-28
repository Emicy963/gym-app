import json
import os
import subprocess
import sys

import pytest
from django.conf import settings
from django.db import connection
from django.urls import reverse
from rest_framework.test import APIClient

from config.middleware import CONTENT_SECURITY_POLICY


@pytest.mark.django_db
def test_database_is_postgres():
    with connection.cursor() as cursor:
        cursor.execute("SELECT version()")
        assert cursor.fetchone()[0].startswith("PostgreSQL 17")


def test_api_requires_authentication_by_default():
    assert settings.REST_FRAMEWORK["DEFAULT_PERMISSION_CLASSES"] == [
        "rest_framework.permissions.IsAuthenticated"
    ]


def test_production_settings_refuse_to_start_without_secret_key():
    env = {k: v for k, v in os.environ.items() if k != "DJANGO_SECRET_KEY"}
    result = subprocess.run(
        [sys.executable, "-c", "import config.settings"],
        cwd=settings.BASE_DIR,
        env=env,
        capture_output=True,
        text=True,
    )
    assert result.returncode != 0
    assert "DJANGO_SECRET_KEY" in result.stderr


@pytest.mark.parametrize(
    ("origin", "status"), [("https://app.example.com", 400), ("https://mau.example.com", 403)]
)
def test_login_through_the_frontend_proxy(db, settings, origin, status):
    """O proxy muda o Host, por isso a origem do frontend tem de estar autorizada."""
    settings.CSRF_TRUSTED_ORIGINS = ["https://app.example.com"]
    settings.ALLOWED_HOSTS = ["api.example.com"]
    client = APIClient(enforce_csrf_checks=True, headers={"host": "api.example.com"})
    token = client.get(reverse("csrf"), secure=True).cookies["csrftoken"].value
    response = client.post(
        reverse("login"),
        {"email": "ninguem@example.com", "password": "errada"},
        format="json",
        secure=True,
        headers={"origin": origin, "x-csrftoken": token},
    )
    assert response.status_code == status, response.content


def test_huge_requests_are_refused_before_being_read(db):
    body = "x" * (settings.DATA_UPLOAD_MAX_MEMORY_SIZE + 1)
    response = APIClient().post(reverse("login"), {"email": body}, format="json")
    assert response.status_code == 413


def test_personal_answers_are_never_stored(ana, client_for):
    for name in ("me", "sync", "export"):
        assert client_for(ana).get(reverse(name))["Cache-Control"] == "private, no-store"


def test_vercel_and_django_send_the_same_policy(client, db):
    config = json.loads((settings.BASE_DIR.parent / "frontend" / "vercel.json").read_text())
    headers = {h["key"]: h["value"] for h in config["headers"][0]["headers"]}
    assert headers["Content-Security-Policy"] == CONTENT_SECURITY_POLICY
    assert client.get(reverse("admin:login"))["Content-Security-Policy"] == CONTENT_SECURITY_POLICY
