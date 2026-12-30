import pytest
from django.db import IntegrityError
from django.urls import reverse
from rest_framework.test import APIClient

from accounts.models import CONSENT_VERSION, User
from training.models import Exercise, Program

from .conftest import PASSWORD

NEW = {"email": "Nova@Example.com", "password": PASSWORD, "consent": True}


def post(client, name, data=None):
    return client.post(reverse(name), data or {}, format="json")


@pytest.mark.django_db
def test_register_creates_athlete_and_logs_in():
    client = APIClient()
    response = post(client, "register", {**NEW, "role": "admin", "is_staff": True})
    assert response.status_code == 201
    user = User.objects.get()
    assert (user.email, user.profile.role) == ("nova@example.com", "athlete")
    assert not user.is_staff and not user.is_superuser
    assert user.consent_at and user.consent_version == CONSENT_VERSION
    assert client.get(reverse("me")).json()["email"] == "nova@example.com"


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("change", "field"),
    [
        ({"consent": False}, "consent"),
        ({"password": "12345678"}, "password"),
        ({"password": "nova@example.com"}, "password"),
        ({"email": "ANA@example.com"}, "email"),
    ],
)
def test_register_refuses(ana, change, field):
    response = post(APIClient(), "register", {**NEW, **change})
    assert response.status_code == 400
    assert field in response.json()
    assert User.objects.count() == 1


def test_registration_can_be_limited_to_invited_emails(db, settings):
    settings.REGISTRATION_EMAILS = {"nova@example.com"}
    refused = post(APIClient(), "register", {**NEW, "email": "outra@example.com"})
    assert refused.status_code == 400
    assert "email" in refused.json()
    assert post(APIClient(), "register", NEW).status_code == 201


def test_consent_cannot_be_omitted(db):
    data = {k: v for k, v in NEW.items() if k != "consent"}
    assert post(APIClient(), "register", data).status_code == 400


def test_login_ignores_email_case_and_logout_ends_session(ana):
    client = APIClient()
    data = {"email": "ANA@Example.com", "password": PASSWORD}
    assert post(client, "login", data).status_code == 200
    assert post(client, "logout").status_code == 204
    assert client.get(reverse("me")).status_code == 401


def test_login_gives_same_answer_for_wrong_password_and_unknown_email(ana):
    wrong = post(APIClient(), "login", {"email": ana.email, "password": "x"})
    unknown = post(APIClient(), "login", {"email": "ninguem@example.com", "password": "x"})
    assert wrong.status_code == unknown.status_code == 400
    assert wrong.json() == unknown.json()


def test_inactive_user_cannot_login(ana):
    User.objects.filter(pk=ana.pk).update(is_active=False)
    data = {"email": ana.email, "password": PASSWORD}
    assert post(APIClient(), "login", data).status_code == 400


def test_login_is_throttled_even_with_forged_forwarded_for(ana):
    client = APIClient()
    data = {"email": ana.email, "password": "x"}
    codes = [
        client.post(
            reverse("login"), data, format="json", HTTP_X_FORWARDED_FOR=f"10.0.0.{i}"
        ).status_code
        for i in range(11)
    ]
    assert codes == [400] * 10 + [429]


@pytest.mark.parametrize("name", ["login", "register"])
def test_anonymous_writes_require_csrf(ana, name):
    client = APIClient(enforce_csrf_checks=True)
    assert post(client, name, NEW).status_code == 403


def test_csrf_flow(ana):
    client = APIClient(enforce_csrf_checks=True)
    client.get(reverse("csrf"))
    token = client.cookies["csrftoken"].value
    data = {"email": ana.email, "password": PASSWORD}
    login = client.post(reverse("login"), data, format="json", HTTP_X_CSRFTOKEN=token)
    assert login.status_code == 200

    me = reverse("me")
    assert client.patch(me, {"height_cm": 180}, format="json").status_code == 403
    # O login troca o token: o cliente tem de o reler do cookie.
    token = client.cookies["csrftoken"].value
    response = client.patch(me, {"height_cm": 180}, format="json", HTTP_X_CSRFTOKEN=token)
    assert response.status_code == 200


