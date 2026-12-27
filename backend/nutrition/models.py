from decimal import Decimal

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from training.models import SyncedModel


def percent_per_week(name):
    return models.DecimalField(
        name,
        max_digits=4,
        decimal_places=2,
        validators=[MinValueValidator(Decimal(-5)), MaxValueValidator(Decimal(5))],
    )


def whole(name, low, high):
    return models.PositiveSmallIntegerField(
        name, validators=[MinValueValidator(low), MaxValueValidator(high)]
    )


class Phase(SyncedModel):
    class Kind(models.TextChoices):
        BULK = "bulk", "Construção"
        CUT = "cut", "Definição"
        MAINTENANCE = "maintenance", "Manutenção"

    OWNER_PATH = "user"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="phases"
    )
    kind = models.CharField("tipo", max_length=12, choices=Kind)
    start_date = models.DateField("início")
    end_date = models.DateField("último dia", null=True, blank=True)
    # Em % do peso, para o alvo acompanhar o peso ao longo da fase.
    rate_min = percent_per_week("ritmo mínimo (% por semana)")
    rate_max = percent_per_week("ritmo máximo (% por semana)")
    resting_kcal = whole("gasto em repouso (kcal)", 500, 5000)

    class Meta:
        verbose_name = "fase"
        verbose_name_plural = "fases"
        ordering = ["start_date", "id"]
        indexes = [models.Index(fields=["user", "updated_at"], name="phase_user_updated")]

    def __str__(self):
        return f"{self.get_kind_display()} · {self.start_date}"


class NutritionTarget(SyncedModel):
    """Uma linha por decisão: nunca se altera, para o histórico dizer o que mudou e porquê."""

    class Reason(models.TextChoices):
        START = "start", "Início da fase"
        MANUAL = "manual", "Alterada à mão"
        ON_PACE = "on_pace", "Peso no ritmo certo"
        BELOW = "below", "Peso abaixo do ritmo"
        ABOVE = "above", "Peso acima do ritmo"
        NOT_FOLLOWED = "not_followed", "Calorias não cumpridas"
        FLOOR = "floor", "No limite do gasto em repouso"

    OWNER_PATH = "phase__user"

    phase = models.ForeignKey(Phase, on_delete=models.CASCADE, related_name="targets")
    date = models.DateField("data")
    kcal = whole("calorias", 800, 10000)
    protein_g = whole("proteína (g)", 0, 1000)
    fat_g = whole("gordura (g)", 0, 1000)
    carbs_g = whole("hidratos (g)", 0, 2500)
    reason = models.CharField("motivo", max_length=12, choices=Reason)
    accepted = models.BooleanField("aceite", default=True)
    weekly_change_kg = models.DecimalField(
        "mudança do peso (kg por semana)", max_digits=5, decimal_places=2, null=True, blank=True
    )

    class Meta:
        verbose_name = "meta nutricional"
        verbose_name_plural = "metas nutricionais"
        ordering = ["date", "client_updated_at"]

    def __str__(self):
        return f"{self.date} · {self.kcal} kcal"
