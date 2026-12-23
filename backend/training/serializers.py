from rest_framework import serializers

from .models import Exercise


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
            raise serializers.ValidationError("Já tens um exercício com este nome.")
        return value
