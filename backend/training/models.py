from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.postgres.fields import ArrayField
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models.functions import Lower

from core.ownership import CatalogQuerySet, OwnedQuerySet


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
    CALVES = "calves", "Panturrilhas"


class Equipment(models.TextChoices):
    BARBELL = "barbell", "Barra"
    DUMBBELL = "dumbbell", "Halteres"
    MACHINE = "machine", "Máquina"
    CABLE = "cable", "Polia"
    SMITH = "smith", "Smith"
    BODYWEIGHT = "bodyweight", "Peso corporal"
    OTHER = "other", "Outro"


class SetType(models.TextChoices):
    """Só as de trabalho contam para a progressão, o volume e o 1RM."""

    WARMUP = "warmup", "Aquecimento"
    FEEDER = "feeder", "Preparatória"
    WORK = "work", "De trabalho"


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


class Program(models.Model):
    """Sem dono, é um template público: só se lê e clona em `templates/`."""

    class Level(models.TextChoices):
        BEGINNER = "beginner", "Iniciante"
        INTERMEDIATE = "intermediate", "Intermédio"
        ADVANCED = "advanced", "Avançado"

    class Focus(models.TextChoices):
        BALANCED = "balanced", "Corpo equilibrado"
        GLUTES = "glutes", "Glúteos e pernas"
        V_TAPER = "v_taper", "Shape em V"
        UPPER = "upper", "Tronco e braços"
        STRENGTH = "strength", "Força e hipertrofia"
        LOW_VOLUME = "low_volume", "Baixo volume"
        HOME = "home", "Em casa, com halteres"
        SPECIAL = "special", "Braços ou pernas em atraso"

    OWNER_PATH = "owner"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="programs",
        verbose_name="dono",
    )
    name = models.CharField("nome", max_length=100)
    description = models.TextField("descrição", max_length=1000, blank=True)
    is_active = models.BooleanField("ativo", default=False)
    # Só nos templates, para cada atleta encontrar o que lhe serve.
    level = models.CharField("experiência", max_length=12, choices=Level, blank=True)
    focus = models.CharField("foco", max_length=10, choices=Focus, blank=True)

    objects = OwnedQuerySet.as_manager()

    class Meta:
        verbose_name = "programa"
        verbose_name_plural = "programas"
        ordering = ["-is_active", "name", "id"]
        constraints = [
            models.UniqueConstraint(
                "owner", condition=models.Q(is_active=True), name="program_one_active_per_owner"
            ),
            models.CheckConstraint(
                condition=models.Q(owner__isnull=False) | models.Q(is_active=False),
                name="program_template_never_active",
            ),
        ]

    def __str__(self):
        return self.name


def starts_active(owner):
    """O primeiro programa fica logo ativo. Chamar na transação que o cria."""
    # O bloqueio põe em fila duas criações simultâneas, que a constraint recusaria.
    get_user_model().objects.select_for_update().get(pk=owner.pk)
    return not Program.objects.owned_by(owner).filter(is_active=True).exists()


class TrainingDay(models.Model):
    class Weekday(models.IntegerChoices):
        MONDAY = 0, "Segunda"
        TUESDAY = 1, "Terça"
        WEDNESDAY = 2, "Quarta"
        THURSDAY = 3, "Quinta"
        FRIDAY = 4, "Sexta"
        SATURDAY = 5, "Sábado"
        SUNDAY = 6, "Domingo"

    program = models.ForeignKey(Program, on_delete=models.CASCADE, related_name="days")
    weekday = models.PositiveSmallIntegerField(
        "dia da semana", choices=Weekday, null=True, blank=True
    )
    name = models.CharField("nome", max_length=50)
    order = models.PositiveSmallIntegerField("ordem")

    class Meta:
        verbose_name = "dia de treino"
        verbose_name_plural = "dias de treino"
        ordering = ["order"]
        constraints = [
            # Adiada até ao commit, para se poder trocar a ordem de dois dias.
            models.UniqueConstraint(
                fields=["program", "order"],
                name="training_day_unique_order",
                deferrable=models.Deferrable.DEFERRED,
            ),
        ]

    def __str__(self):
        return f"{self.program} · {self.name}"


# Validadas no serializer e não com `choices`: um método novo não exige migração.
PROGRESSION_STRATEGIES = ("double", "linear", "top_set")


