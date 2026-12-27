from django.db import transaction
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.viewsets import ReadOnlyModelViewSet

from accounts.models import User
from core.ownership import OwnedViewSet

from .models import Exercise, PlannedExercise, Program, TrainingDay, starts_active
from .serializers import ExerciseSerializer, ProgramSerializer, TemplateSerializer


class ExerciseViewSet(OwnedViewSet):
    queryset = Exercise.objects.all()
    serializer_class = ExerciseSerializer

    def perform_destroy(self, exercise):
        # Arquiva sempre: outro dispositivo pode ter séries deste exercício por enviar.
        exercise.is_archived = True
        exercise.save(update_fields=["is_archived"])


class ProgramViewSet(OwnedViewSet):
    queryset = Program.objects.prefetch_related("days__exercises")
    serializer_class = ProgramSerializer
    # Sem PATCH: o programa grava-se inteiro.
    http_method_names = ["get", "post", "put", "delete", "head", "options"]

    @action(detail=True, methods=["post"])
    def activate(self, request, pk=None):
        program = self.get_object()
        with transaction.atomic():
            User.objects.select_for_update().get(pk=request.user.pk)
            Program.objects.owned_by(request.user).filter(is_active=True).update(is_active=False)
            Program.objects.filter(pk=program.pk).update(is_active=True)
        program.is_active = True
        return Response(self.get_serializer(program).data)


class TemplateViewSet(ReadOnlyModelViewSet):
    queryset = Program.objects.filter(owner=None).prefetch_related("days__exercises")
    serializer_class = TemplateSerializer

    @action(detail=True, methods=["post"])
    def clone(self, request, pk=None):
        program = clone_program(self.get_object(), request.user)
        return Response(ProgramSerializer(program).data, status=status.HTTP_201_CREATED)


@transaction.atomic
def clone_program(source, owner):
    program = Program.objects.create(
        owner=owner,
        name=source.name,
        description=source.description,
        is_active=starts_active(owner),
    )
    for day in source.days.all():
        planned = list(day.exercises.all())
        new_day = TrainingDay.objects.create(
            program=program, weekday=day.weekday, name=day.name, order=day.order
        )
        for item in planned:
            item.pk = None
            item.training_day = new_day
        PlannedExercise.objects.bulk_create(planned)
    return program
