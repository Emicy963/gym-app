import tempfile
import zipfile

from django.db import transaction
from django.http import FileResponse, HttpResponse
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.http import conditional_page
from rest_framework.decorators import action
from rest_framework.views import APIView

from accounts.models import User
from core.ownership import OwnedViewSet

from .models import ProgressPhoto
from .serializers import PhotoSerializer


class PhotoViewSet(OwnedViewSet):
    queryset = ProgressPhoto.objects.defer("image")
    serializer_class = PhotoSerializer
    # Sem alterar: voltar a enviar a mesma data e pose substitui.
    http_method_names = ["get", "post", "delete", "head", "options"]

    @transaction.atomic
    def perform_create(self, serializer):
        data = serializer.validated_data
        user = self.request.user
        if data["consent"]:
            User.objects.filter(pk=user.pk, photo_consent_at=None).update(
                photo_consent_at=timezone.now()
            )
        serializer.instance, _ = ProgressPhoto.objects.update_or_create(
            user=user, date=data["date"], pose=data["pose"], defaults={"image": data["image"]}
        )

    # Pergunta sempre ao servidor (outra conta no mesmo telemóvel não a pode ver), mas uma
    # foto que não mudou não volta a gastar dados.
    @method_decorator(conditional_page)
    @action(detail=True)
    def image(self, request, pk=None):
        response = HttpResponse(bytes(self.get_object().image), content_type="image/jpeg")
        response["Cache-Control"] = "private, no-cache"
        return response


class PhotoExportView(APIView):
    def get(self, request):
        # Em disco e uma foto de cada vez: anos de fotos não cabem na memória do servidor.
        file = tempfile.TemporaryFile()
        with zipfile.ZipFile(file, "w") as archive:
            for photo in ProgressPhoto.objects.owned_by(request.user).iterator(chunk_size=1):
                archive.writestr(f"{photo.date}-{photo.pose}.jpg", bytes(photo.image))
        file.seek(0)
        response = FileResponse(file, as_attachment=True, filename="as-minhas-fotos.zip")
        response["Cache-Control"] = "private, no-store"
        return response
