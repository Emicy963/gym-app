from core.ownership import OwnedViewSet

from .models import Exercise
from .serializers import ExerciseSerializer


class ExerciseViewSet(OwnedViewSet):
    queryset = Exercise.objects.all()
    serializer_class = ExerciseSerializer
