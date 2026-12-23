"""Percorre todos os endpoints: um novo sem cobertura aqui faz falhar os testes."""

import pytest
from django.apps import apps
from django.urls import get_resolver, reverse
from rest_framework.test import APIClient

from accounts.models import User
from config.api import router
from training.models import Exercise, PlannedExercise, Program, TrainingDay

PUBLIC = {"csrf", "register", "login"}
# Conteúdo público só de leitura: test_programs.py prova que não expõe programas de atletas.
PUBLIC_VIEWSETS = {"template"}


def make_exercise(owner, name="Remada"):
    return Exercise.objects.create(owner=owner, name=name, primary_muscle="back", equipment="cable")


def make_program(owner, name="Plano"):
    program = Program.objects.create(owner=owner, name=name)
    day = TrainingDay.objects.create(program=program, name="Pull", order=0)
    # Com um exercício próprio, para provar que o RESTRICT não impede eliminar a conta.
    PlannedExercise.objects.create(
        training_day=day,
        order=0,
        exercise=make_exercise(owner, name=f"Exercício de {name}"),
        sets=3,
        rep_min=8,
        rep_max=12,
    )
    return program


# basename -> (cria um objeto do dono, dados válidos para escrever)
OWNED = {
    "exercise": (
        make_exercise,
        {"name": "Novo", "primary_muscle": "chest", "equipment": "barbell"},
    ),
    "program": (make_program, {"name": "Novo", "days": []}),
}


def api_routes():
    api = next(p for p in get_resolver().url_patterns if str(p.pattern) == "api/v1/")

    def walk(patterns):
        for pattern in patterns:
            if hasattr(pattern, "url_patterns"):
                yield from walk(pattern.url_patterns)
            else:
                yield pattern.name, bool(pattern.pattern.regex.groups)

    return sorted(set(walk(api.url_patterns)))


def test_every_viewset_is_covered():
    assert {basename for _, _, basename in router.registry} - PUBLIC_VIEWSETS == set(OWNED)


@pytest.mark.parametrize(("name", "has_id"), api_routes())
def test_anonymous_is_refused(db, name, has_id):
    if name in PUBLIC:
        pytest.skip("endpoint público")
    url = reverse(name, args=[1] if has_id else [])
    for method in ("get", "post", "put", "patch", "delete"):
        assert getattr(APIClient(), method)(url).status_code == 401, method


@pytest.mark.parametrize("basename", OWNED)
def test_other_users_rows_do_not_exist(ana, rui, client_for, basename):
    make, payload = OWNED[basename]
    theirs = make(rui)
    before = type(theirs).objects.filter(pk=theirs.pk).values().get()
    client = client_for(ana)
    detail = reverse(f"{basename}-detail", args=[theirs.pk])

    listed = client.get(reverse(f"{basename}-list")).json()
    assert theirs.pk not in [row["id"] for row in listed]
    assert client.get(detail).status_code == 404
    assert client.put(detail, payload, format="json").status_code == 404
    assert client.patch(detail, payload, format="json").status_code in (404, 405)
    assert client.delete(detail).status_code == 404
    assert type(theirs).objects.filter(pk=theirs.pk).values().get() == before


@pytest.mark.parametrize("basename", OWNED)
def test_owner_is_always_the_requester(ana, rui, client_for, basename):
    make, payload = OWNED[basename]
    model = type(make(rui))
    response = client_for(ana).post(
        reverse(f"{basename}-list"), {**payload, "owner": rui.pk, "user": rui.pk}, format="json"
    )
    assert response.status_code == 201
    assert model.objects.owned_by(ana).filter(pk=response.json()["id"]).exists()


def test_every_owned_model_is_exported_and_deleted_with_the_account(ana, client_for):
    client = client_for(ana)
    exported = client.get(reverse("export")).json()
    owned_models = [m for m in apps.get_models() if hasattr(m, "OWNER_PATH")]
    assert owned_models
    for model in owned_models:
        assert f"{model._meta.model_name}s" in exported

    for make, _ in OWNED.values():
        make(ana)
    User.objects.get(pk=ana.pk).delete()
    for model in owned_models:
        assert not model.objects.filter(**{f"{model.OWNER_PATH}__isnull": False}).exists()


def test_global_catalog_is_readable_but_not_writable(ana, client_for):
    exercise = make_exercise(None)
    client = client_for(ana)
    detail = reverse("exercise-detail", args=[exercise.pk])
    assert client.get(detail).json()["is_global"] is True
    assert client.patch(detail, {"name": "X"}, format="json").status_code == 404
    assert client.delete(detail).status_code == 404
