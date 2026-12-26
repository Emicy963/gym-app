from django.db import migrations, models

SET_TYPES = [("warmup", "Aquecimento"), ("feeder", "Preparatória"), ("work", "De trabalho")]


def to_type(apps, schema_editor):
    apps.get_model("training", "SetLog").objects.filter(is_warmup=True).update(set_type="warmup")


def to_boolean(apps, schema_editor):
    # Uma preparatória também não conta: volta a aquecimento.
    SetLog = apps.get_model("training", "SetLog")
    SetLog.objects.exclude(set_type="work").update(is_warmup=True)


class Migration(migrations.Migration):
    dependencies = [("training", "0003_sessions")]

    operations = [
        migrations.AddField(
            model_name="setlog",
            name="set_type",
            field=models.CharField(
                choices=SET_TYPES, default="work", max_length=10, verbose_name="tipo"
            ),
            preserve_default=False,
        ),
        migrations.RunPython(to_type, to_boolean),
        migrations.RemoveField(model_name="setlog", name="is_warmup"),
    ]
