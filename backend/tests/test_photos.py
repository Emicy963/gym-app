import base64
import io
import zipfile

import pytest
from django.urls import reverse

from body.models import ProgressPhoto
from body.serializers import MAX_IMAGE_BYTES

from .test_isolation import JPEG, make_photo

URL = "/api/v1/photos/"


def item(image=JPEG, **changes):
    data = {"date": "2026-12-01", "pose": "front", "image": base64.b64encode(image).decode()}
    return {**data, **changes}


@pytest.fixture
def client(ana, client_for):
    return client_for(ana)


def send(client, body):
    return client.post(URL, body, format="json")


def test_first_photo_needs_consent_which_is_recorded(client, ana):
    refused = send(client, item())
    assert refused.status_code == 400
    assert "consent" in refused.json()
    assert send(client, item(consent=True)).status_code == 201
    ana.refresh_from_db()
    given = ana.photo_consent_at
    assert given
    assert send(client, item(pose="back")).status_code == 201
    ana.refresh_from_db()
    assert ana.photo_consent_at == given


def test_sending_again_replaces(client):
    first = send(client, item(consent=True)).json()
    second = send(client, item(JPEG + b"nova")).json()
    assert first == second == {"id": first["id"], "date": "2026-12-01", "pose": "front"}
    assert bytes(ProgressPhoto.objects.get().image) == JPEG + b"nova"


@pytest.mark.parametrize(
    "image", ["%%%", "", base64.b64encode(b"<svg onload=alert(1)>").decode(), "é", None]
)
def test_only_jpeg_is_accepted(client, image):
    response = send(client, {**item(consent=True), "image": image})
    assert response.status_code == 400
    assert "image" in response.json()


def test_oversized_image_is_refused(client):
    assert send(client, item(JPEG + b"x" * MAX_IMAGE_BYTES, consent=True)).status_code == 400


def test_image_is_private_and_not_sent_twice(client, ana, rui, client_for):
    photo = make_photo(ana)
    url = reverse("progressphoto-image", args=[photo.pk])
    response = client.get(url)
    assert response.content == JPEG
    assert response["Content-Type"] == "image/jpeg"
    assert response["Cache-Control"] == "private, no-cache"
    etag = {"HTTP_IF_NONE_MATCH": response["ETag"]}
    assert client.get(url, **etag).status_code == 304
    # Saber o endereço, ou até ter a foto em cache, não chega para outra conta a abrir.
    assert client_for(rui).get(url, **etag).status_code == 404


def test_export_has_only_own_photos(client, ana, rui):
    make_photo(ana)
    make_photo(rui)
    response = client.get(reverse("export-photos"))
    archive = zipfile.ZipFile(io.BytesIO(b"".join(response.streaming_content)))
    assert archive.namelist() == ["2026-12-01-front.jpg"]
    assert archive.read("2026-12-01-front.jpg") == JPEG
