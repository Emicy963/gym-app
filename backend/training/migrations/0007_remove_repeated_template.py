from django.db import migrations


def remove(apps, schema_editor):
    """Quase igual ao "Classic Physique 5x — Intermédio". Os planos dos atletas são cópias e ficam."""
    apps.get_model("training", "Program").objects.filter(
        owner=None, name="Upper, Lower e PPL · 5 dias"
    ).delete()


class Migration(migrations.Migration):
    dependencies = [("training", "0006_catalog_focus_and_notes")]

    operations = [migrations.RunPython(remove, migrations.RunPython.noop)]
