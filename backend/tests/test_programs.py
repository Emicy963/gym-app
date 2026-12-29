from collections import Counter
from importlib import import_module

import pytest
from django.apps import apps
from django.core.management import call_command
from django.db import IntegrityError, transaction
from django.db.models import Count
from django.urls import reverse

from training.models import Exercise, PlannedExercise, Program, TrainingDay

from .test_isolation import make_exercise, make_program

LIST = "/api/v1/programs/"


@pytest.fixture
def client(ana, client_for):
    return client_for(ana)


@pytest.fixture
def exercise(db):
    return make_exercise(None)


def planned(exercise, /, **changes):
    return {"exercise": exercise.pk, "sets": 3, "rep_min": 8, "rep_max": 12, **changes}


def day(name, *exercises, **changes):
    return {"name": name, "exercises": list(exercises), **changes}


def save(client, *days, url=LIST):
    method = client.post if url == LIST else client.put
    return method(url, {"name": "Plano", "days": list(days)}, format="json")


def test_create_returns_whole_tree_in_order(client, exercise):
    response = save(
        client,
        day("Push", weekday=0),
        day("Pull", planned(exercise, target_rir_last=1), planned(exercise, sets=5), weekday=3),
    )
    assert response.status_code == 201
    program = client.get(f"{LIST}{response.json()['id']}/").json()
    assert [d["name"] for d in program["days"]] == ["Push", "Pull"]
    first, second = program["days"][1]["exercises"]
    assert (first["target_rir"], first["target_rir_last"], first["rest_seconds"]) == (2, 1, 120)
    assert first["progression_strategy"] == "double"
    assert second["sets"] == 5


def test_update_reorders_and_keeps_day_ids(client, exercise):
    program = save(client, day("A", planned(exercise)), day("B"), day("C")).json()
    a, b, c = program["days"]
    response = save(client, c, {**a, "name": "A2"}, day("Novo"), url=f"{LIST}{program['id']}/")
    assert response.status_code == 200
    days = response.json()["days"]
    assert [d["name"] for d in days] == ["C", "A2", "Novo"]
    assert [days[0]["id"], days[1]["id"]] == [c["id"], a["id"]]
    assert len(days[1]["exercises"]) == 1
    assert not TrainingDay.objects.filter(pk=b["id"]).exists()


def test_failed_update_changes_nothing(client, exercise):
    program = save(client, day("A", planned(exercise))).json()
    bad = day("B", planned(exercise, rep_min=12, rep_max=8))
    assert save(client, bad, url=f"{LIST}{program['id']}/").status_code == 400
    assert client.get(f"{LIST}{program['id']}/").json() == program


@pytest.mark.parametrize(
    "changes",
    [
        {"sets": 0},
        {"rep_min": 0},
        {"rep_min": 12, "rep_max": 8},
        {"target_rir": 11},
        {"load_increment": "0"},
        {"progression_strategy": "magia"},
        {"progression_params": {"backoff_percent": 9}},
        {"progression_params": {"backoff_percent": 16}},
        {"progression_params": "10"},
        {"exercise": 999999},
    ],
)
def test_rejects_invalid_planned_exercise(client, exercise, changes):
    assert save(client, day("A", planned(exercise, **changes))).status_code == 400
    assert not Program.objects.exists()


def test_progression_params_survive_editing(client, exercise):
    top_set = planned(
        exercise,
        progression_strategy="top_set",
        progression_params={"backoff_percent": 15, "x": 1},
        notes="Pés à frente",
    )
    program = save(client, day("A", top_set, planned(exercise))).json()
    again = save(client, *program["days"], url=f"{LIST}{program['id']}/").json()
    params = [e["progression_params"] for e in again["days"][0]["exercises"]]
    assert params == [{"backoff_percent": 15}, {}]
    assert [e["notes"] for e in again["days"][0]["exercises"]] == ["Pés à frente", ""]


