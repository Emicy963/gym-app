from django.conf import settings
from django.contrib.postgres.fields import ArrayField
from django.db import models
from django.db.models.functions import Lower

from core.ownership import CatalogQuerySet


class Muscle(models.TextChoices):
    CHEST = "chest", "Peito"
    BACK = "back", "Costas"
    TRAPS = "traps", "Trapézio"
    FRONT_DELTS = "front_delts", "Deltoide anterior"
    SIDE_DELTS = "side_delts", "Deltoide lateral"
    REAR_DELTS = "rear_delts", "Deltoide posterior"
    BICEPS = "biceps", "Bíceps"
    TRICEPS = "triceps", "Tríceps"
    FOREARMS = "forearms", "Antebraços"
    ABS = "abs", "Abdominais"
    QUADS = "quads", "Quadríceps"
    HAMSTRINGS = "hamstrings", "Posteriores"
    GLUTES = "glutes", "Glúteos"
    CALVES = "calves", "Gémeos"


class Equipment(models.TextChoices):
    BARBELL = "barbell", "Barra"
    DUMBBELL = "dumbbell", "Halteres"
    MACHINE = "machine", "Máquina"
    CABLE = "cable", "Polia"
    SMITH = "smith", "Smith"
    BODYWEIGHT = "bodyweight", "Peso corporal"
    OTHER = "other", "Outro"


class Exercise(models.Model):
    OWNER_PATH = "owner"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="exercises",
        verbose_name="dono",
        help_text="Vazio = catálogo global.",
    )
    name = models.CharField("nome", max_length=100)
    primary_muscle = models.CharField("músculo primário", max_length=20, choices=Muscle)
    secondary_muscles = ArrayField(
        models.CharField(max_length=20, choices=Muscle),
        verbose_name="músculos secundários",
        default=list,
        blank=True,
    )
    equipment = models.CharField("equipamento", max_length=20, choices=Equipment)
    is_archived = models.BooleanField("arquivado", default=False)

    objects = CatalogQuerySet.as_manager()

    class Meta:
        verbose_name = "exercício"
        verbose_name_plural = "exercícios"
        ordering = ["name", "id"]
        constraints = [
            models.UniqueConstraint("owner", Lower("name"), name="exercise_unique_per_owner"),
            models.UniqueConstraint(
                Lower("name"),
                condition=models.Q(owner__isnull=True),
                name="exercise_unique_in_catalog",
            ),
        ]

    def __str__(self):
        return self.name
