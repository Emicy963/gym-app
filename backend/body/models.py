from decimal import Decimal

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from core.ownership import OwnedQuerySet
from training.models import SyncedModel


def centimetres(name):
    return models.DecimalField(
        f"{name} (cm)",
        max_digits=4,
        decimal_places=1,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal(10)), MaxValueValidator(Decimal(300))],
    )


class BodyMetric(SyncedModel):
    """O que foi medido num dia. Só se preenche o que se mediu."""

    OWNER_PATH = "user"
    MEASURES = (
        "weight_kg",
        "waist_cm",
        "chest_cm",
        "shoulders_cm",
        "arm_right_cm",
        "arm_left_cm",
        "forearm_right_cm",
        "forearm_left_cm",
        "thigh_right_cm",
        "thigh_left_cm",
        "calf_right_cm",
        "calf_left_cm",
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="body_metrics"
    )
    # Sem constraint de unicidade: dois dispositivos offline podem medir-se ambos no mesmo dia.
    date = models.DateField("data")
    weight_kg = models.DecimalField(
        "peso (kg)",
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal(20)), MaxValueValidator(Decimal(400))],
    )
    waist_cm = centimetres("cintura")
    chest_cm = centimetres("peito")
    shoulders_cm = centimetres("ombros")
    arm_right_cm = centimetres("braço direito")
    arm_left_cm = centimetres("braço esquerdo")
    forearm_right_cm = centimetres("antebraço direito")
    forearm_left_cm = centimetres("antebraço esquerdo")
    thigh_right_cm = centimetres("coxa direita")
    thigh_left_cm = centimetres("coxa esquerda")
    calf_right_cm = centimetres("panturrilha direita")
    calf_left_cm = centimetres("panturrilha esquerda")

    class Meta:
        verbose_name = "medição"
        verbose_name_plural = "medições"
        ordering = ["date", "id"]
        indexes = [models.Index(fields=["user", "updated_at"], name="body_metric_user_updated")]

    def __str__(self):
        return str(self.date)


class ProgressPhoto(models.Model):
    class Pose(models.TextChoices):
        FRONT = "front", "Frente"
        SIDE = "side", "Lado"
        BACK = "back", "Costas"

    OWNER_PATH = "user"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="progress_photos"
    )
    date = models.DateField("data")
    pose = models.CharField("pose", max_length=5, choices=Pose)
    # shortcut: JPEG na base de dados, sem mais nenhum serviço; mudar para armazenamento de
    # ficheiros antes de abrir a app a muitos utilizadores (o Neon grátis tem 1 GB).
    image = models.BinaryField("imagem")

    objects = OwnedQuerySet.as_manager()

    class Meta:
        verbose_name = "foto de progresso"
        verbose_name_plural = "fotos de progresso"
        ordering = ["date", "pose"]
        constraints = [
            # Reenviar substitui, por isso repetir um pedido cuja resposta se perdeu é seguro.
            models.UniqueConstraint(
                fields=["user", "date", "pose"], name="progress_photo_unique_pose_per_day"
            ),
        ]

    def __str__(self):
        return f"{self.date} · {self.get_pose_display()}"