def test_cannot_reference_another_users_exercise_or_day(client, rui, exercise):
    private = make_exercise(rui, name="Privado")
    assert save(client, day("A", planned(private))).status_code == 400

    foreign_day = make_program(rui).days.get()
    mine = save(client, day("A")).json()
    stolen = day("Roubado", id=foreign_day.pk)
    assert save(client, stolen).status_code == 400
    assert save(client, stolen, url=f"{LIST}{mine['id']}/").status_code == 400
    foreign_day.refresh_from_db()
    assert foreign_day.name == "Pull"


def test_only_one_active_program_per_user(client, ana, rui):
    theirs = make_program(rui)
    Program.objects.filter(pk=theirs.pk).update(is_active=True)
    first, second = make_program(ana, "Um"), make_program(ana, "Dois")
    for program in (first, second, second):
        response = client.post(reverse("program-activate", args=[program.pk]))
        assert response.json()["is_active"] is True
    assert list(Program.objects.owned_by(ana).filter(is_active=True)) == [second]
    theirs.refresh_from_db()
    assert theirs.is_active
    assert client.post(reverse("program-activate", args=[theirs.pk])).status_code == 404
    with pytest.raises(IntegrityError), transaction.atomic():
        Program.objects.filter(pk=first.pk).update(is_active=True)


def test_only_the_first_program_starts_active(client, ana, rui):
    make_program(rui)
    template = make_program(None, "Modelo")
    clone = reverse("template-clone", args=[template.pk])
    assert client.post(clone).json()["is_active"] is True
    assert client.post(clone).json()["is_active"] is False
    Program.objects.owned_by(ana).delete()
    data = {"name": "Plano", "days": []}
    assert client.post(LIST, data, format="json").json()["is_active"] is True


def test_is_active_is_not_writable_directly(client):
    client.post(LIST, {"name": "Primeiro", "days": []}, format="json")
    data = {"name": "Plano", "is_active": True, "days": []}
    assert client.post(LIST, data, format="json").json()["is_active"] is False


def test_clone_is_independent_from_template(client, ana):
    template = make_program(None, "Modelo")
    PlannedExercise.objects.update(rest_seconds=150, target_rir_last=0)
    response = client.post(reverse("template-clone", args=[template.pk]))
    assert response.status_code == 201
    clone = response.json()
    source = client.get(reverse("template-detail", args=[template.pk])).json()
    assert clone["days"][0]["exercises"] == source["days"][0]["exercises"]
    assert clone["days"][0]["id"] != source["days"][0]["id"]

    assert save(client, url=f"{LIST}{clone['id']}/").status_code == 200
    assert client.get(reverse("template-detail", args=[template.pk])).json() == source
    assert Program.objects.owned_by(ana).count() == 1


def test_templates_never_expose_athletes_programs(client, ana, rui):
    template = make_program(None, "Modelo")
    listed = client.get(reverse("template-list")).json()
    assert [p["id"] for p in listed] == [template.pk]
    for program in (make_program(ana), make_program(rui)):
        assert client.get(reverse("template-detail", args=[program.pk])).status_code == 404
        assert client.post(reverse("template-clone", args=[program.pk])).status_code == 404
    assert client.put(reverse("template-detail", args=[template.pk]), {}).status_code == 405
    assert client.delete(f"{LIST}{template.pk}/").status_code == 404


def test_deleting_an_exercise_archives_it(client, ana):
    exercise = make_exercise(ana)
    assert client.delete(reverse("exercise-detail", args=[exercise.pk])).status_code == 204
    exercise.refresh_from_db()
    assert exercise.is_archived


def test_admin_shows_templates_but_not_athletes_data(admin_client, ana):
    template, private = make_program(None, "Modelo"), make_program(ana, "Privado")
    for name in ("program", "trainingday", "exercise"):
        page = admin_client.get(reverse(f"admin:training_{name}_changelist")).content.decode()
        assert "Modelo" in page
        assert "Privado" not in page
    change = "admin:training_program_change"
    assert admin_client.get(reverse(change, args=[template.pk])).status_code == 200
    assert admin_client.get(reverse(change, args=[private.pk])).status_code == 302
    day_url = reverse("admin:training_trainingday_change", args=[template.days.get().pk])
    page = admin_client.get(day_url).content.decode()
    assert "Exercício de Modelo" in page
    assert "Exercício de Privado" not in page


