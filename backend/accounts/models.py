import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.core import signing
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models, transaction
from django.db.models.functions import Lower
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac

# Mudar quando o texto do consentimento mudar.
CONSENT_VERSION = "2026-12-29"
PHOTO_CONSENT_VERSION = "2026-12-30"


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
    photo_consent_version = models.CharField(
        "versão da autorização de fotos", max_length=20, blank=True
    )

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


class PasswordReset(models.Model):
    """Um código enviado por email. Só vale o mais recente de cada conta."""

    LIFETIME = timedelta(minutes=15)
    MAX_ATTEMPTS = 5
    MAX_PER_HOUR = 3

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="password_resets")
    # HMAC com a chave do servidor: 6 algarismos só com hash adivinhavam-se num instante.
    code_hash = models.CharField(max_length=64)
    created_at = models.DateTimeField(default=timezone.now)
    attempts = models.PositiveSmallIntegerField(default=0)
    used_at = models.DateTimeField(null=True)

    def __str__(self):
        return f"{self.user} · {self.created_at:%Y-%m-%d %H:%M}"

    @staticmethod
    def hash_code(user, code):
        return salted_hmac(f"password-reset-{user.pk}", code, algorithm="sha256").hexdigest()

    @classmethod
    @transaction.atomic
    def issue(cls, user):
        """Devolve um código novo, ou None se a conta já pediu demasiados."""
        # Um pedido de cada vez por conta, senão dois ao mesmo tempo passavam o limite.
        User.objects.select_for_update().get(pk=user.pk)
        now = timezone.now()
        user.password_resets.filter(created_at__lt=now - timedelta(hours=1)).delete()
        if user.password_resets.count() >= cls.MAX_PER_HOUR:
            return None
        code = f"{secrets.randbelow(10**6):06}"
        cls.objects.create(user=user, code_hash=cls.hash_code(user, code))
        return code

    @classmethod
    @transaction.atomic
    def redeem(cls, user, code):
        """Gasta uma tentativa, mesmo que falhe, e diz se o código serve."""
        User.objects.select_for_update().get(pk=user.pk)
        reset = user.password_resets.order_by("-created_at", "-pk").first()
        if (
            reset is None
            or reset.used_at
            or reset.attempts >= cls.MAX_ATTEMPTS
            or reset.created_at < timezone.now() - cls.LIFETIME
        ):
            return False
        reset.attempts += 1
        valid = constant_time_compare(reset.code_hash, cls.hash_code(user, code))
        if valid:
            reset.used_at = timezone.now()
        reset.save(update_fields=["attempts", "used_at"])
        return valid


class WaitingEmail(models.Model):
    """Quem pediu novidades na página de apresentação (frontend/public/conhece)."""

    LEAVE_SALT = "sair-da-lista"

    email = models.EmailField("email", unique=True)
    consent_at = models.DateTimeField("autorizou em", auto_now_add=True)
    # Quem foi convidado pode criar conta com este email.
    invited_at = models.DateTimeField("convidado em", null=True, blank=True)
    leave_sent_at = models.DateTimeField("ligação para sair enviada em", null=True, editable=False)

    class Meta:
        verbose_name = "email da lista de espera"
        verbose_name_plural = "lista de espera"
        ordering = ["-consent_at"]

    def __str__(self):
        return self.email

    @property
    def leave_url(self):
        """Só chega a quem lê este email. Depois do #, não fica nos registos de nenhum servidor."""
        token = signing.dumps(self.pk, salt=self.LEAVE_SALT)
        return f"{settings.APP_URL}/conhece#sair={token}"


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
