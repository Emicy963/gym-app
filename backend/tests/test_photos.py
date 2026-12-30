import base64
import io
import zipfile

import pytest
from django.core.files.storage import storages
from django.core.management import call_command
from django.db import DatabaseError
from django.urls import reverse

from accounts.models import PHOTO_CONSENT_VERSION
from body.models import ProgressPhoto
from body.serializers import MAX_IMAGE_BYTES

from .conftest import PASSWORD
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


def files():
    try:
        return storages["photos"].listdir("fotos")[1]
    except FileNotFoundError:
        return []


@pytest.fixture
def commit(django_capture_on_commit_callbacks):
    return lambda: django_capture_on_commit_callbacks(execute=True)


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


def test_old_consent_is_asked_again(client, ana):
    # Quem autorizou antes de as fotos irem para o Cloudflare ainda não autorizou isso.
    ana.photo_consent_version = ""
    ana.photo_consent_at = ana.date_joined
    ana.save()
    assert "consent" in send(client, item()).json()
    assert not files()
    assert send(client, item(consent=True)).status_code == 201
    ana.refresh_from_db()
    assert ana.photo_consent_version == PHOTO_CONSENT_VERSION
    assert ana.photo_consent_at > ana.date_joined


def test_sending_again_replaces(client, commit):
    first = send(client, item(consent=True)).json()
    with commit():
        second = send(client, item(JPEG + b"nova")).json()
    assert first == second == {"id": first["id"], "date": "2026-12-01", "pose": "front"}
    photo = ProgressPhoto.objects.get()
    assert photo.read() == JPEG + b"nova"
    assert [f"fotos/{name}" for name in files()] == [photo.file]


def test_failed_save_leaves_no_file(client, commit, monkeypatch):
    def fail(*args, **kwargs):
        raise DatabaseError

    monkeypatch.setattr("body.views.ProgressPhoto.objects.update_or_create", fail)
    with commit(), pytest.raises(DatabaseError):
        send(client, item(consent=True))
    assert not files()


def test_failed_file_leaves_no_photo(client, monkeypatch):
    def fail(*args, **kwargs):
        raise OSError

    monkeypatch.setattr("body.views.store_photo", fail)
    with pytest.raises(OSError):
        send(client, item(consent=True))
    assert not ProgressPhoto.objects.exists()


def test_deleting_a_photo_or_the_account_deletes_the_files(client, ana, rui, commit):
    photo = make_photo(ana)
    other = make_photo(rui)
    with commit():
        assert client.delete(f"{URL}{photo.pk}/").status_code == 204
    assert [f"fotos/{name}" for name in files()] == [other.file]
    make_photo(ana)
    with commit():
        client.delete(reverse("me"), {"password": PASSWORD}, format="json")
    assert [f"fotos/{name}" for name in files()] == [other.file]


def test_limit_of_photos_still_allows_replacing(client, commit, monkeypatch):
    monkeypatch.setattr("body.views.MAX_PHOTOS", 1)
    assert send(client, item(consent=True)).status_code == 201
    with commit():
        refused = send(client, item(pose="back"))
    assert refused.status_code == 400
    assert "Chegaste às 1 fotos" in refused.json()["detail"]
    assert len(files()) == 1
    assert send(client, item(JPEG + b"nova")).status_code == 201


def test_old_photos_are_moved_once(client, ana, capsys):
    old = ProgressPhoto.objects.create(user=ana, date="2026-11-01", pose="side", image=JPEG)
    url = reverse("progressphoto-image", args=[old.pk])
    assert client.get(url).content == JPEG
    for moved in (1, 0):
        call_command("move_photos")
        assert f"Fotos passadas: {moved}. Por passar: 0." in capsys.readouterr().out
    old.refresh_from_db()
    assert old.file and bytes(old.image) == JPEG
    assert len(files()) == 1
    assert client.get(url).content == JPEG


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
