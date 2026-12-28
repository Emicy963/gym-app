from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.forms import AdminUserCreationForm

from .models import Profile, User, WaitingEmail


@admin.register(WaitingEmail)
class WaitingEmailAdmin(admin.ModelAdmin):
    list_display = ["email", "consent_at"]
    search_fields = ["email"]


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
