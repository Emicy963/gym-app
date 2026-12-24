import pytest


@pytest.fixture(autouse=True)
def dist(settings, tmp_path):
    (tmp_path / "index.html").write_text("<title>App</title>", encoding="utf-8")
    settings.FRONTEND_DIST = tmp_path


@pytest.mark.parametrize("path", ["/", "/programas/3", "/treino/6ece4623-eca1"])
def test_app_routes_open_the_app(client, path):
    response = client.get(path)
    assert response.status_code == 200
    assert b"<title>App" in response.content
    assert "no-store" in response["Cache-Control"]


@pytest.mark.parametrize("path", ["/api/v1/nada", "/api/nada", "/assets/antigo.js", "/antigo.js"])
def test_missing_files_and_endpoints_are_404(client, path):
    assert client.get(path).status_code == 404


def test_app_page_only_answers_reads(client):
    assert client.post("/").status_code == 405
