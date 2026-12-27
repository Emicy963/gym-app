import pytest
from django.core.management import CommandError, call_command

from accounts.models import User
from body.models import BodyMetric
from nutrition.models import NutritionTarget
from training.models import Session, SetLog


def test_demo_refuses_to_run_in_production(db, settings):
    settings.DEBUG = False
    with pytest.raises(CommandError):
        call_command("demo")
    assert not User.objects.exists()


def test_demo_replaces_only_its_own_account(ana, settings):
    settings.DEBUG = True
    call_command("demo")
    call_command("demo")
    assert User.objects.filter(pk=ana.pk).exists()
    demo = User.objects.exclude(pk=ana.pk).get()
    assert Session.objects.owned_by(demo).count() > 40
    for model in (SetLog, BodyMetric):
        rows = list(model.objects.owned_by(demo))
        for row in rows:
            row.clean_fields()
        assert len(rows) > 50
    assert NutritionTarget.objects.owned_by(demo).count() == 2
    assert not Session.objects.filter(ended_at=None).exists()
