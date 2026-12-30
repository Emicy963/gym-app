import logging

from django.conf import settings
from django.contrib import admin, messages
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.forms import AdminUserCreationForm
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone

from .models import Profile, User, WaitingEmail

logger = logging.getLogger(__name__)
# O Brevo grátis envia 300 por dia: sobram sempre emails para quem perde a palavra-passe.
MAX_INVITES = 50
INVITE_EMAIL = """Pediste para receber a Sópeso em primeira mão. Já podes entrar.

1. Abre {url}
2. Toca em "Ainda não tenho conta"
3. Cria a conta com este email: {email}

No fim, junta a app ao ecrã principal do telemóvel. Assim também funciona sem rede.

Recebes este email porque te inscreveste em {url}/conhece. Para saíres da lista:
{leave}"""


@admin.register(WaitingEmail)
class WaitingEmailAdmin(admin.ModelAdmin):
    list_display = ["email", "consent_at", "invited_at"]
    list_filter = [("invited_at", admin.EmptyFieldListFilter)]
    search_fields = ["email"]
    readonly_fields = ["invited_at"]
    actions = ["invite"]

    @admin.action(description="Convidar por email", permissions=["change"])
    def invite(self, request, queryset):
        if not settings.EMAIL_ENABLED:
            self.message_user(request, "Falta ligar o envio de emails no Render.", messages.ERROR)
            return
        waiting = list(queryset.filter(invited_at=None).values_list("pk", flat=True))
        sent = 0
        for pk in waiting[:MAX_INVITES]:
            with transaction.atomic():
                # Fechada até ao fim: dois toques no botão não enviam dois emails.
                entry = WaitingEmail.objects.select_for_update().filter(pk=pk, invited_at=None)
                entry = entry.first()
                if entry is None:
                    continue
                try:
                    send_mail(
                        "O teu convite para a Sópeso",
                        INVITE_EMAIL.format(
                            url=settings.APP_URL, email=entry.email, leave=entry.leave_url
                        ),
                        None,
                        [entry.email],
                    )
                except OSError:
                    logger.exception("Falhou o envio de um convite.")
                    self.message_user(
                        request,
                        f"O envio para {entry.email} falhou e parei aí. Os que faltam continuam "
                        "por convidar.",
                        messages.ERROR,
                    )
                    break
                entry.invited_at = timezone.now()
                entry.save(update_fields=["invited_at"])
                sent += 1
        left = len(waiting) - sent
        self.message_user(request, f"Convites enviados: {sent}. Por convidar: {left}.")


class UserAddForm(AdminUserCreationForm):
    class Meta:
        model = User
        fields = ("email",)


class ProfileInline(admin.StackedInline):
    model = Profile
    can_delete = False


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    add_form = UserAddForm
    ordering = ["email"]
    list_display = ["email", "is_active", "is_staff", "date_joined"]
    search_fields = ["email"]
    readonly_fields = [
        "last_login",
        "date_joined",
        "consent_at",
        "consent_version",
        "photo_consent_at",
        "photo_consent_version",
    ]
    fieldsets = [
        (None, {"fields": ["email", "password"]}),
        ("Permissões", {"fields": ["is_active", "is_staff", "is_superuser", "groups"]}),
        ("Registo", {"fields": readonly_fields}),
    ]
    add_fieldsets = [(None, {"fields": ["email", "usable_password", "password1", "password2"]})]

    def get_inlines(self, request, obj):
        # Ao criar, é o User.save() que cria o perfil.
        return [ProfileInline] if obj else []
