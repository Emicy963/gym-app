import json
import re
from datetime import timedelta
from io import BytesIO

import pytest
from django.contrib import admin
from django.core import mail
from django.core.mail import send_mail
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import PasswordReset, User, WaitingEmail

from .conftest import PASSWORD

NEW_PASSWORD = "outra-palavra-longa-7"


@pytest.fixture(autouse=True)
def send_now(monkeypatch):
    class Now:
        def __init__(self, target):
            self.start = target

    monkeypatch.setattr("core.mail.Thread", Now)


def ask(email="ana@example.com"):
    return APIClient().post(reverse("reset"), {"email": email}, format="json")


def last_code():
    return re.search(r"^\d{6}$", mail.outbox[-1].body, re.M)[0]


def confirm(code, email="ana@example.com", password=NEW_PASSWORD, client=None):
    data = {"email": email, "code": code, "password": password}
    return (client or APIClient()).post(reverse("reset-confirm"), data, format="json")


def wrong(code):
    return "000000" if code != "000000" else "111111"


def test_reset_changes_the_password_and_closes_other_sessions(ana, client_for):
    other = client_for(ana)
    assert ask("ANA@example.com").status_code == 204
    code, client = last_code(), APIClient()
    assert code not in PasswordReset.objects.get().code_hash
    response = confirm(code, client=client)
    assert response.status_code == 200 and response.json()["email"] == ana.email
    assert client.get(reverse("me")).status_code == 200
    assert other.get(reverse("me")).status_code == 401
    ana.refresh_from_db()
    assert ana.check_password(NEW_PASSWORD)
    # Serve uma vez.
    assert confirm(code).status_code == 400


def test_a_code_dies_after_five_wrong_tries(ana):
    ask()
    code = last_code()
    for _ in range(5):
        assert confirm(wrong(code)).status_code == 400
    assert confirm(code).status_code == 400
    ana.refresh_from_db()
    assert ana.check_password(PASSWORD)


def test_a_code_expires(ana):
    ask()
    PasswordReset.objects.update(created_at=timezone.now() - timedelta(minutes=16))
    assert confirm(last_code()).status_code == 400


def test_a_new_code_cancels_the_previous_and_three_per_hour(ana):
    ask()
    first = PasswordReset.objects.get()
    for _ in range(3):
        assert ask().status_code == 204
    assert len(mail.outbox) == 3
    first.refresh_from_db()
    # O mais recente é o que vale, mesmo que os algarismos coincidam.
    PasswordReset.objects.exclude(pk=first.pk).update(code_hash="x")
    assert confirm(re.search(r"^\d{6}$", mail.outbox[0].body, re.M)[0]).status_code == 400


def test_the_code_of_one_person_does_not_open_another(ana, rui):
    ask()
    ask("rui@example.com")
    code = re.search(r"^\d{6}$", mail.outbox[0].body, re.M)[0]
    if code != last_code():
        assert confirm(code, email="rui@example.com").status_code == 400
    assert PasswordReset.hash_code(ana, code) != PasswordReset.hash_code(rui, code)


def test_unknown_and_staff_accounts_get_the_same_answer_and_no_email(db):
    User.objects.create_superuser("chefe@example.com", PASSWORD)
    for email in ("ninguem@example.com", "chefe@example.com"):
        assert ask(email).status_code == 204
        assert confirm("123456", email=email).json() == {
            "code": ["Código errado ou fora do prazo. Podes pedir outro."]
        }
    assert mail.outbox == []


def test_a_weak_password_does_not_spend_the_code(ana):
    ask()
    assert "password" in confirm(last_code(), password="12345678").json()
    assert confirm(last_code()).status_code == 200


def test_needs_csrf_and_does_not_close_the_login(ana):
    strict = APIClient(enforce_csrf_checks=True)
    assert strict.post(reverse("reset"), {"email": ana.email}).status_code == 403
    assert [ask("x@example.com").status_code for _ in range(21)][-1] == 429
    login = APIClient().post(reverse("login"), {"email": ana.email, "password": PASSWORD})
    assert login.status_code == 200


