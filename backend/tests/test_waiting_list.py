import json

import pytest
from django.conf import settings
from django.core.management import call_command
from django.db.models import Count
from django.urls import reverse
from rest_framework.test import APIClient

from accounts.models import WaitingEmail
from training.models import Program

from .conftest import PASSWORD

URL = reverse("waiting-list")


def send(method, **data):
    return getattr(APIClient(), method)(URL, data, format="json")


@pytest.mark.django_db
def test_joining_twice_is_the_same_and_leaving_removes():
    for email in ("Eu@example.com", "eu@example.com"):
        assert send("post", email=email, consent=True).status_code == 204
    assert WaitingEmail.objects.get().email == "eu@example.com"
    # Sair responde o mesmo, esteja ou não na lista.
    for _ in range(2):
        assert send("delete", email="EU@example.com").status_code == 204
    assert not WaitingEmail.objects.exists()


@pytest.mark.django_db
@pytest.mark.parametrize(
    "data",
    [
        {"email": "nada", "consent": True},
        {"email": "a@example.com", "consent": False},
        {"email": "a@example.com"},
    ],
)
def test_needs_a_valid_email_and_consent(data):
    assert send("post", **data).status_code == 400
    assert not WaitingEmail.objects.exists()


@pytest.mark.django_db
def test_needs_csrf_and_nobody_can_read_the_list():
    client = APIClient(enforce_csrf_checks=True)
    assert client.post(URL, {"email": "a@example.com", "consent": True}).status_code == 403
    assert APIClient().get(URL).status_code == 405


def test_a_flood_does_not_close_the_login(ana):
    codes = [send("post", email=f"{n}@example.com", consent=True).status_code for n in range(31)]
    assert codes[-1] == 429
    login = APIClient().post(reverse("login"), {"email": ana.email, "password": PASSWORD})
    assert login.status_code == 200


def test_deleting_the_account_leaves_the_list(ana, client_for):
    send("post", email=ana.email, consent=True)
    client_for(ana).delete(reverse("me"), {"password": PASSWORD}, format="json")
    assert not WaitingEmail.objects.exists()


@pytest.mark.django_db
def test_the_page_shows_the_plans_that_exist():
    call_command("seed")
    page = settings.BASE_DIR.parent / "frontend" / "public" / "conhece" / "planos.json"
    plans = Program.objects.filter(owner=None).annotate(count=Count("days"))
    assert {tuple(row) for row in json.loads(page.read_text(encoding="utf-8"))} == set(
        plans.values_list("name", "level", "focus", "count")
    )
