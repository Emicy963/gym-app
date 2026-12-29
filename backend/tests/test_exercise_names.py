from importlib import import_module

from django.apps import apps
from django.core.management import call_command

from training.management.commands.seed import EXERCISES
from training.models import Exercise

migration = import_module("training.migrations.0008_common_exercise_names")


def test_renames_the_catalog_and_the_seed_does_not_repeat_it(ana):
    fields = {"primary_muscle": "calves", "equipment": "machine"}
    old = Exercise.objects.create(name="Gémeos sentado", **fields)
    own = Exercise.objects.create(name="Gémeos sentado", owner=ana, **fields)
    migration.rename(apps, None)
    old.refresh_from_db()
    own.refresh_from_db()
    assert (old.name, own.name) == ("Panturrilha sentado", "Gémeos sentado")
    call_command("seed")
    assert Exercise.objects.filter(owner=None).count() == len(EXERCISES)


def test_every_new_name_is_in_the_catalog():
    names = migration.NAMES
    catalog = {row[0] for row in EXERCISES}
    assert set(names.values()) <= catalog
    assert not set(names) & catalog