def test_profile_update_cannot_change_role_or_email(ana, client_for):
    response = client_for(ana).patch(
        reverse("me"), {"role": "admin", "email": "x@example.com", "sex": "male"}, format="json"
    )
    assert response.status_code == 200
    ana.refresh_from_db()
    assert (ana.email, ana.profile.role, ana.profile.sex) == ("ana@example.com", "athlete", "male")


@pytest.mark.parametrize(
    "data", [{"birth_date": "2999-01-01"}, {"height_cm": 20}, {"sex": "outro"}]
)
def test_profile_validation(ana, client_for, data):
    assert client_for(ana).patch(reverse("me"), data, format="json").status_code == 400


def test_export_contains_only_own_data(ana, rui, client_for):
    for owner, name in [(ana, "Meu"), (rui, "Dele"), (None, "Global")]:
        Exercise.objects.create(owner=owner, name=name, primary_muscle="back", equipment="cable")
    response = client_for(ana).get(reverse("export"))
    assert "attachment" in response["Content-Disposition"]
    data = response.json()
    assert data["account"]["email"] == ana.email
    assert [e["name"] for e in data["exercises"]] == ["Meu"]


def test_delete_account_requires_password(ana, rui, client_for):
    client = client_for(ana)
    for body in ({}, {"password": "x"}, {"password": 1}):
        assert client.delete(reverse("me"), body, format="json").status_code == 400
    assert client.delete(reverse("me"), {"password": PASSWORD}, format="json").status_code == 204
    assert list(User.objects.all()) == [rui]
    assert client.get(reverse("me")).status_code == 401


def test_change_password_ends_other_sessions(ana, client_for):
    here, elsewhere = client_for(ana), client_for(ana)
    new = "outra-palavra-longa"
    for body, field in (
        ({"current": "x", "new": new}, "current"),
        ({"current": PASSWORD, "new": "12345678"}, "new"),
        ({"current": PASSWORD}, "new"),
    ):
        refused = post(here, "password", body)
        assert refused.status_code == 400
        assert field in refused.json()
    assert elsewhere.get(reverse("me")).status_code == 200

    assert post(here, "password", {"current": PASSWORD, "new": new}).status_code == 204
    assert here.get(reverse("me")).status_code == 200
    assert elsewhere.get(reverse("me")).status_code == 401
    assert post(APIClient(), "login", {"email": ana.email, "password": new}).status_code == 200


def test_admin_login_is_throttled(client, db):
    data = {"username": "chefe@example.com", "password": "x"}
    codes = [client.post(reverse("admin:login"), data).status_code for _ in range(11)]
    assert codes == [200] * 10 + [429]


def test_request_for_another_account_is_refused(ana, rui, client_for):
    client = client_for(ana)
    for name in ("exercise-list", "sync", "me"):
        assert client.get(reverse(name), headers={"X-User-Id": str(rui.pk)}).status_code == 401
        assert client.get(reverse(name), headers={"X-User-Id": str(ana.pk)}).status_code == 200


def test_database_refuses_uppercase_email(ana):
    with pytest.raises(IntegrityError):
        User.objects.filter(pk=ana.pk).update(email="ANA@example.com")


def test_superuser_has_admin_role(db):
    assert User.objects.create_superuser("chefe@example.com", PASSWORD).profile.role == "admin"


def test_admin_pages_work(admin_client, ana):
    for url in (
        reverse("admin:accounts_user_changelist"),
        reverse("admin:accounts_user_change", args=[ana.pk]),
        reverse("admin:training_exercise_add"),
    ):
        assert admin_client.get(url).status_code == 200
    response = admin_client.post(
        reverse("admin:accounts_user_add"),
        {
            "email": "Aluno@example.com",
            "usable_password": "true",
            "password1": PASSWORD,
            "password2": PASSWORD,
        },
    )
    assert response.status_code == 302
    assert User.objects.get(email="aluno@example.com").profile.role == "athlete"


def test_template_made_in_admin_can_be_found_by_level_and_focus(admin_client):
    # Sem experiência e foco, a pesquisa de planos da app nunca o mostrava.
    data = {"name": "Novo", "level": "beginner", "focus": "balanced", "days-TOTAL_FORMS": 0}
    data["days-INITIAL_FORMS"] = 0
    response = admin_client.post(reverse("admin:training_program_add"), data)
    assert response.status_code == 302
    template = Program.objects.get(name="Novo")
    assert (template.level, template.focus, template.owner) == ("beginner", "balanced", None)
