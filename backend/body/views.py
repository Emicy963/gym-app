import tempfile
import zipfile

from django.db import transaction
from django.http import FileResponse, HttpResponse
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.http import conditional_page
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.views import APIView

from accounts.models import PHOTO_CONSENT_VERSION, User
from core.ownership import OwnedViewSet

from .models import ProgressPhoto, discard_photo, store_photo
from .serializers import PhotoSerializer

# O Cloudflare não tem limite de gastos: cerca de 100 semanas, a três poses.
MAX_PHOTOS = 300


class PhotoViewSet(OwnedViewSet):
    queryset = ProgressPhoto.objects.defer("image")
    serializer_class = PhotoSerializer
    # Sem alterar: voltar a enviar a mesma data e pose substitui.
    http_method_names = ["get", "post", "delete", "head", "options"]

    def perform_create(self, serializer):
        # Primeiro o ficheiro: se falhar a meio, nunca fica uma foto sem ele.
        name = store_photo(serializer.validated_data["image"])
        try:
            self.save_photo(serializer, name)
        except Exception:
            discard_photo(name)
            raise

    @transaction.atomic
    def save_photo(self, serializer, name):
        data = serializer.validated_data
        # Um envio de cada vez por conta: dois ao mesmo tempo passavam o limite.
        user = User.objects.select_for_update().get(pk=self.request.user.pk)
        if data["consent"] and user.photo_consent_version != PHOTO_CONSENT_VERSION:
            user.photo_consent_at = timezone.now()
            user.photo_consent_version = PHOTO_CONSENT_VERSION
            user.save(update_fields=["photo_consent_at", "photo_consent_version"])
        key = {"user": user, "date": data["date"], "pose": data["pose"]}
        old = ProgressPhoto.objects.filter(**key).values_list("file", flat=True).first()
        if old is None and ProgressPhoto.objects.owned_by(user).count() >= MAX_PHOTOS:
            raise ValidationError(
                {"detail": f"Chegaste às {MAX_PHOTOS} fotos. Apaga uma antiga para juntar esta."}
            )
        serializer.instance, _ = ProgressPhoto.objects.update_or_create(
            **key, defaults={"file": name, "image": None}
        )
        discard_photo(old)

    # Pergunta sempre ao servidor (outra conta no mesmo telemóvel não a pode ver), mas uma
    # foto que não mudou não volta a gastar dados.
    @method_decorator(conditional_page)
    @action(detail=True)
    def image(self, request, pk=None):
        response = HttpResponse(self.get_object().read(), content_type="image/jpeg")
        response["Cache-Control"] = "private, no-cache"
        return response


class PhotoExportView(APIView):
    def get(self, request):
        # Em disco e uma foto de cada vez: anos de fotos não cabem na memória do servidor.
        file = tempfile.TemporaryFile()
        with zipfile.ZipFile(file, "w") as archive:
            for photo in ProgressPhoto.objects.owned_by(request.user).iterator(chunk_size=1):
                archive.writestr(f"{photo.date}-{photo.pose}.jpg", photo.read())
        file.seek(0)
        response = FileResponse(file, as_attachment=True, filename="as-minhas-fotos.zip")
        response["Cache-Control"] = "private, no-store"
        return response