def test_without_brevo_it_says_so(ana, settings):
    settings.EMAIL_ENABLED = False
    assert "detail" in ask().json()
    assert mail.outbox == []


def test_a_failed_send_keeps_the_same_answer_and_hides_the_code(ana, monkeypatch, caplog):
    def fail(*args):
        raise OSError("em baixo")

    monkeypatch.setattr("core.mail.send_mail", fail)
    assert ask().status_code == 204
    assert "Falhou o envio" in caplog.text and ana.email not in caplog.text


def test_brevo_request(settings, monkeypatch):
    settings.EMAIL_BACKEND = "core.mail.BrevoBackend"
    settings.BREVO_API_KEY = "chave"
    settings.DEFAULT_FROM_EMAIL = "Sópeso <ola@example.com>"
    requests = []

    def fake(request, timeout):
        requests.append(request)
        return BytesIO()

    monkeypatch.setattr("core.mail.urlopen", fake)
    send_mail("Olá", "Texto", None, ["ana@example.com"])
    assert requests[0].get_header("Api-key") == "chave"
    assert json.loads(requests[0].data) == {
        "sender": {"name": "Sópeso", "email": "ola@example.com"},
        "to": [{"email": "ana@example.com"}],
        "subject": "Olá",
        "textContent": "Texto",
    }


def invite(client):
    entries = WaitingEmail.objects.values_list("pk", flat=True)
    data = {"action": "invite", "_selected_action": list(entries)}
    return client.post(reverse("admin:accounts_waitingemail_changelist"), data, follow=True)


@pytest.fixture
def boss(db, client):
    client.force_login(User.objects.create_superuser("chefe@example.com", PASSWORD))
    return client


def register(email):
    data = {"email": email, "password": PASSWORD, "consent": True}
    return APIClient().post(reverse("register"), data, format="json").status_code


def test_invited_people_can_register_and_get_one_email(boss, settings):
    settings.REGISTRATION_EMAILS = set()
    WaitingEmail.objects.create(email="nova@example.com")
    assert register("nova@example.com") == 400
    assert "Convites enviados: 1" in invite(boss).text
    invite(boss)
    assert [message.to for message in mail.outbox] == [["nova@example.com"]]
    assert register("outra@example.com") == 400
    assert register("Nova@example.com") == 201


def test_a_new_account_gets_one_welcome_email(db, settings):
    assert register("nova@example.com") == 201
    assert register("nova@example.com") == 400
    [message] = mail.outbox
    assert message.to == ["nova@example.com"]
    assert settings.APP_URL in message.body
    settings.EMAIL_ENABLED = False
    assert register("outra@example.com") == 201
    assert len(mail.outbox) == 1


def test_a_failed_welcome_email_still_creates_the_account(db, monkeypatch):
    def fail(*args):
        raise OSError("em baixo")

    monkeypatch.setattr("core.mail.send_mail", fail)
    assert register("nova@example.com") == 201
    assert User.objects.filter(email="nova@example.com").exists()


def test_a_failed_invite_stays_to_invite(boss, monkeypatch):
    for n in range(3):
        WaitingEmail.objects.create(email=f"{n}@example.com")
    calls = []

    def second_fails(*args):
        calls.append(args)
        if len(calls) == 2:
            raise OSError("em baixo")

    monkeypatch.setattr("accounts.admin.send_mail", second_fails)
    assert "Por convidar: 2" in invite(boss).text
    assert len(calls) == 2
    assert WaitingEmail.objects.exclude(invited_at=None).count() == 1


def test_at_most_fifty_invites_at_a_time(boss):
    WaitingEmail.objects.bulk_create(WaitingEmail(email=f"{n}@example.com") for n in range(51))
    assert "Por convidar: 1" in invite(boss).text
    assert len(mail.outbox) == 50


def test_codes_are_not_in_the_admin():
    assert PasswordReset not in admin.site._registry
