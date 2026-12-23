from django.urls import include, path
from rest_framework.routers import SimpleRouter

from training.views import ExerciseViewSet, ProgramViewSet, TemplateViewSet

router = SimpleRouter()
router.register("exercises", ExerciseViewSet)
router.register("programs", ProgramViewSet)
router.register("templates", TemplateViewSet, basename="template")

urlpatterns = [
    path("", include("accounts.urls")),
    path("", include(router.urls)),
]
