from django.conf import settings
from django.contrib.auth import password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .models import Profile, User


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(trim_whitespace=False)


class RegisterSerializer(LoginSerializer):
    consent = serializers.BooleanField()

    def validate_email(self, value):
        value = value.lower()
        allowed = settings.REGISTRATION_EMAILS
        if allowed is not None and value not in allowed:
            raise serializers.ValidationError("O registo está fechado: este email não tem convite.")
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("Já existe uma conta com este email.")
        return value

    def validate_consent(self, value):
        if not value:
            raise serializers.ValidationError("O consentimento é obrigatório para criar conta.")
        return value

    def validate(self, attrs):
        try:
            password_validation.validate_password(attrs["password"], User(email=attrs["email"]))
        except DjangoValidationError as error:
            raise serializers.ValidationError({"password": error.messages}) from error
        return attrs


class WaitingSerializer(serializers.Serializer):
    email = serializers.EmailField()

    def validate_email(self, value):
        return value.lower()


class JoinWaitingSerializer(WaitingSerializer):
    consent = serializers.BooleanField()

    def validate_consent(self, value):
        if not value:
            raise serializers.ValidationError("Falta a tua autorização.")
        return value


class PasswordSerializer(serializers.Serializer):
    current = serializers.CharField(trim_whitespace=False)
    new = serializers.CharField(trim_whitespace=False)

    def validate_current(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("Palavra-passe incorreta.")
        return value

    def validate_new(self, value):
        password_validation.validate_password(value, self.context["request"].user)
        return value


class MeSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(source="user.id", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)

    class Meta:
        model = Profile
        fields = ["id", "email", "role", "sex", "birth_date", "height_cm", "activity_level"]
        read_only_fields = ["role"]
