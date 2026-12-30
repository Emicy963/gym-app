"""O admin gere só o que é público: catálogo global e templates, nunca dados de atletas."""

from django.contrib import admin

from .models import Exercise, PlannedExercise, Program, TrainingDay


@admin.register(Exercise)
class ExerciseAdmin(admin.ModelAdmin):
    exclude = ["owner"]
    list_display = ["name", "primary_muscle", "equipment", "is_archived"]
    list_filter = ["primary_muscle", "equipment", "is_archived"]
    search_fields = ["name"]

    def get_queryset(self, request):
        return super().get_queryset(request).filter(owner=None)


class TrainingDayInline(admin.TabularInline):
    model = TrainingDay
    extra = 0
    show_change_link = True


@admin.register(Program)
class TemplateAdmin(admin.ModelAdmin):
    fields = ["name", "description", "level", "focus"]
    inlines = [TrainingDayInline]

    def get_queryset(self, request):
        return super().get_queryset(request).filter(owner=None)


class PlannedExerciseInline(admin.TabularInline):
    model = PlannedExercise
    exclude = ["progression_params"]
    extra = 0

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == "exercise":
            kwargs["queryset"] = Exercise.objects.filter(owner=None)
        return super().formfield_for_foreignkey(db_field, request, **kwargs)


@admin.register(TrainingDay)
class TemplateDayAdmin(admin.ModelAdmin):
    fields = ["name", "weekday", "order"]
    inlines = [PlannedExerciseInline]

    def get_queryset(self, request):
        return super().get_queryset(request).filter(program__owner=None)

    def has_add_permission(self, request):
        # Os dias criam-se dentro do template.
        return False