def test_seed_is_complete_and_repeatable(db):
    call_command("seed")
    Exercise.objects.filter(name="Elevação pélvica (hip thrust)").update(is_archived=True)
    before = [m.objects.count() for m in (Exercise, Program, PlannedExercise)]
    call_command("seed")
    assert before == [m.objects.count() for m in (Exercise, Program, PlannedExercise)]
    assert Exercise.objects.get(name="Elevação pélvica (hip thrust)").is_archived
    assert Exercise.objects.count() >= 60
    templates = Program.objects.filter(owner=None)
    assert templates.count() == 66
    assert not templates.filter(level="").exists() and not templates.filter(focus="").exists()
    for item in PlannedExercise.objects.all():
        # As ligações e as restrições já foram verificadas pela base de dados, ao gravar.
        item.clean_fields(exclude=["training_day", "exercise"])


def test_seed_classifies_old_templates_without_touching_the_rest(db):
    old = Program.objects.create(name="Alto volume · 5 dias", description="Mudada no admin")
    call_command("seed")
    old.refresh_from_db()
    assert (old.level, old.focus, old.description) == ("advanced", "balanced", "Mudada no admin")


def test_every_template_trains_the_whole_body(db):
    call_command("seed")
    templates = Program.objects.filter(owner=None).prefetch_related("days__exercises__exercise")
    for template in templates:
        weekly = Counter()
        for day in template.days.all():
            names = [planned.exercise.name for planned in day.exercises.all()]
            assert len(names) == len(set(names)), f"{day}: exercício repetido"
            assert sum(planned.sets for planned in day.exercises.all()) <= 26, day
            for planned in day.exercises.all():
                weekly[planned.exercise.primary_muscle] += planned.sets
                for muscle in planned.exercise.secondary_muscles:
                    weekly[muscle] += planned.sets / 2
        for muscle in ("chest", "back", "quads", "hamstrings", "glutes", "side_delts"):
            assert 2 <= weekly[muscle] <= 32, (template.name, muscle)
        # O nome diz quantos dias são.
        count = template.days.count()
        assert f"{count}x" in template.name or f"{count} dias" in template.name


def test_beginners_can_train_two_to_five_days(db):
    call_command("seed")
    beginner = Program.objects.filter(owner=None, level="beginner").annotate(n=Count("days"))
    for focus in ("balanced", "v_taper", "glutes", "upper", "home"):
        assert beginner.filter(focus=focus, n=5).exists(), focus
    assert set(beginner.values_list("n", flat=True)) == {2, 3, 4, 5}


def test_catalog_adapts_each_block_to_the_level(db):
    call_command("seed")

    def first(name):
        day = Program.objects.get(owner=None, name=name).days.first()
        return day.exercises.values_list(
            "sets", "target_rir", "target_rir_last", "progression_strategy", "progression_params"
        )[0]

    assert first("Upper / Lower 4x — Iniciante") == (3, 4, 3, "linear", {})
    assert first("Upper / Lower 4x — Intermédio") == (3, 3, 2, "double", {})
    assert first("Upper / Lower 4x — Avançado") == (4, 3, 2, "top_set", {"backoff_percent": 12})
    assert first("Baixo volume 4x — Avançado") == (2, 0, 0, "double", {})


def test_templates_say_who_they_are_for_and_clones_do_not(client):
    template = Program.objects.create(name="Modelo", level="beginner", focus="glutes")
    listed = client.get(reverse("template-list")).json()[0]
    assert (listed["level"], listed["focus"]) == ("beginner", "glutes")
    clone = client.post(reverse("template-clone", args=[template.pk])).json()
    assert "level" not in clone


def test_removing_the_repeated_template_keeps_athletes_copies(ana):
    name = "Upper, Lower e PPL · 5 dias"
    Program.objects.create(name=name)
    copy = Program.objects.create(owner=ana, name=name)
    other = Program.objects.create(name="Outro")
    import_module("training.migrations.0007_remove_repeated_template").remove(apps, None)
    assert set(Program.objects.filter(pk__in=[copy.pk, other.pk])) == {copy, other}
    assert not Program.objects.filter(owner=None, name=name).exists()
