from decimal import Decimal
from functools import partial
from uuid import uuid4

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import storages
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models, transaction
from django.db.models.signals import post_delete
from django.dispatch import receiver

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


def store_photo(image):
    """Guarda o ficheiro e devolve o nome, que não diz de quem é nem de quando."""
    return storages["photos"].save(f"fotos/{uuid4()}.jpg", ContentFile(image))


def discard_photo(name):
    """Só depois de a base de dados confirmar, para nunca haver uma foto sem ficheiro."""
    # shortcut: se o R2 falhar aqui, o erro fica no registo do servidor e o ficheiro por apagar;
    # com muitos utilizadores, comparar o bucket com a base de dados de tempos a tempos.
    if name:
        transaction.on_commit(partial(storages["photos"].delete, name), robust=True)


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
    file = models.CharField("ficheiro", max_length=60, blank=True, db_default="", default="")
    # shortcut: as fotos antigas ainda estão aqui; apagar a coluna quando `move_photos` as tiver
    # passado todas e o fundador confirmar.
    image = models.BinaryField("imagem", null=True)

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

    def read(self):
        if not self.file:
            return bytes(self.image)
        with storages["photos"].open(self.file) as file:
            return file.read()


@receiver(post_delete, sender=ProgressPhoto)
def discard_deleted_photo(instance, **kwargs):
    """Num sinal, para apanhar também a eliminação da conta, na app e no admin."""
    discard_photo(instance.file)
