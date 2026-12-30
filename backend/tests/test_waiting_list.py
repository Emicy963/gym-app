import json
import re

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
def test_joining_twice_is_the_same():
    for email in ("Eu@example.com", "eu@example.com"):
        assert send("post", email=email, consent=True).status_code == 204
    assert WaitingEmail.objects.get().email == "eu@example.com"


LEAVE_URL = reverse("waiting-list-leave")


@pytest.fixture
def sent(monkeypatch):
    mails = []
    monkeypatch.setattr("accounts.views.send_later", lambda *mail: mails.append(mail))
    return mails


def ask_to_leave(email):
    return APIClient().post(LEAVE_URL, {"email": email}, format="json").status_code


@pytest.mark.django_db
def test_only_who_reads_the_email_can_leave(sent):
    send("post", email="eu@example.com", consent=True)
    send("post", email="outra@example.com", consent=True)
    # Saber o email de alguém não o tira da lista.
    assert send("delete", email="eu@example.com").status_code == 400
    assert ask_to_leave("EU@example.com") == 204
    assert WaitingEmail.objects.count() == 2
    [(_, body, to)] = sent
    assert to == "eu@example.com"
    token = re.search(r"#sair=(\S+)", body)[1]
    assert send("delete", token=token + "x").status_code == 400
    for _ in range(2):
        assert send("delete", token=token).status_code == 204
    assert WaitingEmail.objects.get().email == "outra@example.com"


@pytest.mark.django_db
def test_asking_to_leave_sends_few_emails_and_tells_nothing(sent, monkeypatch):
    monkeypatch.setattr("accounts.views.MAX_LEAVE_EMAILS", 2)
    for name in "abc":
        send("post", email=f"{name}@example.com", consent=True)
    # Quem não está na lista tem a mesma resposta, e cada um só recebe um email por hora.
    for name in "zaabc":
        assert ask_to_leave(f"{name}@example.com") == 204
    assert [to for *_, to in sent] == ["a@example.com", "b@example.com"]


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