class PlannedExercise(models.Model):
    training_day = models.ForeignKey(
        TrainingDay, on_delete=models.CASCADE, related_name="exercises"
    )
    # RESTRICT protege o plano, mas deixa eliminar a conta inteira (PROTECT não deixaria).
    exercise = models.ForeignKey(
        Exercise, on_delete=models.RESTRICT, related_name="+", verbose_name="exercício"
    )
    order = models.PositiveSmallIntegerField("ordem")
    sets = models.PositiveSmallIntegerField(
        "séries", validators=[MinValueValidator(1), MaxValueValidator(20)]
    )
    rep_min = models.PositiveSmallIntegerField(
        "reps mínimas", validators=[MinValueValidator(1), MaxValueValidator(100)]
    )
    rep_max = models.PositiveSmallIntegerField(
        "reps máximas", validators=[MinValueValidator(1), MaxValueValidator(100)]
    )
    target_rir = models.PositiveSmallIntegerField(
        "RIR alvo", default=2, validators=[MaxValueValidator(10)]
    )
    target_rir_last = models.PositiveSmallIntegerField(
        "RIR alvo na última série",
        null=True,
        blank=True,
        validators=[MaxValueValidator(10)],
        help_text="Vazio = igual às outras séries.",
    )
    rest_seconds = models.PositiveSmallIntegerField(
        "descanso (s)", default=120, validators=[MaxValueValidator(900)]
    )
    load_increment = models.DecimalField(
        "incremento de carga (kg)",
        max_digits=4,
        decimal_places=2,
        default=Decimal("2.5"),
        validators=[MinValueValidator(Decimal("0.25"))],
    )
    progression_strategy = models.CharField("método de progressão", max_length=30, default="double")
    progression_params = models.JSONField("parâmetros", default=dict, blank=True)
    notes = models.CharField("nota", max_length=200, blank=True)

    class Meta:
        verbose_name = "exercício planeado"
        verbose_name_plural = "exercícios planeados"
        ordering = ["order"]
        constraints = [
            models.UniqueConstraint(
                fields=["training_day", "order"],
                name="planned_exercise_unique_order",
                deferrable=models.Deferrable.DEFERRED,
            ),
            models.CheckConstraint(
                condition=models.Q(rep_min__gte=1, rep_max__gte=models.F("rep_min")),
                name="planned_exercise_rep_range",
            ),
            models.CheckConstraint(
                condition=models.Q(sets__gte=1), name="planned_exercise_has_sets"
            ),
            models.CheckConstraint(
                condition=models.Q(target_rir__lte=10)
                & (models.Q(target_rir_last__isnull=True) | models.Q(target_rir_last__lte=10)),
                name="planned_exercise_rir_range",
            ),
            models.CheckConstraint(
                condition=models.Q(load_increment__gt=0), name="planned_exercise_increment"
            ),
        ]

    def __str__(self):
        return str(self.exercise)


class SyncedModel(models.Model):
    """Criado offline: o id vem do cliente e apagar é marcar, para outros dispositivos saberem."""

    id = models.UUIDField(primary_key=True)
    client_updated_at = models.DateTimeField("alterado no cliente em")
    updated_at = models.DateTimeField("recebido em")
    deleted_at = models.DateTimeField("apagado em", null=True, blank=True)

    objects = OwnedQuerySet.as_manager()

    class Meta:
        abstract = True


class Session(SyncedModel):
    OWNER_PATH = "user"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="training_sessions"
    )
    training_day = models.ForeignKey(
        TrainingDay, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    # Cópia do nome do dia: o histórico sobrevive a mudanças no programa.
    name = models.CharField("nome", max_length=50)
    date = models.DateField("data")
    started_at = models.DateTimeField("início")
    ended_at = models.DateTimeField("fim", null=True, blank=True)

    class Meta:
        verbose_name = "sessão"
        verbose_name_plural = "sessões"
        ordering = ["started_at", "id"]
        indexes = [models.Index(fields=["user", "updated_at"], name="session_user_updated")]

    def __str__(self):
        return f"{self.name} · {self.date}"


class SetLog(SyncedModel):
    OWNER_PATH = "session__user"

    session = models.ForeignKey(Session, on_delete=models.CASCADE, related_name="sets")
    exercise = models.ForeignKey(Exercise, on_delete=models.RESTRICT, related_name="+")
    # Sem constraint de unicidade: dois dispositivos offline podem criar ambos a "série 3".
    set_number = models.PositiveSmallIntegerField(
        "nº da série", validators=[MinValueValidator(1), MaxValueValidator(100)]
    )
    load_kg = models.DecimalField(
        "carga (kg)", max_digits=6, decimal_places=2, validators=[MinValueValidator(Decimal(0))]
    )
    reps = models.PositiveSmallIntegerField("reps", validators=[MaxValueValidator(1000)])
    rir = models.PositiveSmallIntegerField(
        "RIR", null=True, blank=True, validators=[MaxValueValidator(10)]
    )
    # Sem valor por defeito: um cliente antigo, que não o envia, é recusado em vez de contar mal.
    set_type = models.CharField("tipo", max_length=10, choices=SetType)
    performed_at = models.DateTimeField("feita em")

    class Meta:
        verbose_name = "série"
        verbose_name_plural = "séries"
        ordering = ["performed_at", "id"]
        constraints = [
            models.CheckConstraint(condition=models.Q(load_kg__gte=0), name="set_log_load"),
            models.CheckConstraint(
                condition=models.Q(rir__isnull=True) | models.Q(rir__lte=10), name="set_log_rir"
            ),
        ]

    def __str__(self):
        return f"{self.exercise} {self.load_kg} kg × {self.reps}"
