from django.db import transaction
from rest_framework import serializers

from core.ownership import VisiblePrimaryKeyRelatedField

from .models import (
    PROGRESSION_STRATEGIES,
    Exercise,
    PlannedExercise,
    Program,
    TrainingDay,
    starts_active,
)


class ExerciseSerializer(serializers.ModelSerializer):
    is_global = serializers.SerializerMethodField()

    class Meta:
        model = Exercise
        fields = [
            "id",
            "name",
            "primary_muscle",
            "secondary_muscles",
            "equipment",
            "is_archived",
            "is_global",
        ]

    def get_is_global(self, exercise) -> bool:
        return exercise.owner_id is None

    def validate_name(self, value):
        same_name = Exercise.objects.owned_by(self.context["request"].user).filter(
            name__iexact=value
        )
        if self.instance:
            same_name = same_name.exclude(pk=self.instance.pk)
        if same_name.exists():
            raise serializers.ValidationError("Já tens um exercício com este nome, ou arquivado.")
        return value


class ProgressionParamsSerializer(serializers.Serializer):
    """O que cada método aceita. Chaves desconhecidas são ignoradas."""

    backoff_percent = serializers.IntegerField(min_value=10, max_value=15, required=False)


class PlannedExerciseSerializer(serializers.ModelSerializer):
    exercise = VisiblePrimaryKeyRelatedField(queryset=Exercise.objects.all())
    progression_strategy = serializers.ChoiceField(PROGRESSION_STRATEGIES, default="double")
    progression_params = ProgressionParamsSerializer(default=dict)

    class Meta:
        model = PlannedExercise
        fields = [
            "exercise",
            "sets",
            "rep_min",
            "rep_max",
            "target_rir",
            "target_rir_last",
            "rest_seconds",
            "load_increment",
            "progression_strategy",
            "progression_params",
            "notes",
        ]

    def validate(self, attrs):
        if attrs["rep_min"] > attrs["rep_max"]:
            raise serializers.ValidationError(
                {"rep_max": "Tem de ser igual ou superior às reps mínimas."}
            )
        return attrs


class TrainingDaySerializer(serializers.ModelSerializer):
    # Com id, atualiza o dia existente: as sessões já registadas continuam ligadas a ele.
    id = serializers.IntegerField(required=False)
    exercises = PlannedExerciseSerializer(many=True, max_length=30)

    class Meta:
        model = TrainingDay
        fields = ["id", "weekday", "name", "exercises"]


class ProgramSerializer(serializers.ModelSerializer):
    """Lê e grava a árvore inteira. A ordem é a posição nas listas."""

    days = TrainingDaySerializer(many=True, max_length=14)

    class Meta:
        model = Program
        fields = ["id", "name", "description", "is_active", "days"]
        read_only_fields = ["is_active"]

    def validate_days(self, days):
        ids = [day["id"] for day in days if "id" in day]
        existing = set(self.instance.days.values_list("id", flat=True)) if self.instance else set()
        if len(ids) != len(set(ids)) or not set(ids) <= existing:
            raise serializers.ValidationError("Há dias que não pertencem a este programa.")
        return days

    @transaction.atomic
    def create(self, validated_data):
        days = validated_data.pop("days")
        validated_data["is_active"] = starts_active(validated_data["owner"])
        program = super().create(validated_data)
        self._save_days(program, days)
        return program

    @transaction.atomic
    def update(self, program, validated_data):
        days = validated_data.pop("days")
        # Duas gravações simultâneas do mesmo programa ficam em fila.
        Program.objects.select_for_update().get(pk=program.pk)
        program = super().update(program, validated_data)
        program.days.exclude(id__in=[day["id"] for day in days if "id" in day]).delete()
        self._save_days(program, days)
        return program

    def _save_days(self, program, days):
        for order, data in enumerate(days):
            exercises = data.pop("exercises")
            day = TrainingDay(program=program, order=order, **data)
            day.save()
            day.exercises.all().delete()
            PlannedExercise.objects.bulk_create(
                PlannedExercise(training_day=day, order=i, **planned)
                for i, planned in enumerate(exercises)
            )


class TemplateSerializer(ProgramSerializer):
    class Meta(ProgramSerializer.Meta):
        fields = [*ProgramSerializer.Meta.fields, "level", "focus"]
