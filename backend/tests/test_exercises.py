import pytest
from django.urls import reverse

from training.models import Exercise

DATA = {"name": "Remada", "primary_muscle": "back", "equipment": "cable"}


@pytest.fixture
def client(ana, client_for):
    return client_for(ana)


def test_name_is_unique_per_owner(client, rui):
    Exercise.objects.create(owner=rui, **DATA)
    Exercise.objects.create(owner=None, **DATA)
    url = reverse("exercise-list")
    created = client.post(url, DATA, format="json")
    assert created.status_code == 201
    duplicate = client.post(url, {**DATA, "name": "REMADA"}, format="json")
    assert duplicate.status_code == 400
    assert "name" in duplicate.json()
    # Gravar o próprio exercício com o mesmo nome não é duplicado.
    detail = reverse("exercise-detail", args=[created.json()["id"]])
    assert client.patch(detail, {"name": "remada"}, format="json").status_code == 200


def test_rejects_unknown_muscle(client):
    data = {**DATA, "secondary_muscles": ["asa"]}
    assert client.post(reverse("exercise-list"), data, format="json").status_code == 400
