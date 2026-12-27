from django.urls import include, path
from rest_framework.routers import SimpleRouter

from body.views import PhotoViewSet
from training.sync import SyncView
from training.views import ExerciseViewSet, ProgramViewSet, TemplateViewSet

router = SimpleRouter()
router.register("exercises", ExerciseViewSet)
router.register("programs", ProgramViewSet)
router.register("templates", TemplateViewSet, basename="template")
router.register("photos", PhotoViewSet)

urlpatterns = [
    path("", include("accounts.urls")),
    path("sync/", SyncView.as_view(), name="sync"),
    path("", include(router.urls)),
]
