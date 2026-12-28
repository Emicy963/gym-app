from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models, transaction
from django.db.models.functions import Lower
from django.utils import timezone

# Mudar quando o texto do consentimento mudar.
CONSENT_VERSION = "2026-12"


class UserManager(BaseUserManager):
    def get_by_natural_key(self, email):
        return self.get(email=email.lower())

    def create_user(self, email, password=None, **extra):
        user = self.model(email=email, **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra):
        return self.create_user(email, password, is_staff=True, is_superuser=True, **extra)


class User(AbstractUser):
    username = None
    first_name = None
    last_name = None
    email = models.EmailField("email", unique=True)
    consent_at = models.DateTimeField("consentimento dado em", null=True, blank=True)
    consent_version = models.CharField("versão do consentimento", max_length=20, blank=True)
    photo_consent_at = models.DateTimeField("autorizou fotos em", null=True, blank=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    objects = UserManager()

    class Meta:
        verbose_name = "utilizador"
        verbose_name_plural = "utilizadores"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(email=Lower("email")), name="user_email_lowercase"
            ),
        ]

    def get_full_name(self):
        return self.email

    def clean(self):
        # Não chama super(): o AbstractUser normaliza um username que aqui não existe.
        self.email = self.email.lower()

    def save(self, *args, **kwargs):
        self.email = self.email.lower()
        is_new = self._state.adding
        with transaction.atomic():
            super().save(*args, **kwargs)
            if is_new:
                role = Profile.Role.ADMIN if self.is_superuser else Profile.Role.ATHLETE
                Profile.objects.create(user=self, role=role)


class WaitingEmail(models.Model):
    """Quem pediu novidades na página de apresentação (frontend/public/conhece)."""

    email = models.EmailField("email", unique=True)
    consent_at = models.DateTimeField("autorizou em", auto_now_add=True)

    class Meta:
        verbose_name = "email da lista de espera"
        verbose_name_plural = "lista de espera"
        ordering = ["-consent_at"]

    def __str__(self):
        return self.email


def validate_not_future(value):
    if value > timezone.localdate():
        raise ValidationError("A data não pode ser no futuro.")


class Profile(models.Model):
    class Role(models.TextChoices):
        ATHLETE = "athlete", "Atleta"
        TRAINER = "trainer", "Treinador"
        ADMIN = "admin", "Administrador"

    class Sex(models.TextChoices):
        MALE = "male", "Masculino"
        FEMALE = "female", "Feminino"

    class ActivityLevel(models.TextChoices):
        SEDENTARY = "sedentary", "Sedentário"
        LIGHT = "light", "Ligeiro"
        MODERATE = "moderate", "Moderado"
        HIGH = "high", "Elevado"
        VERY_HIGH = "very_high", "Muito elevado"

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    role = models.CharField("role", max_length=10, choices=Role, default=Role.ATHLETE)
    sex = models.CharField("sexo", max_length=10, choices=Sex, blank=True)
    birth_date = models.DateField(
        "data de nascimento", null=True, blank=True, validators=[validate_not_future]
    )
    height_cm = models.PositiveSmallIntegerField(
        "altura (cm)",
        null=True,
        blank=True,
        validators=[MinValueValidator(100), MaxValueValidator(250)],
    )
    activity_level = models.CharField(
        "nível de atividade", max_length=10, choices=ActivityLevel, blank=True
    )

    class Meta:
        verbose_name = "perfil"
        verbose_name_plural = "perfis"

    def __str__(self):
        return str(self.user)
