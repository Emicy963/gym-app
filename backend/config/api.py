from django.urls import include, path
from rest_framework.routers import SimpleRouter

from training.views import ExerciseViewSet

router = SimpleRouter()
router.register("exercises", ExerciseViewSet)

urlpatterns = [
    path("", include("accounts.urls")),
    path("", include(router.urls)),
]
