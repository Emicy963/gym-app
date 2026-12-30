import base64
import binascii

from rest_framework import serializers

from accounts.models import PHOTO_CONSENT_VERSION

from .models import ProgressPhoto

# O cliente reduz as fotos para cerca de 200 KB.
MAX_IMAGE_BYTES = 1_000_000


class JpegField(serializers.CharField):
    """JPEG em base64. Só entra: para ver a imagem há um endpoint próprio."""

    def __init__(self, **kwargs):
        super().__init__(write_only=True, **kwargs)

    def to_internal_value(self, data):
        text = super().to_internal_value(data)
        # Antes de descodificar: em base64, cada 3 bytes ocupam 4 letras.
        if len(text) > MAX_IMAGE_BYTES * 4 // 3 + 4:
            raise serializers.ValidationError("A imagem é grande demais.")
        try:
            image = base64.b64decode(text, validate=True)
        except (binascii.Error, ValueError) as error:
            raise serializers.ValidationError("Imagem inválida.") from error
        if not image.startswith(b"\xff\xd8\xff"):
            raise serializers.ValidationError("A imagem tem de ser JPEG.")
        return image


class PhotoSerializer(serializers.ModelSerializer):
    image = JpegField()
    consent = serializers.BooleanField(write_only=True, default=False)

    class Meta:
        model = ProgressPhoto
        fields = ["id", "date", "pose", "image", "consent"]

    def validate_consent(self, value):
        given = self.context["request"].user.photo_consent_version
        if not value and given != PHOTO_CONSENT_VERSION:
            raise serializers.ValidationError("Falta autorizares a app a guardar as tuas fotos.")
        return value
